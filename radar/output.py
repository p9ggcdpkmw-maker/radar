"""RADAR bot çıktıları: günün analizi, RSS, paylaşım sayfaları."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from email.utils import format_datetime
from radar.ai import ask_ai, clean_json_response
from radar.config import CATEGORIES, RSS_LIMIT, SITE_URL
from radar.utils import note_error, write_atomic, xe


def generate_daily_briefings(all_news):
    if not all_news: return {}
    ranked, sayac = [], {}   # kategori başına en iyi 3: yalnız genel ilk 10 alınınca ekonomi bölümü ekonomi haberi görmeden yazılıyordu
    for n in sorted((n for n in all_news if n.get("summary") and n.get("catId") != "oyun"),
                    key=lambda x: (x.get("score", 0), -(x.get("bias_score") or 0)), reverse=True):
        c = n.get("catId")
        if sayac.get(c, 0) < 3:
            sayac[c] = sayac.get(c, 0) + 1
            ranked.append(n)
    haber_metni = "\n".join([f"- {h['cat']} | {h['title']}: {h.get('summary', '')}" for h in ranked])
    prompt = (
        "Sen RADAR adında bir haber asistanısın. Aşağıdaki haberleri okuyup 4 farklı alanda analiz yaz. "
        "Spekülasyon yapma, sadece verilen metinlere dayan. "
        '"ekonomi" bölümünü yalnız Ekonomi, "teknoloji" bölümünü yalnız Teknoloji ve Bilim, "gundem" bölümünü yalnız Gündem ve Dünya haberlerinden yaz; '
        '"genel" bölümü hepsini özetler. Her bölüm en az 2 cümle olsun. '
        '"maddeler" alanına günün en önemli 5 gelişmesini, her biri en fazla 15 kelimelik tek cümle olarak yaz. '
        'Çıktıyı KESİNLİKLE şu JSON formatında ver: {"maddeler": ["...", "...", "...", "...", "..."], "genel": "...", "teknoloji": "...", "ekonomi": "...", "gundem": "..."}\n'
        "Haberler:\n" + haber_metni
    )
    # 30 Kasım: model bozuk JSON döndürdü (maddeler tek metne sıkıştı, 4 bölüm boş) ve iyi analizin üzerine yazıldı.
    # Artık: cevap doğrulanır, bozuksa bir kez daha istenir; yine bozuksa {} döner ve eski analiz korunur.
    keys = ["genel", "teknoloji", "ekonomi", "gundem"]
    reason = ""
    for attempt in range(2):
        try:
            data = json.loads(clean_json_response(ask_ai(prompt)))
        except Exception as e:
            reason = f"JSON bozuk ({type(e).__name__})"
            print(f"  ! Günün analizi {reason} (deneme {attempt + 1})", file=sys.stderr)
            continue
        out = {k: str(data.get(k) or "").strip() for k in keys}
        if sum(1 for k in keys if len(out[k]) >= 60) < 3:   # en az 3 bölüm gerçekten dolu olmalı
            print(f"  ! Günün analizi eksik/bozuk geldi (deneme {attempt + 1})", file=sys.stderr)
            reason = "analiz eksik/bozuk"
            continue
        for k in keys:
            if len(out[k]) < 60:
                out[k] = out["genel"]   # tek eksik bölüm: genel analizle doldur, "Analiz yok" gösterme
        out["maddeler"] = clean_bullets(data.get("maddeler"))
        if not out["maddeler"]:
            out.pop("maddeler")
        return out
    note_error("output.generate_daily_briefings", reason, log=False)  # yalnız iki deneme de başarısızsa uyar
    return {}


def clean_bullets(raw):
    """'60 saniyede gündem' maddelerini ayıkla: tek metne sıkışmış ('a","b') maddeleri böl, tırnak/köşeli parantez artıklarını at."""
    items = []
    for x in (raw if isinstance(raw, list) else [raw] if raw else []):
        for part in re.split(r'\\?"\s*,\s*\\?"', str(x)):
            t = part.strip().strip('[]"\\ ').strip()
            if 15 <= len(t) <= 200:
                items.append(t)
    return items[:6] if len(items) >= 3 else []


def build_rss(items, title, description, self_path, limit=RSS_LIMIT):
    now_rfc = format_datetime(datetime.now(timezone.utc))
    parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        '<channel>',
        f'<title>{xe(title)}</title>',
        f'<link>{xe(SITE_URL)}</link>',
        f'<description>{xe(description)}</description>',
        '<language>tr</language>',
        f'<lastBuildDate>{now_rfc}</lastBuildDate>',
        f'<atom:link href="{xe(SITE_URL + self_path)}" rel="self" type="application/rss+xml" />',
    ]
    for it in items[:limit]:
        link = it.get("link", "")
        if not link.startswith("http"): continue
        try:
            dt = datetime.fromisoformat(it.get("pubDate", ""))
            if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)
            pub_rfc = format_datetime(dt)
        except Exception:
            pub_rfc = now_rfc
        body = it.get("summary") or ""
        why = it.get("why_important") or ""
        if why: body += f"\n\nNeden önemli? {why}"
        parts.append("<item>")
        parts.append(f"<title>{xe(it.get('title'))}</title>")
        parts.append(f"<link>{xe(link)}</link>")
        parts.append(f'<guid isPermaLink="true">{xe(link)}</guid>')
        parts.append(f"<pubDate>{pub_rfc}</pubDate>")
        parts.append(f"<category>{xe(it.get('cat'))}</category>")
        parts.append(f"<description>{xe(body)}</description>")
        parts.append("</item>")
    parts.append("</channel>")
    parts.append("</rss>")
    return "\n".join(parts)


def write_share_pages(all_items, keep_days=7):
    """WhatsApp/Telegram önizlemesi için haber başına küçük statik sayfa: s/<nid>.html.
    Önizleme botları JavaScript çalıştırmaz; bu sayfa başlık + özet + görseli meta etiketle verir,
    insanı ise hemen RADAR'daki habere yönlendirir. 7 günden eski sayfalar silinir (paylaşılmış linkler bir hafta yaşar)."""
    from html import escape
    os.makedirs("s", exist_ok=True)
    try:
        with open("s/index.json", encoding="utf-8") as f:
            seen = json.load(f)
    except Exception:
        seen = {}
    now = time.time()
    base = SITE_URL.rstrip("/") + "/"
    for it in all_items:
        nid = it.get("nid")
        if not nid or not re.fullmatch(r"[0-9a-f]{6,40}", str(nid)):
            continue
        title = escape(it.get("title") or "RADAR", quote=True)
        desc = escape(re.sub(r"\s+", " ", it.get("summary") or "")[:200], quote=True)
        img = it.get("image") or ""
        img = escape(img if img.startswith("https://") else base + "logo.png", quote=True)
        target = f"{base}?v=feed&news={nid}"
        page = (f'<!doctype html><html lang="tr"><head><meta charset="utf-8">'
                f'<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · RADAR</title>'
                f'<meta property="og:site_name" content="RADAR"><meta property="og:type" content="article">'
                f'<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">'
                f'<meta property="og:image" content="{img}"><meta property="og:url" content="{base}s/{nid}.html">'
                f'<meta name="twitter:card" content="summary_large_image"><meta name="description" content="{desc}">'
                f'<meta http-equiv="refresh" content="0;url={escape(target, quote=True)}">'
                f'<script>location.replace({json.dumps(target)})</script></head>'
                f'<body style="font-family:system-ui;background:#0b1020;color:#eef1ff;padding:24px">'
                f'<p><a style="color:#818cf8" href="{escape(target, quote=True)}">RADAR\'da aç: {title}</a></p></body></html>')
        write_atomic(f"s/{nid}.html", page)
        seen[nid] = now
    for nid, t in list(seen.items()):
        if now - t > keep_days * 86400:
            seen.pop(nid, None)
            try:
                os.remove(f"s/{nid}.html")
            except FileNotFoundError:
                pass
    write_atomic("s/index.json", json.dumps(seen))


def write_feeds(all_items):
    usable = [i for i in all_items
              if i.get("summary")
              and "ulaşılamadı" not in i["summary"]
              and "oluşturulamadı" not in i["summary"]]
    write_atomic("feed.xml", build_rss(
        usable, "RADAR — Tüm Haberler",
        "Yapay zeka ile özetlenmiş, önem puanlı güncel haber akışı.", "feed.xml"))
    count = 1
    for cat in CATEGORIES:
        cat_items = [i for i in usable if i.get("catId") == cat["id"]]
        if not cat_items: continue
        fname = f"feed-{cat['id']}.xml"
        write_atomic(fname, build_rss(cat_items, f"RADAR — {cat['label']}",
                                      f"{cat['label']} kategorisindeki özetlenmiş haberler.", fname))
        count += 1
    print(f"{count} RSS dosyası yazıldı.")

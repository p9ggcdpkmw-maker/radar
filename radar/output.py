"""RADAR bot çıktıları: günün analizi, RSS, paylaşım sayfaları."""
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from radar.ai import ask_ai, clean_json_response
from radar.config import AY_ADI, CATEGORIES, RSS_LIMIT, SITE_URL
from radar.utils import note_error, tr_lower, write_atomic, xe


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


def _tr_tarih(iso):
    try:
        t = datetime.fromisoformat(iso) + timedelta(hours=3)
        return f"{t.day} {AY_ADI[t.month - 1]} {t.year}, {t:%H:%M}"
    except Exception:
        return ""


def _ai_ozetli(it):
    return bool(it.get("summary")) and (it.get("ai") or {}).get("model") != "extractive" and "ulaşılamadı" not in it["summary"]


def _sayfa(title, head, body):
    return (f'<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{title}</title>{head}<link rel="icon" href="../favicon-32.png"><link rel="stylesheet" href="../paylas.css"></head>'
            f'<body><header><a href="../"><img src="../icon-192.png" alt="" width="36" height="36"><b>RADAR</b></a><a href="./">Son haberler</a></header>'
            f'<main>{body}</main><footer><a href="../">RADAR\'ı aç</a><span>Reklamsız haber özetleri, piyasa, canlı skor ve radyo.</span></footer>'
            f'<script type="module" src="../js/paylas.js"></script></body></html>')


def write_share_pages(all_items, keep_days=12):
    """Haber başına okunabilir statik sayfa (s/<nid>.html): WhatsApp/X önizlemesi + arama motoru + paylaşımdan gelen okur için
    özet, kaynak ve benzer haberler. Ayrıca s/index.html (son haberler) ve s/sitemap.xml.
    AI özeti olmayan (metni kaynaktan alınan) sayfalar noindex'tir. Süre, sitenin arşivde haber aradığı 12 günle aynı."""
    from html import escape
    os.makedirs("s", exist_ok=True)
    try:
        with open("s/index.json", encoding="utf-8") as f:
            seen = json.load(f)
    except Exception:
        seen = {}
    now = time.time()
    base = SITE_URL.rstrip("/") + "/"
    items = [i for i in all_items if re.fullmatch(r"[0-9a-f]{6,40}", str(i.get("nid") or ""))]

    def e(x): return escape(re.sub(r"\s+", " ", str(x or "")).strip(), quote=True)

    def satir(i): return f'<li><a href="{i["nid"]}.html">{e(i.get("title"))}</a><small>{e(i.get("source"))}</small></li>'

    for it in items:
        nid, title, summ = it["nid"], e(it.get("title") or "RADAR"), e(it.get("summary"))
        desc = e(re.sub(r"\s+", " ", it.get("summary") or "")[:200])
        img = it.get("image") or ""
        img = e(img if img.startswith("https://") else base + "logo.png")
        link = it.get("link") or ""
        benzer = [i for i in items if i is not it and i.get("catId") == it.get("catId") and _ai_ozetli(i)][:4]
        head = (f'<meta property="og:site_name" content="RADAR"><meta property="og:type" content="article">'
                f'<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">'
                f'<meta property="og:image" content="{img}"><meta property="og:url" content="{base}s/{nid}.html">'
                f'<meta name="twitter:card" content="summary_large_image"><meta name="description" content="{desc}">'
                f'<link rel="canonical" href="{base}s/{nid}.html">' + ('' if _ai_ozetli(it) else '<meta name="robots" content="noindex">'))
        body = (f'<article data-cat="{e(it.get("catId"))}"><p class="k">{e(it.get("cat"))} · {e(it.get("source"))} · {_tr_tarih(it.get("pubDate") or "")}</p><h1>{title}</h1>'
                + (f'<img class="g" src="{img}" alt="" referrerpolicy="no-referrer">' if it.get("image") else '')
                + f'<p class="o">{summ}</p>'
                + (f'<p class="n"><b>Neden önemli?</b> {e(it["why_important"])}</p>' if it.get("why_important") else '')
                + f'<p class="d"><a class="b" href="../?v=feed&amp;news={nid}">RADAR\'da aç</a>'
                + (f'<a class="b i" href="{e(link)}" target="_blank" rel="noopener">Haberin tamamı: {e(it.get("source"))}</a>' if link.startswith("http") else '')
                + '</p>' + ('<p class="a">Özet yapay zekâ ile hazırlandı; ayrıntı için kaynağa bak.</p>' if _ai_ozetli(it) else '') + '</article>'
                + (f'<section><h2>Benzer haberler</h2><ul>{"".join(satir(i) for i in benzer)}</ul></section>' if benzer else ''))
        write_atomic(f"s/{nid}.html", _sayfa(f"{title} · RADAR", head, body))
        seen[nid] = now
    for nid, t in list(seen.items()):
        if now - t > keep_days * 86400:
            seen.pop(nid, None)
            try:
                os.remove(f"s/{nid}.html")
            except FileNotFoundError:
                pass
    write_atomic("s/index.json", json.dumps(seen))

    ai = [i for i in items if _ai_ozetli(i)]
    bolum = "".join(f'<section><h2>{e(c["label"])}</h2><ul>{"".join(satir(i) for i in g)}</ul></section>'
                    for c in reversed(CATEGORIES) if (g := [i for i in ai if i.get("catId") == c["id"]][:12]))
    write_atomic("s/index.html", _sayfa("Son haberler · RADAR",
                 f'<meta name="description" content="Bugünün haber özetleri: gündem, dünya, ekonomi, teknoloji, bilim, yaşam ve oyun."><link rel="canonical" href="{base}s/">',
                 f'<h1>Son haberler</h1><p class="d"><a class="b i" href="hafta.html">Haftanın özeti</a></p>{bolum}'))
    urls = [base, base + "s/", base + "s/hafta.html"] + [f'{base}s/{i["nid"]}.html' for i in ai]
    write_atomic("s/sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                 + "\n".join(f"<url><loc>{xe(u)}</loc></url>" for u in urls) + "\n</urlset>\n")


HAFTA_ALAN = ("title", "link", "nid", "source", "cat", "catId", "summary", "score", "tone", "why_important", "bias_score", "image", "pubDate", "owner", "ai", "other_sources", "event_count")


def write_week(all_items):
    """Haftanın özeti: son 7 günün arşivinden en önemli 10 AI özetli haber (kategori başına en çok 2, benzer başlık bir kez).
    s/hafta.json (site) + s/hafta.html (paylaşılabilir sayfa). Yeterli haber yoksa eskisi korunur. AI çağrısı yok."""
    from html import escape
    simdi = datetime.now(timezone.utc)
    esik = simdi - timedelta(days=7)
    havuz = {i["link"]: i for i in all_items if i.get("link")}
    for g in range(8):
        yol = f"archive/{(simdi - timedelta(days=g)):%Y-%m-%d}.json"
        try:
            with open(yol, encoding="utf-8") as f:
                for i in json.load(f).get("items", []):
                    if i.get("link"): havuz.setdefault(i["link"], i)
        except (OSError, ValueError):
            continue   # o günün arşivi yok

    def uygun(i):
        try:
            return i.get("catId") != "oyun" and i.get("nid") and _ai_ozetli(i) and datetime.fromisoformat(i["pubDate"]) >= esik
        except (KeyError, TypeError, ValueError):
            return False
    secilen, sayac, kelimeler = [], {}, []
    for i in sorted(filter(uygun, havuz.values()), reverse=True,
                    key=lambda i: (i.get("score") or 0, len(i.get("other_sources") or []), -(i.get("bias_score") or 0), i["pubDate"])):
        k = {w[:5] for w in re.findall(r"\w{4,}", tr_lower(i["title"]))}
        if sayac.get(i.get("catId"), 0) >= 2 or any(len(k & o) >= 2 for o in kelimeler):
            continue
        sayac[i.get("catId")] = sayac.get(i.get("catId"), 0) + 1
        kelimeler.append(k)
        secilen.append(i)
        if len(secilen) == 10: break
    if len(secilen) < 5: return
    tr = simdi + timedelta(hours=3)
    bas = tr - timedelta(days=6)
    aralik = f"{bas.day}{'' if bas.month == tr.month else ' ' + AY_ADI[bas.month - 1]}–{tr.day} {AY_ADI[tr.month - 1]}"
    os.makedirs("s", exist_ok=True)
    write_atomic("s/hafta.json", json.dumps({"range": aralik, "items": [{k: i[k] for k in HAFTA_ALAN if k in i} for i in secilen]}, ensure_ascii=False))
    base = SITE_URL.rstrip("/") + "/"

    def e(x): return escape(str(x or ""), quote=True)
    satirlar = "".join(f'<li><a href="{e(i["nid"])}.html">{e(i["title"])}</a><p>{e(i["summary"])}</p><small>{e(i.get("cat"))} · {e(i.get("source"))}</small></li>' for i in secilen)
    write_atomic("s/hafta.html", _sayfa(f"Haftanın özeti: {aralik} · RADAR",
                 f'<meta name="description" content="{aralik} haftasının öne çıkan {len(secilen)} haberi, kısa özetlerle."><meta property="og:title" content="Haftanın özeti: {aralik}">'
                 f'<meta property="og:image" content="{base}logo.png"><link rel="canonical" href="{base}s/hafta.html">',
                 f'<h1>Haftanın özeti</h1><p class="k">{aralik}</p><ul>{satirlar}</ul>'))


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

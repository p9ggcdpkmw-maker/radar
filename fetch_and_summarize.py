"""
RADAR - Haber Motoru, Piyasa Takipçisi ve Akıllı Bildirim Sistemi
"""
import html
import json, os, re, sys, time
import difflib
import hashlib
from datetime import datetime, timezone, timedelta
from email.utils import format_datetime
from urllib.parse import urlparse
from xml.sax.saxutils import escape as _xml_escape
import concurrent.futures
import requests
import trafilatura
from bs4 import BeautifulSoup
import feedparser
from radar.config import AI_MODEL_CF, AI_MODEL_GEMINI, AI_MODEL_GROQ, AI_PACE, AI_PROMPT_VER, AI_TEMPERATURE, AI_TEXT_LIMIT, AY_ADI, BAIT_LIMIT, BAIT_STRONG, BAIT_WEAK, BRIEFING_TTL_H, BTDN_TOKEN, BURC_BASLIK, BURC_KEYS, CATEGORIES, CF_ACCT, CF_KEY, EVENT_CLUSTER, GEMINI_KEY, GROQ_KEY, HEADERS, HORO_V, MAX_AGE_DAYS, MAX_TEXT_LENGTH, MILLIYET_BURC, MILLIYET_PERIOD, NTFY_TOKEN, RSS_LIMIT, SITE_URL, SOURCE_NAMES, SOURCE_OWNER, STORE_EK, TG_CHAT, TG_SESSIZ, TG_TOKEN, TR_AY, WEATHER_DESC  # noqa: F401
from radar.utils import _ascii_tr, clamp_int, is_bait, source_name, source_report, tr_lower, write_atomic, xe  # noqa: F401
from radar.notify import bd_send, ntfy, tg_send  # noqa: F401
from radar import ai
from radar.ai import AI_STATS, _bekleme_suresi, _gunluk_limit_mi, _radar_ai_ozeti, ask_ai, clean_json_response, extractive_summary, summarize_batch  # noqa: F401
from radar.clustering import _ai_olay_gruplari, cluster_items  # noqa: F401
from radar.fetchers import _fetch_lock, _last_fetch, fetch_category, fetch_crypto, fetch_gamerpower, fetch_horoscope, fetch_horoscope_periods, fetch_market, fetch_stocks, fetch_text_and_image, fetch_weather, milliyet_burc, split_burc  # noqa: F401


    
    


def generate_daily_briefings(all_news):
    if not all_news: return {}
    ranked = sorted(
        [n for n in all_news if n.get("summary")],
        key=lambda x: (x.get("score", 0), -(x.get("bias_score") or 0)),
        reverse=True
    )[:10]
    haber_metni = "\n".join([f"- {h['cat']} | {h['title']}: {h.get('summary', '')}" for h in ranked])
    prompt = (
        "Sen RADAR adında bir haber asistanısın. Aşağıdaki haberleri okuyup 4 farklı alanda analiz yaz. "
        "Spekülasyon yapma, sadece verilen metinlere dayan. "
        '"maddeler" alanına günün en önemli 5 gelişmesini, her biri en fazla 15 kelimelik tek cümle olarak yaz. '
        'Çıktıyı KESİNLİKLE şu JSON formatında ver: {"maddeler": ["...", "...", "...", "...", "..."], "genel": "...", "teknoloji": "...", "ekonomi": "...", "gundem": "..."}\n'
        "Haberler:\n" + haber_metni
    )
    # 30 Kasım: model bozuk JSON döndürdü (maddeler tek metne sıkıştı, 4 bölüm boş) ve iyi analizin üzerine yazıldı.
    # Artık: cevap doğrulanır, bozuksa bir kez daha istenir; yine bozuksa {} döner ve eski analiz korunur.
    keys = ["genel", "teknoloji", "ekonomi", "gundem"]
    for attempt in range(2):
        try:
            data = json.loads(clean_json_response(ask_ai(prompt)))
        except Exception:
            continue
        out = {k: str(data.get(k) or "").strip() for k in keys}
        if sum(1 for k in keys if len(out[k]) >= 60) < 3:   # en az 3 bölüm gerçekten dolu olmalı
            print(f"  ! Günün analizi eksik/bozuk geldi (deneme {attempt + 1})", file=sys.stderr)
            continue
        for k in keys:
            if len(out[k]) < 60:
                out[k] = out["genel"]   # tek eksik bölüm: genel analizle doldur, "Analiz yok" gösterme
        out["maddeler"] = clean_bullets(data.get("maddeler"))
        if not out["maddeler"]:
            out.pop("maddeler")
        return out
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


def load_cache():
    cache, briefings, alerts, old_market, old_crypto, old_stocks = {}, {}, {}, None, None, None
    briefings_at = None
    try:
        with open("news.json", "r", encoding="utf-8") as f:
            old = json.load(f)
        for it in old.get("items", []):
            if it.get("link"):
                s = it.get("summary", "")
                if s and "ulaşılamadı" not in s and "oluşturulamadı" not in s:
                    cache[it["link"]] = {
                        "summary": s, "image": it.get("image"), "score": it.get("score", 5),
                        "ai": it.get("ai"), "tone": it.get("tone"),
                        "why_important": it.get("why_important"),
                        "bias_score": it.get("bias_score"),
                    }
        briefings = old.get("briefings", {})
        briefings_at = old.get("briefings_generated_at")
        alerts = old.get("alerts_sent", {})
        old_market = old.get("market")
        old_crypto = old.get("crypto")
        old_stocks = old.get("stocks")
    except Exception:
        pass
    return cache, briefings, alerts, old_market, old_crypto, old_stocks, briefings_at

def main():
    cache, old_briefings, alerts_sent, old_market, old_crypto, old_stocks, old_briefings_at = load_cache()
    all_items = []
    print("Kategoriler çekiliyor...")
    for cat in CATEGORIES:
        all_items.extend(fetch_category(cat, cache))
    if not all_items:
        print("HATA: Hiç haber çekilemedi. news.json korunuyor.", file=sys.stderr)
        sys.exit(1)

    news_items = [it for it in all_items if it.get("catId") != "oyun"]
    for it in news_items:
        it["_bait"] = is_bait(it.get("title"))
    source_stats, sources_rep = source_report(news_items)
    nb = sum(1 for it in all_items if it.get("_bait"))
    all_items = [it for it in all_items if not it.pop("_bait", False)]
    print(f"Tıklama tuzağı: {nb} başlık çıkarıldı")

    print("Haberler kümeleniyor (Benzer başlıklar birleştiriliyor)...")
    all_items = cluster_items(all_items)

    need_summary, need_image = [], []
    for it in all_items:
        c = cache.get(it["link"])
        if c and c.get("summary"):
            it["summary"] = c["summary"]
            it["score"] = c.get("score", 5)
            if c.get("ai"): it["ai"] = c["ai"]
            if c.get("tone"): it["tone"] = c["tone"]
            if c.get("why_important"): it["why_important"] = c["why_important"]
            if c.get("bias_score") is not None: it["bias_score"] = c["bias_score"]
        elif not it.get("summary"):  # şablon özetli (GamerPower) öğeler AI'a gitmez
            need_summary.append(it)
        if not it.get("image") and c: it["image"] = c.get("image")
        if not it.get("image"): need_image.append(it)

    unique_items = {i["link"]: i for i in (need_summary + need_image)}
    to_fetch = list(unique_items.values())
    if to_fetch:
        print(f"Metin/Görsel çekiliyor ({len(to_fetch)} haber)...")
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
            res = list(ex.map(lambda i: fetch_text_and_image(i["link"]), to_fetch))
        for it, (txt, img) in zip(to_fetch, res):
            it["text"] = txt
            if img and not it.get("image"): it["image"] = img

    MAX_AI_SUMMARIES = int(os.environ.get("MAX_AI_SUMMARIES", "40"))
    # Kota: turda kategori başına en fazla MAX_AI_PER_CAT yeni haber AI'a gider (kaynak eklemek kotayı büyütmesin);
    # kalanlar AI'sız (metnin ilk cümleleri) özetlenir, önbelleğe girer, bir daha kota harcamaz.
    MAX_AI_PER_CAT = int(os.environ.get("MAX_AI_PER_CAT", "6"))
    if need_summary:
        need_summary.sort(key=lambda x: x.get("pubDate", ""), reverse=True)
        per_cat, ai_q, rest = {}, [], []
        for it in need_summary:
            c = it.get("catId")
            if per_cat.get(c, 0) < MAX_AI_PER_CAT and len(ai_q) < MAX_AI_SUMMARIES:
                per_cat[c] = per_cat.get(c, 0) + 1
                ai_q.append(it)
            else:
                rest.append(it)
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        for it in rest:
            raw = it.get("text") or BeautifulSoup(it.get("rss_desc", ""), "html.parser").get_text(" ")
            fb = extractive_summary(raw)
            if not fb:
                continue
            it.update({"summary": fb, "score": 4, "tone": "nötr", "why_important": "", "bias_score": None,
                       "ai": {"model": "extractive", "temperature": AI_TEMPERATURE, "prompt_version": AI_PROMPT_VER,
                              "generated_at": now_iso, "method": "extractive (AI kotası korunuyor)", "source_urls": [it["link"]]}})
        if rest:
            print(f"  ! AI kota koruması: {len(ai_q)} haber AI ile, {len(rest)} haber AI'sız özetlenecek (kategori başı {MAX_AI_PER_CAT}).")
        need_summary = ai_q
        print(f"Özetleniyor ve Puanlanıyor ({len(need_summary)} haber)...")
        for i in range(0, len(need_summary), 3):
            chunk = need_summary[i:i+3]
            summaries = summarize_batch(chunk)
            batch_generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
            
            for it in chunk:
                res = summaries.get(it["id"], {})
                summ = (res.get("summary") or "").strip()
                if not summ or "oluşturulamadı" in summ:
                    fb = extractive_summary(it.get("text") or it.get("rss_desc", ""))
                    if fb:
                        it["summary"], it["score"], it["tone"] = fb, 5, "nötr"
                        it["why_important"], it["bias_score"] = "", None
                        it["ai"] = {
                            "model": "extractive",
                            "temperature": AI_TEMPERATURE,
                            "prompt_version": AI_PROMPT_VER,
                            "generated_at": batch_generated_at,
                            "method": "extractive-fallback (AI yanıt vermedi)",
                            "source_urls": [it["link"]],
                        }
                        continue
                    summ = "Bu haberin tam metnine ulaşılamadı."
                it["summary"] = summ
                it["score"] = res.get("score", 5)
                it["tone"] = res.get("tone", "nötr")
                it["why_important"] = res.get("why_important", "")
                it["bias_score"] = res.get("bias_score")  # yoksa None: arayüz rozet göstermez
                it["ai"] = {
                    "model": ai.LAST_AI_MODEL or "unknown",
                    "temperature": AI_TEMPERATURE,
                    "prompt_version": AI_PROMPT_VER,
                    "generated_at": batch_generated_at,
                    "method": "summary+score+tone+why+bias",
                    "source_urls": [it["link"]],
                }
            time.sleep(1)

    for it in all_items:
        it.pop("text", None); it.pop("rss_desc", None)

    all_items.sort(key=lambda x: (x.get("score", 0), -(x.get("bias_score") or 0), x.get("pubDate", "")), reverse=True)

    # --- Briefing: yeni haber yoksa ve tazeyse yeniden üretme (kota tasarrufu) ---
    fresh_count = sum(1 for it in need_summary
                      if it.get("summary") and "tam metnine ulaşılamadı" not in it["summary"])
    briefings, briefings_at = old_briefings, old_briefings_at
    age_hours = None
    if briefings_at:
        try:
            age_hours = (datetime.now(timezone.utc) - datetime.fromisoformat(briefings_at)).total_seconds() / 3600.0
        except Exception:
            age_hours = None
    broken = any(str(v).strip() in ("", "Analiz yok.") for k, v in (briefings or {}).items() if k != "maddeler")
    if (not briefings) or broken or fresh_count > 0 or age_hours is None or age_hours >= BRIEFING_TTL_H:
        print(f"Günün analizi üretiliyor (yeni haber: {fresh_count})...")
        generated = generate_daily_briefings(all_items)
        if generated:
            briefings = generated
            briefings_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    else:
        print("Günün analizi taze, yeniden üretilmedi.")
    if not briefings: briefings = {}

    final_generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for it in all_items:
        if not it.get("ai"):
            it["ai"] = {
                "model": ai.LAST_AI_MODEL or "unknown",
                "temperature": AI_TEMPERATURE,
                "prompt_version": AI_PROMPT_VER,
                "generated_at": final_generated_at,
                "method": "summary+score+tone+why+bias",
                "source_urls": [it["link"]],
            }

    m_data = fetch_market(old_market)
    c_data = fetch_crypto(old_crypto)
    s_data = fetch_stocks(old_stocks)
    w_data = fetch_weather()

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    alarm_lines = []
    for asset in (c_data + s_data):
        if abs(asset.get("change_pct", 0) or 0) >= 2.0:
            asset_name = asset["label"]
            if alerts_sent.get(asset_name) != today:
                yon = "yükseldi" if asset["change_pct"] > 0 else "düştü"
                alerts_sent[asset_name] = today
                alarm_lines.append(f"{asset_name} %{abs(asset['change_pct']):.2f} {yon}")
    if alarm_lines:
        ntfy("radar-piyasa-x8f2", "📈 Piyasa Alarmı",
             f"{len(alarm_lines)} enstrüman ±%2 eşiğinde:\n" + "\n".join(alarm_lines),
             "chart_with_upwards_trend")
        tg_send(f"📈 Piyasa Alarmı — {len(alarm_lines)} hareket\n" + "\n".join(alarm_lines))
    new_by_cat = {}
    for it in need_summary:
        if it.get("summary") and "tam metnine ulaşılamadı" not in it["summary"]:
            new_by_cat.setdefault(it["catId"], []).append(it)
    # Eskiden her turda yalnız sayılar gidiyordu ("30 yeni haber · Gündem: 6…"): okunacak bir şey yoktu.
    # Artık: en önemli 3 yeni başlık + tek "RADAR'da aç" düğmesi; az haberli turlar ve gece (00-07 TR) sessiz.
    fresh = sorted((it for v in new_by_cat.values() for it in v if it.get("catId") != "oyun"),
                   key=lambda x: x.get("score", 0), reverse=True)
    tr_now = datetime.now(timezone.utc) + timedelta(hours=3)
    slot = tr_now.strftime("%Y-%m-%d") + ("-aksam" if tr_now.hour >= 18 else "-sabah" if tr_now.hour >= 8 else "")
    try:
        with open("news.json", encoding="utf-8") as f:
            hl_sent = (json.load(f).get("meta") or {}).get("hl_slot", "")
    except Exception:
        hl_sent = ""
    if len(fresh) >= 8 and not slot.endswith("-") and slot != hl_sent and tr_now.hour >= 8:
        hl_sent = slot
        top = fresh[:3]
        lines = "\n".join(f"• {it['title']} ({it.get('source', '')})" for it in top)
        link = SITE_URL.rstrip("/") + "/?v=feed&news=" + ",".join(it.get("nid") or "" for it in top if it.get("nid"))
        tg_send(f"📰 Günün öne çıkanları (tüm kaynaklar, günde 2 kez)\n{lines}", silent=TG_SESSIZ,
                markup={"inline_keyboard": [[{"text": "📡 RADAR'da aç", "url": link}]]})
    for cat_id, items in new_by_cat.items():
        ntfy(f"radar-{cat_id}-x8f2", f"📰 {items[0]['cat']} Gündemi",
             f"{len(items)} yeni haber eklendi.", "newspaper")
    bd_date = ""
    if new_by_cat:
        try:
            with open("news.json", "r", encoding="utf-8") as f:
                bd_date = (json.load(f).get("meta") or {}).get("bd_sent_date", "")
        except Exception:
            bd_date = ""
        # Günlük e-posta artık morning_briefing.py (08:00 TR) ile gidiyor; "günde 1 özet" sözü için burada gönderilmez.
        if bd_date != today and os.environ.get("BOT_DAILY_EMAIL", "0") == "1":
            flat = [it for items in new_by_cat.values() for it in items]
            flat.sort(key=lambda x: x.get("score", 5), reverse=True)
            body = ("<h2>📰 RADAR Günlük Özet</h2><ul>" + "".join(
                "<li><b>%s</b>: %s — %s</li>" % (
                    _xml_escape(it.get("cat", "")), _xml_escape(it.get("title", "")),
                    _xml_escape(it.get("summary", "")[:140]))
                for it in flat[:10]) + "</ul>")
            bd_send("📰 RADAR Günlük Özet", body)
            bd_date = today
    # Groq günlük kotası dolduysa günde en fazla bir Telegram uyarısı (bot 3 saatte bir çalışır).
    try:
        with open("news.json", "r", encoding="utf-8") as f:
            groq_warned = (json.load(f).get("meta") or {}).get("groq_warned", "")
    except Exception:
        groq_warned = ""
    if ai.GROQ_KAPALI and groq_warned != today:
        tg_send("⚠️ RADAR: Groq günlük kotası doldu. Bu turda özetler yedek modelle yazıldı "
                f"(Gemini: {AI_STATS['gemini']} · Cloudflare: {AI_STATS['cf']} · özetsiz: {AI_STATS['bos']}). "
                "Kota gece sıfırlanır; sorun sürerse cron'u seyrekleştir.")
        groq_warned = today
    out = {
        "updated": datetime.now(timezone.utc).isoformat(),
        "meta": {
            "generated_at": final_generated_at,
            "model": ai.LAST_AI_MODEL or "unknown",
            "temperature": AI_TEMPERATURE,
            "prompt_version": AI_PROMPT_VER,
            "item_count": len(all_items),
            "bd_sent_date": bd_date,
            "hl_slot": hl_sent,
            "groq_warned": groq_warned,
            "groq_calls": AI_STATS["groq"],
            "gemini_calls": AI_STATS["gemini"],
            "cf_calls": AI_STATS["cf"],
        },
        "briefings": briefings,
        "briefings_generated_at": briefings_at,
        "horoscope": fetch_horoscope(),
        "horoscope_periods": fetch_horoscope_periods(),
        "items": all_items,
        "sources": sources_rep, "source_stats": source_stats,
        "weather": w_data, "market": m_data, "crypto": c_data, "stocks": s_data,
        "alerts_sent": alerts_sent,
    }
    write_atomic("news.json", json.dumps(out, ensure_ascii=False, indent=2))
    print("news.json başarıyla yazıldı.")
    write_feeds(all_items)
    try:
        write_share_pages(all_items)
    except Exception as e:
        print(f"  ! Paylaşım sayfaları yazılamadı: {e}", file=sys.stderr)

# ================= RADAR EK PAKET v2 (kota korumalı) =================


# ================= /RADAR EK PAKET v2 =================

if __name__ == "__main__":
    main()

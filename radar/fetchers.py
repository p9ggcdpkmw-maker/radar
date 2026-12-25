"""RADAR bot veri çekme: RSS, sayfa metni/görsel, GamerPower, burç, piyasa, hava."""
import feedparser
import hashlib
import html
import json
import re
import requests
import sys
import time
import trafilatura
from bs4 import BeautifulSoup
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from radar.ai import ask_ai, clean_json_response
from radar.config import AY_ADI, EN_FEEDS, BURC_BASLIK, BURC_KEYS, HEADERS, HORO_V, MAX_AGE_DAYS, MAX_TEXT_LENGTH, MILLIYET_BURC, MILLIYET_PERIOD, STORE_EK, TR_AY, WEATHER_DESC
from radar.utils import _ascii_tr, note_error, source_name


def fetch_gamerpower(cat):
    """Steam / Epic / GOG ücretsiz oyun kampanyaları. Özet şablonla yazılır, AI kotası harcanmaz."""
    items = []
    try:
        r = requests.get("https://www.gamerpower.com/api/filter?platform=steam.epic-games-store.gog&type=game",
                         headers=HEADERS, timeout=15)
        r.raise_for_status()
        data = r.json() if isinstance(r.json(), list) else []
    except Exception as e:
        print(f"  ! GamerPower alınamadı: {e}", file=sys.stderr)
        note_error("fetchers.fetch_gamerpower", type(e).__name__, log=False)
        return items
    now_utc = datetime.now(timezone.utc)
    for g in data:
        if g.get("status") != "Active" or not g.get("open_giveaway_url"):
            continue
        pf = g.get("platforms", "")
        store = "Epic Games Store" if "Epic" in pf else "Steam" if "Steam" in pf else "GOG" if "GOG" in pf else pf
        name = re.sub(r"\s*\((Epic Games|Steam|GOG)[^)]*\)", "", g.get("title", "")).replace(" Giveaway", "").strip()
        ek = STORE_EK.get(store, "'da")
        parts = []  # mağaza başlıkta; özet: bitiş + normal fiyat
        try:
            end = datetime.strptime(g.get("end_date", ""), "%Y-%m-%d %H:%M:%S")
            parts.append(f"{end.day} {TR_AY[end.month - 1]} kadar ücretsiz")
        except ValueError:
            pass
        if g.get("worth") and g["worth"] != "N/A":
            parts.append(f"normal fiyatı {g['worth']}")
        try:
            pub = datetime.strptime(g.get("published_date", ""), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
        except ValueError:
            pub = now_utc
        link = g["open_giveaway_url"]
        items.append({
            "id": f"oyun_{len(items)}", "cat": cat["label"], "catId": cat["id"],
            "title": f"{name} — {store}{ek} ücretsiz", "source": store, "link": link,
            "nid": hashlib.sha1(link.encode("utf-8")).hexdigest()[:10],
            "pubDate": min(pub, now_utc).isoformat(), "image": g.get("image") or g.get("thumbnail"),
            "summary": (" · ".join(parts) or "Bitiş tarihi belirtilmemiş") + ".", "score": 7, "tone": "pozitif", "why_important": "",
        })
    items.sort(key=lambda i: i["pubDate"], reverse=True)
    return items[:20]


def split_burc(text):
    """'KOÇ ... BOĞA ...' biçimli tek metni burç anahtarlarına böler. Büyük harfli başlık şart."""
    text = re.sub(r"\s+", " ", text).strip()
    pat = re.compile(r"(?<![\wÇĞİÖŞÜçğıöşü])(" + "|".join(BURC_BASLIK) + r")(?![\wÇĞİÖŞÜçğıöşü])")
    hits = [(m.start(), m.end(), BURC_KEYS[BURC_BASLIK.index(m.group(1))]) for m in pat.finditer(text)]
    out = {}
    for i, (a, b, k) in enumerate(hits):
        seg = text[b:hits[i + 1][0] if i + 1 < len(hits) else len(text)].strip(" :-–")
        if len(seg) >= 40:
            out[k] = seg
    return out


def milliyet_burc(k, url=None):
    """Milliyet burç sayfasından yorum: 'Aylık Yorum Genel Özellikleri' ile '<Burç> Burcu Erkeği' arası.
    Günlük, haftalık ve aylık sayfalar aynı yapıda; url verilmezse günlük."""
    r = requests.get(url or MILLIYET_BURC.format(k), headers=HEADERS, timeout=15)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    t = html.unescape(re.sub(r"\s+", " ", soup.get_text(" ")))
    m = re.search(r"Aylık Yorum Genel Özellikleri (.+?) [^\s.]+(?: \([^)]*\))? Burcu Erkeği", t)
    t = m.group(1).strip() if m else ""
    # Haftalık metin "KOÇ Aşk & İlişkiler: ..." diye burç adıyla başlıyor: baştaki büyük harfli adı at.
    return re.sub(r"^(?:SAKA \(KOVA\)|KOÇ|BOĞA|İKİZLER|YENGEÇ|ASLAN|BAŞAK|TERAZİ|AKREP|YAY|OĞLAK|KOVA|BALIK)\s+", "", t)


def fetch_horoscope_periods():
    """Haftalık (ISO hafta) ve aylık yorumlar: dönem değişince bir kez 12 sayfa çekilir, yoksa eski veri kullanılır."""
    today = datetime.now(timezone(timedelta(hours=3))).date()
    keys = {"haftalik": "%d-W%02d" % today.isocalendar()[:2], "aylik": today.strftime("%Y-%m")}
    try:
        with open("news.json", encoding="utf-8") as f:
            old = json.load(f).get("horoscope_periods") or {}
    except Exception:
        old = {}
    out = {}
    for kind, url in MILLIYET_PERIOD.items():
        o = old.get(kind) or {}
        if o.get("period") == keys[kind] and len(o.get("signs") or {}) == 12:
            out[kind] = o
            continue
        signs = {}
        for k in BURC_KEYS:
            try:
                t = milliyet_burc(k, url.format(k))
                if len(t) >= 80:
                    signs[k] = t if len(t) <= 4000 else t[:4000].rsplit(". ", 1)[0] + "."
            except Exception as ex:
                print(f"  ! Milliyet {kind} {k}: {ex}", file=sys.stderr)
        out[kind] = {"period": keys[kind], "signs": signs} if len(signs) == 12 else o
    return out


def fetch_horoscope():
    """Günlük burç yorumları: önce kaynak sitelerin burç başına RSS'i (AI'sız), olmazsa Groq ile tek çağrı.
    Gün içinde bir kez çekilir; aynı günün verisi varsa news.json'dakini döndürür."""
    today = datetime.now(timezone(timedelta(hours=3))).date()
    label = f"{today.day} {AY_ADI[today.month - 1]} günlük burç yorumları"
    try:
        with open("news.json", encoding="utf-8") as f:
            old = json.load(f).get("horoscope")
    except Exception:
        old = None
    if old and old.get("v") == HORO_V and old.get("date") == today.isoformat() and len(old.get("signs") or []) == 12:
        return old
    signs = {}
    for k in BURC_KEYS:  # 1) Milliyet: burç başına tam günlük yorum (12 istek, AI yok)
        try:
            t = milliyet_burc(k)
            if len(t) >= 80:
                signs[k] = {"k": k, "text": t if len(t) <= 4000 else t[:4000].rsplit(". ", 1)[0] + ".", "link": MILLIYET_BURC.format(k)}
        except Exception as ex:
            print(f"  ! Milliyet {k}: {ex}", file=sys.stderr)
    if len(signs) == 12:
        return {"v": HORO_V, "date": today.isoformat(), "date_label": label, "source": "Milliyet", "signs": [signs[k] for k in BURC_KEYS]}
    print(f"  ! Burç kaynağı Milliyet: {len(signs)}/12 burç", file=sys.stderr)
    for url, src in (("https://www.takvim.com.tr/rss/astroloji.xml", "Takvim"),):  # 2) Takvim: burç başına tek cümle
        try:
            r = requests.get(url, headers=HEADERS, timeout=15)
            r.raise_for_status()
            signs = {}
            first = None
            for e in feedparser.parse(r.content).entries:
                key = re.sub(r"[^a-z]", "", _ascii_tr(e.get("title", "").split("(")[0]))
                if key in BURC_KEYS and e.get("link"):
                    first = first or e["link"]
                    signs[key] = {"k": key, "text": "", "link": e["link"]}
            # RSS yalnız "Devamı için tıklayınız" veriyor; her burç sayfası 12 burcun tamamını
            # "KOÇ ... BOĞA ..." başlıklarıyla içeriyor. Tek sayfa çek, başlıklara göre böl (AI yok).
            if first:
                page, _ = fetch_text_and_image(first)
                for k, t in split_burc(page or "").items():
                    if k in signs:
                        signs[k]["text"] = t if len(t) <= 4000 else t[:4000].rsplit(". ", 1)[0] + "."
            signs = {k: v for k, v in signs.items() if len(v["text"]) >= 40}
            if len(signs) == 12:
                return {"v": HORO_V, "date": today.isoformat(), "date_label": label, "source": src, "signs": [signs[k] for k in BURC_KEYS]}
            print(f"  ! Burç kaynağı {src}: {len(signs)}/12 burç", file=sys.stderr)
        except Exception as ex:
            print(f"  ! Burç kaynağı {src} alınamadı: {ex}", file=sys.stderr)
    try:  # yedek: 12 burç tek AI çağrısında
        raw = ask_ai("Bugün " + label + " için 12 burcun her birine 2-3 cümlelik, abartısız, pozitif ama gerçekçi Türkçe günlük yorum yaz. "
                     'Çıktı KESİNLİKLE şu JSON: {"koc":"...","boga":"...","ikizler":"...","yengec":"...","aslan":"...","basak":"...",'
                     '"terazi":"...","akrep":"...","yay":"...","oglak":"...","kova":"...","balik":"..."}')
        data = json.loads(clean_json_response(raw))
        if all(isinstance(data.get(k), str) and data[k].strip() for k in BURC_KEYS):
            return {"v": HORO_V, "date": today.isoformat(), "date_label": label, "source": "RADAR AI",
                    "signs": [{"k": k, "text": data[k].strip()[:600]} for k in BURC_KEYS]}
    except Exception as ex:
        print(f"  ! Burç AI yedeği başarısız: {ex}", file=sys.stderr)
        note_error("fetchers.fetch_horoscope", "tüm kaynaklar başarısız, dünkü veri", log=False)
    return old  # hiçbiri olmazsa dünkü veri (arayüz tarihini gösterir)


FEED_RETRY_S = 3


def _get_feed(url):
    """Geçici ağ hatasında (zaman aşımı / bağlantı kopması) bir kez daha dener; HTTP hata kodlarında (403, 404…) denemez."""
    try:
        return requests.get(url, headers=HEADERS, timeout=15)
    except (requests.Timeout, requests.ConnectionError):
        _time.sleep(FEED_RETRY_S)
        return requests.get(url, headers=HEADERS, timeout=15)


def fetch_category(cat, cache):
    free = []
    if cat.get("api") == "gamerpower":
        free = fetch_gamerpower(cat)[:8]  # üstte ücretsiz oyun kartları; haberlere de yer kalsın
        if not cat.get("feeds"):
            return free
    items = []
    now_utc = datetime.now(timezone.utc)
    for feed_url in cat["feeds"]:
        try:
            r = _get_feed(feed_url)
            r.raise_for_status()
            feed = feedparser.parse(r.content)
            for entry in feed.entries:
                title = entry.get("title", "")
                source = source_name(feed_url)
                pub_dt = now_utc
                if getattr(entry, "published_parsed", None):
                    pub_dt = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
                if pub_dt > now_utc: pub_dt = now_utc  # ileri tarihli girişler üste çıkmasın
                if (now_utc - pub_dt).total_seconds() > (cat.get("max_age", MAX_AGE_DAYS) * 86400): continue
                img = None
                if getattr(entry, "media_content", None): img = entry.media_content[0].get("url")
                elif hasattr(entry, "links"):
                    for l in entry.links:
                        if "image" in l.get("type", ""): img = l.get("href")
                link = entry.get("link", "")
                if not link.startswith("http"): continue
                items.append({
                    "id": f"{cat['id']}_{len(items)}", "cat": cat["label"], "catId": cat["id"],
                    "title": title, "source": source, "link": link,
                    # nid: linkten türetilen sabit kimlik (id sıra numarası, her çalıştırmada değişir).
                    "nid": hashlib.sha1(link.encode("utf-8")).hexdigest()[:10],
                    "pubDate": pub_dt.isoformat(), "image": img,
                    "rss_desc": entry.get("summary", "")
                })
                if feed_url in EN_FEEDS: items[-1]["lang"] = "en"
        except Exception as e:
            print(f"  ! Feed alınamadı ({feed_url}): {e}", file=sys.stderr)
            note_error("fetchers.fetch_category", "feed alınamadı", log=False, detail=urlparse(feed_url).netloc)  # hangi kaynak: alan adı yeter, URL/token yok
    seen, deduped = set(), []
    for it in items:
        if it["link"] in seen: continue
        seen.add(it["link"]); deduped.append(it)
    deduped.sort(key=lambda i: i["pubDate"], reverse=True)
    return free + balance_sources(deduped, 20)


def balance_sources(items, limit):
    """En yeni `limit` haber; tek kaynak listeyi doldurmasın: kaynak başına üst sınır, yer kalırsa sınır dışındakiler eklenir."""
    n = len({i["source"] for i in items})
    if len(items) <= limit or n < 2: return items[:limit]
    cap = max(4, -(-limit // n) + 1)
    sayac, ana, fazla = {}, [], []
    for i in items:
        sayac[i["source"]] = sayac.get(i["source"], 0) + 1
        (ana if sayac[i["source"]] <= cap else fazla).append(i)
    return sorted((ana + fazla)[:limit], key=lambda i: i["pubDate"], reverse=True)


import time as _time
import threading
_last_fetch = 0
_fetch_lock = threading.Lock()


def fetch_text_and_image(url, timeout=15):
    global _last_fetch
    # Lock içinde bekle: thread'ler istek başlangıçlarını en az 0.5 sn aralıkla sıralar.
    with _fetch_lock:
        now = _time.time()
        if now - _last_fetch < 0.5:
            _time.sleep(0.5 - (now - _last_fetch))
        _last_fetch = _time.time()
    text, og_image = "", None

    try:
        r = requests.get(url, headers=HEADERS, timeout=12)
        r.raise_for_status()
        text = trafilatura.extract(r.content, include_comments=False) or ""
        soup = BeautifulSoup(r.content, "html.parser")
        og = (soup.find("meta", property="og:image")
              or soup.find("meta", attrs={"name": "twitter:image"})
              or soup.find("meta", attrs={"name": "twitter:image:src"})
              or soup.find("meta", attrs={"itemprop": "image"})
              or soup.find("meta", attrs={"name": "image"}))
        if og is None:
            ld = soup.find("script", type="application/ld+json")
            if ld:
                try:
                    data = json.loads(ld.string or "")
                    if isinstance(data, list): data = data[0] if data else {}
                    img = data.get("image") if isinstance(data, dict) else None
                    if isinstance(img, list): img = img[0] if img else None
                    if isinstance(img, dict): img = img.get("url")
                    if isinstance(img, str) and img.startswith("http"):
                        og_image = img
                except Exception:
                    pass
        if og and og.get("content"):
            og_image = og["content"].strip()
            parsed = urlparse(url)
            if og_image.startswith("//"):
                og_image = f"{parsed.scheme}:{og_image}"
            elif og_image.startswith("/"):
                og_image = f"{parsed.scheme}://{parsed.netloc}{og_image}"
            elif not og_image.startswith("http"):
                og_image = None
    except Exception:
        pass
    return text[:MAX_TEXT_LENGTH], og_image


    # --- HAREMALTIN: detay sayfaları (ID'ler sabit: priceAlis/priceSatis) ---
def fetch_market(old_market=None):
    usdtry = eurtry = None
    try:
        r = requests.get("https://open.er-api.com/v6/latest/USD", timeout=10)
        rates = r.json().get("rates", {})
        usdtry = rates.get("TRY")
        if usdtry and rates.get("EUR"): eurtry = usdtry / rates.get("EUR")
    except Exception as e:
        note_error("fetchers.fetch_market", f"döviz alınamadı ({type(e).__name__})")
    old_market = old_market or {}
    ist = timezone(timedelta(hours=3))
    now_ist = datetime.now(ist)
    market_open = (now_ist.weekday() < 5 and 9.5 <= now_ist.hour + now_ist.minute / 60 <= 18)
    updated_at = now_ist.strftime("%H:%M")
    
    # Altın: sitenin Nabız sekmesiyle aynı kaynak (radar-market → truncgil); sağ sütun ve brifing tutarlı kalır.
    MKT_MAP = {"Gram Altın": "gram_altin", "CEYREKALTIN": "ceyrek_altin", "YARIMALTIN": "yarim_altin",
               "TAMALTIN": "tam_altin", "CUMHURIYETALTINI": "cumhuriyet_altin", "Ons Altın": "ons_altin",
               "Gram Gümüş": "gram_gumus", "22 Ayar Bilezik": "y22_altin", "Has Altın": "has_altin"}
    metals = {}
    try:
        for deneme in range(2):  # Worker/Truncgil ara sıra takılıyor (tek seferlik okuma zaman aşımı) → bir kez daha dene
            try:
                r = requests.get("https://radar-market.69sygknn4y.workers.dev/market?g=metal", headers=HEADERS, timeout=15)
                r.raise_for_status()
                break
            except requests.RequestException:
                if deneme:
                    raise
                time.sleep(3)
        for q in r.json().get("quotes") or []:
            key = MKT_MAP.get(q.get("k"))
            v = q.get("satis") or q.get("v")
            if key and isinstance(v, (int, float)) and v > 0:
                metals[key] = {"alis": q.get("alis") or v, "satis": v, "change_pct": q.get("p") or 0.0}
    except Exception as e:
        print(f"  ! radar-market altın hatası: {e}", file=sys.stderr)
        note_error("fetchers.fetch_market", "altın alınamadı", log=False)
        
    def mval(k):
        v = metals.get(k)
        if v: return v
        ov = old_market.get(k)
        return ov if isinstance(ov, dict) else {}
        
    g = mval("gram_altin")
    return {
        "usdtry": round(usdtry, 2) if usdtry else old_market.get("usdtry"),
        "eurtry": round(eurtry, 2) if eurtry else old_market.get("eurtry"),
        "gold_gram_try": (g.get("satis") if (g and g.get("satis")) else old_market.get("gold_gram_try")),
        "gram_altin": g, "ceyrek_altin": mval("ceyrek_altin"), "yarim_altin": mval("yarim_altin"),
        "tam_altin": mval("tam_altin"), "cumhuriyet_altin": mval("cumhuriyet_altin"),
        "ons_altin": mval("ons_altin"), "gram_gumus": mval("gram_gumus"),
        "has_altin": mval("has_altin"), "y22_altin": mval("y22_altin"),
        "market_open": market_open, "updated_at": updated_at
    }
def fetch_crypto(old_crypto=None):
    cryptos = []
    try:
        r = requests.get("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=try&include_24hr_change=true", timeout=10)
        data = r.json()
        if "bitcoin" in data: cryptos.append({"label": "Bitcoin", "price": data["bitcoin"]["try"], "change_pct": data["bitcoin"].get("try_24h_change", 0)})
        if "ethereum" in data: cryptos.append({"label": "Ethereum", "price": data["ethereum"]["try"], "change_pct": data["ethereum"].get("try_24h_change", 0)})
    except Exception as e:
        note_error("fetchers.fetch_crypto", type(e).__name__)
        return old_crypto or []
    return cryptos


def fetch_stocks(old_stocks=None):
    results = []
    for symbol, label in [("XU100.IS", "BIST 100"), ("^GSPC", "S&P 500"), ("^IXIC", "Nasdaq"), ("THYAO.IS", "THY"), ("ASELS.IS", "Aselsan"), ("GARAN.IS", "Garanti BBVA"), ("BIMAS.IS", "BİM"), ("AAPL", "Apple"), ("MSFT", "Microsoft"), ("NVDA", "Nvidia")]:
        try:
            r = requests.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=1d&interval=1d", headers=HEADERS, timeout=10)
            meta = r.json()["chart"]["result"][0]["meta"]
            prev = meta.get("chartPreviousClose") or meta.get("previousClose")
            price = meta.get("regularMarketPrice") or prev
            change_pct = round((price - prev) / prev * 100, 2) if (prev and price != prev) else 0.0
            results.append({"label": label, "price": round(price, 2), "change_pct": change_pct})
        except Exception:
            pass
    if not results:
        note_error("fetchers.fetch_stocks", "hiçbir hisse alınamadı")
    return results if results else (old_stocks or [])


def fetch_weather():
    # Open-Meteo ortak Actions IP'lerinde ara sıra 429/5xx verir: bir kez bekleyip yeniden dener, durum kodunu loga yazar.
    # Bu alanı site ve bülten okumuyor (ikisi de havayı kendi çeker): hata Telegram uyarısı üretmez, yalnız logda kalır.
    for deneme in range(2):
        try:
            r = requests.get("https://api.open-meteo.com/v1/forecast?latitude=41.1601&longitude=27.8055&current=temperature_2m,weather_code", timeout=10)
            r.raise_for_status()
            cw = r.json().get("current", {})
            return {"temp": cw.get("temperature_2m"), "desc": WEATHER_DESC.get(cw.get("weather_code"), "Bilinmiyor"), "city": "Çorlu"}
        except Exception as e:
            kod = getattr(getattr(e, "response", None), "status_code", "")
            print(f"  ! hava: {type(e).__name__} {kod}", file=sys.stderr)
            if deneme == 0:
                time.sleep(4)
                continue
    return None

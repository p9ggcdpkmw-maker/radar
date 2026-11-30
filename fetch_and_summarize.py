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

# --- YAPILANDIRMA ---
GROQ_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
if not GROQ_KEY and not GEMINI_KEY:
    print("HATA: Hiçbir API anahtarı bulunamadı!", file=sys.stderr)
    sys.exit(1)

AI_MODEL_GROQ   = os.environ.get("AI_MODEL_GROQ", "openai/gpt-oss-120b").strip()
AI_MODEL_GEMINI = os.environ.get("AI_MODEL_GEMINI", "gemini-3.5-flash-lite").strip()
CF_KEY  = os.environ.get("CF_API_TOKEN", "").strip()
CF_ACCT = os.environ.get("CF_ACCOUNT_ID", "").strip()
AI_MODEL_CF = os.environ.get("AI_MODEL_CF", "@cf/qwen/qwen3-30b-a3b-fp8").strip()
AI_TEMPERATURE  = float(os.environ.get("AI_TEMPERATURE", "0.2"))
AI_PROMPT_VER   = os.environ.get("AI_PROMPT_VER", "v1.3").strip()
SITE_URL        = os.environ.get("SITE_URL", "https://p9ggcdpkmw-maker.github.io/radar/").strip().rstrip("/") + "/"
RSS_LIMIT       = int(os.environ.get("RSS_LIMIT", "60"))
BRIEFING_TTL_H  = float(os.environ.get("BRIEFING_TTL_HOURS", "6"))
LAST_AI_MODEL = None

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
}

SOURCE_NAMES = {
    "webtekno": "Webtekno", "shiftdelete": "ShiftDelete", "donanimhaber": "DonanımHaber",
    "webrazzi": "Webrazzi", "chip": "CHIP Online",
    "bbci": "BBC Türkçe", "bbc": "BBC", "ntv": "NTV", "sozcu": "Sözcü", "hurriyet": "Hürriyet",
    "milliyet": "Milliyet", "cnnturk": "CNN Türk", "mhahaber": "MHA Haber", "hamileyim": "Hamileyim", "elle": "Elle",
    "aa": "Anadolu Ajansı", "trthaber": "TRT Haber", "haberturk": "Habertürk", "dw": "DW Türkçe",
    "t24": "T24", "diken": "Diken", "bloomberght": "Bloomberg HT", "ekonomim": "Ekonomim", "bigpara": "Bigpara"
}

# Kaynak karşılaştırma etiketi: sahiplik türü (yorum değil, kontrol edilebilir bilgi). Listede olmayan = Özel.
SOURCE_OWNER = {"Anadolu Ajansı": "Kamu", "TRT Haber": "Kamu", "BBC Türkçe": "Uluslararası", "BBC": "Uluslararası", "DW Türkçe": "Uluslararası"}

# Tıklama tuzağı: güçlü kalıp tek başına yeter, zayıflardan iki tane gerekir. Soru biçimli başlık tek başına tuzak sayılmaz
# (BBC'nin "neden?" açıklayıcıları gibi). Arşivle ayarlandı: tools yok, gerekirse buradan genişlet.
BAIT_STRONG = [r"\bkimdir\b", r"kaç yaşında", r"\bnereli\b", r"hangi kanalda", r"saat kaçta", r"canlı izle", r"inanamayacaksınız",
               r"\bbakın\b", r"\bşok\b", r"\bflaş\b", r"ağızları açık", r"sosyal medyayı salladı", r"gündem oldu", r"görenler şaşkın",
               r"herkes(i)? (şaşırttı|bunu)", r"^işte\b", r"\bişte (o|bu|detaylar|nedeni|sebebi|sonuçlar|liste)", r"yok artık",
               r"pes dedirten", r"\bmi oldu\?", r"nerede oldu\?", r"\bil il\b", r"aktüel katalo", r"neler geliyor", r"hangi ürünler", r"nasıl (izlenir|başvurulur)", r"\.\.\.\s*$"]
BAIT_WEAK = [r"!\s*$", r"merak edilen", r"!.*!"]
BAIT_LIMIT = 0.15  # 7 günlük tuzak oranı bunu aşan kaynak "Kaynaklarımız"da işaretlenir (çıkarma kararı elle)


def is_bait(title):
    t = tr_lower(title or "")
    if any(re.search(p, t) for p in BAIT_STRONG):
        return True
    caps = len(re.findall(r"\b[A-ZÇĞİÖŞÜ]{4,}\b", title or "")) >= 3
    return sum(1 for p in BAIT_WEAK if re.search(p, t)) + caps >= 2


def source_report(items):
    """Kaynak başına 7 günlük haber / tuzak sayısı. Günlük sayım news.json'da tutulur (aynı gün = son tur)."""
    today = datetime.now(timezone(timedelta(hours=3))).date().isoformat()
    try:
        with open("news.json", encoding="utf-8") as f:
            hist = json.load(f).get("source_stats") or {}
    except Exception:
        hist = {}
    day, seen = {}, set()
    for it in items:
        if it["link"] in seen:
            continue
        seen.add(it["link"])
        d = day.setdefault(it["source"], [0, 0])
        d[0] += 1
        d[1] += 1 if it.get("_bait") else 0
    hist[today] = day
    hist = {k: hist[k] for k in sorted(hist)[-7:]}
    tot = {}
    for dd in hist.values():
        for src, (n, b) in dd.items():
            t = tot.setdefault(src, [0, 0])
            t[0] += n
            t[1] += b
    rep = [{"source": src, "owner": SOURCE_OWNER.get(src, "Özel"), "n": n, "bait": b, "rate": round(b / n, 3) if n else 0,
            "flag": bool(n >= 10 and b / n > BAIT_LIMIT)} for src, (n, b) in tot.items()]
    rep.sort(key=lambda r: (r["rate"], -r["n"]))
    return hist, rep


CATEGORIES = [
    # Ücretsiz Oyun: RSS + anahtar kelime teknoloji haberi topluyordu; GamerPower API yalnız gerçek kampanyaları verir.
    {"id": "oyun", "label": "Ücretsiz Oyun", "api": "gamerpower"},
    {"id": "teknoloji", "label": "Teknoloji", "feeds": ["https://www.donanimhaber.com/rss/tum/", "https://shiftdelete.net/feed", "https://www.webtekno.com/rss.xml", "https://webrazzi.com/feed/"]},
    {"id": "bilim", "label": "Bilim", "feeds": ["https://www.ntv.com.tr/son-dakika.rss", "https://feeds.bbci.co.uk/turkce/rss.xml"]},
    {"id": "ekonomi", "label": "Ekonomi", "feeds": ["https://www.bloomberght.com/rss", "https://www.ekonomim.com/rss"]},
    {"id": "dunya", "label": "Dünya", "feeds": ["https://www.ntv.com.tr/son-dakika.rss", "https://www.trthaber.com/sondakika.rss", "https://feeds.bbci.co.uk/turkce/rss.xml"]},
    {"id": "yasam", "label": "Yaşam", "feeds": ["https://www.ntv.com.tr/yasam.rss", "https://www.ntv.com.tr/saglik.rss", "https://www.trthaber.com/saglik_articles.rss", "https://www.hamileyim.net/feed", "https://www.elle.com.tr/rss", "https://www.haberturk.com/rss/kategori/saglik.xml"]},
    {"id": "gundem", "label": "Gündem", "feeds": ["https://www.ntv.com.tr/son-dakika.rss", "https://www.trthaber.com/sondakika.rss", "https://www.aa.com.tr/tr/rss/default?cat=guncel", "https://www.diken.com.tr/feed/", "https://www.hurriyet.com.tr/rss/anasayfa", "https://www.mhahaber.com/rss"]},
]

MAX_AGE_DAYS = 1.0
MAX_TEXT_LENGTH = 3500
WEATHER_DESC = {0:"Açık",1:"Az bulutlu",2:"Parçalı bulutlu",3:"Kapalı",45:"Sisli",48:"Kırağı sisi",51:"Hafif çisenti",53:"Çisenti",55:"Yoğun çisenti",61:"Hafif yağmur",63:"Yağmur",65:"Şiddetli yağmur",71:"Hafif kar",73:"Kar",75:"Yoğun kar",80:"Sağanak",81:"Sağanak",82:"Şiddetli sağanak",95:"Gök gürültülü sağanak",96:"Dolu",99:"Şiddetli dolu"}


def tr_lower(text):
    return text.replace('İ', 'i').replace('I', 'ı').lower()


def source_name(feed_url):
    """feeds.bbci.co.uk gibi alt alan adlarını atlayıp gerçek kaynağı bulur."""
    host = urlparse(feed_url).netloc.lower()
    parts = [p for p in host.split('.') if p and p not in ("www", "feeds", "rss", "m", "api")]
    for p in parts:
        if p in SOURCE_NAMES:
            return SOURCE_NAMES[p]
    return parts[0].capitalize() if parts else "Haber"


def clamp_int(val, lo, hi, default=None):
    try:
        n = int(float(val))
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, n))


def xe(value):
    """XML metnini ve atribütünü güvenli hale getirir (kontrol karakterleri dahil)."""
    s = str(value if value is not None else "")
    s = re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F]', '', s)
    return _xml_escape(s, {'"': "&quot;", "'": "&apos;"})


def write_atomic(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


NTFY_TOKEN = os.environ.get("NTFY_TOKEN", "").strip()


def ntfy(topic, title, msg, tags="", priority=3):
    if not topic: return
    payload = {
        "topic": topic, "title": title, "message": msg,
        "tags": tags.split(",") if tags else [], "priority": priority
    }
    headers = {"Authorization": f"Bearer {NTFY_TOKEN}"} if NTFY_TOKEN else {}
    try:
        res = requests.post("https://ntfy.sh/", json=payload, headers=headers, timeout=10)
        if res.status_code in (401, 403) and NTFY_TOKEN:
            print(f"  ! Ntfy token reddetti ({topic}) — güvenlik nedeniyle tokensiz deneme YAPILMADI.", file=sys.stderr)
            return
        res.raise_for_status()
    except Exception as e:
        print(f"  ! Ntfy hatası ({topic}): {e}", file=sys.stderr)


TG_TOKEN = os.environ.get("TELEGRAM_TOKEN", "").strip()
TG_CHAT = os.environ.get("TELEGRAM_CHAT", "").strip()
BTDN_TOKEN = os.environ.get("BUTTONDOWN_TOKEN", "").strip()
TG_SESSIZ = os.environ.get("TG_SESSIZ", "1").strip() == "1"


def bd_send(subject, body):
    if not BTDN_TOKEN: return
    try:
        resp = requests.post("https://api.buttondown.com/v1/emails",
                             json={"subject": subject, "body": body},
                             headers={"Authorization": f"Token {BTDN_TOKEN}"}, timeout=10)
        resp.raise_for_status()
    except Exception as e:
        print(f"  ! Buttondown hatası: {e}", file=sys.stderr)


def tg_send(text, retry=2, silent=False, markup=None):
    if not TG_TOKEN or not TG_CHAT: return
    for attempt in range(retry):
        try:
            requests.post(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage",
                          json={"chat_id": TG_CHAT, "text": text[:4000],
                                "disable_web_page_preview": True,
                                "disable_notification": silent, **({"reply_markup": markup} if markup else {})}, timeout=10)
            return
        except Exception as e:
            err_msg = str(e).replace(TG_TOKEN, "***TOKEN***") if TG_TOKEN else str(e)
            print(f"  ! Telegram hatası ({attempt+1}/{retry}): {err_msg}", file=sys.stderr)
            if attempt < retry-1: time.sleep(3)


def clean_json_response(text):
    """AI'nın JSON cevabını temizler; iç içe veya birden fazla JSON varsa sadece ilk geçerli nesneyi döndürür."""
    text = text.strip()
    if text.startswith("```json"): text = text[7:]
    elif text.startswith("```"): text = text[3:]
    if text.endswith("```"): text = text[:-3]
    text = text.strip()
    # İlk { ... } bloğunu bul
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if not match:
        return text
    json_str = match.group(0)
    # İç içe JSON varsa sadece ilkini al
    try:
        json.loads(json_str)
        return json_str
    except json.JSONDecodeError:
        # Geçersizse, ilk geçerli JSON nesnesini bul
        depth = 0
        for i, char in enumerate(json_str):
            if char == '{':
                depth += 1
            elif char == '}':
                depth -= 1
                if depth == 0:
                    return json_str[:i+1]
        return json_str
    
def extractive_summary(text, max_chars=280):
    """AI hiç yanıt vermezse: gövdenin ilk cümlelerini tarafsız özet olarak kullan."""
    t = re.sub(r"\s+", " ", (text or "")).strip()
    if len(t) < 40:
        return ""
    sentences = re.split(r"(?<=[.!?…])\s+", t)
    out = sentences[0]
    if len(sentences) > 1 and len(out) + len(sentences[1]) + 1 <= max_chars:
        out += " " + sentences[1]
    if len(out) > max_chars:
        out = out[:max_chars].rsplit(" ", 1)[0] + "…"
    return out
    
# Ay + yönelme eki (ünlü uyumu): "3 Aralık'a", "5 Eylül'e"
TR_AY = ["Ocak'a", "Şubat'a", "Mart'a", "Nisan'a", "Mayıs'a", "Haziran'a", "Temmuz'a", "Ağustos'a", "Eylül'e", "Ekim'e", "Kasım'a", "Aralık'a"]
# Mağaza + bulunma eki: Steam "stim" okunur → 'de
STORE_EK = {"Epic Games Store": "'da", "Steam": "'de", "GOG": "'da"}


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


BURC_KEYS = ["koc", "boga", "ikizler", "yengec", "aslan", "basak", "terazi", "akrep", "yay", "oglak", "kova", "balik"]
AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def _ascii_tr(t):
    return tr_lower(t).translate(str.maketrans("çğıöşüâ", "cgiosua"))


HORO_V = 3  # ayrıştırma değişince artır: aynı günün eski (hatalı) verisi yeniden kullanılmasın
BURC_BASLIK = ["KOÇ", "BOĞA", "İKİZLER", "YENGEÇ", "ASLAN", "BAŞAK", "TERAZİ", "AKREP", "YAY", "OĞLAK", "KOVA", "BALIK"]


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


MILLIYET_BURC = "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-gunluk-yorum/"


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


MILLIYET_PERIOD = {"haftalik": "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-haftalik-yorum/",
                   "aylik": "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-aylik-yorum/"}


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
    return old  # hiçbiri olmazsa dünkü veri (arayüz tarihini gösterir)


def fetch_category(cat, cache):
    if cat.get("api") == "gamerpower":
        return fetch_gamerpower(cat)
    items = []
    now_utc = datetime.now(timezone.utc)
    for feed_url in cat["feeds"]:
        try:
            r = requests.get(feed_url, headers=HEADERS, timeout=15)
            r.raise_for_status()
            feed = feedparser.parse(r.content)
            for entry in feed.entries:
                title = entry.get("title", "")
                source = source_name(feed_url)
                pub_dt = now_utc
                if getattr(entry, "published_parsed", None):
                    pub_dt = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
                if pub_dt > now_utc: pub_dt = now_utc  # ileri tarihli girişler üste çıkmasın
                if (now_utc - pub_dt).total_seconds() > (MAX_AGE_DAYS * 86400): continue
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
        except Exception as e:
            print(f"  ! Feed alınamadı ({feed_url}): {e}", file=sys.stderr)
    seen, deduped = set(), []
    for it in items:
        if it["link"] in seen: continue
        seen.add(it["link"]); deduped.append(it)
    deduped.sort(key=lambda i: i["pubDate"], reverse=True)
    return deduped[:20]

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

    # --- HAREMALTIN: detay sayfaları (ID'ler sabit: priceAlis/priceSatis) ---
def fetch_market(old_market=None):
    usdtry = eurtry = None
    try:
        r = requests.get("https://open.er-api.com/v6/latest/USD", timeout=10)
        rates = r.json().get("rates", {})
        usdtry = rates.get("TRY")
        if usdtry and rates.get("EUR"): eurtry = usdtry / rates.get("EUR")
    except Exception:
        pass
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
        r = requests.get("https://radar-market.69sygknn4y.workers.dev/market?g=metal", headers=HEADERS, timeout=15)
        r.raise_for_status()
        for q in r.json().get("quotes") or []:
            key = MKT_MAP.get(q.get("k"))
            v = q.get("satis") or q.get("v")
            if key and isinstance(v, (int, float)) and v > 0:
                metals[key] = {"alis": q.get("alis") or v, "satis": v, "change_pct": q.get("p") or 0.0}
    except Exception as e:
        print(f"  ! radar-market altın hatası: {e}", file=sys.stderr)
        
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
    except Exception:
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
    return results if results else (old_stocks or [])


def fetch_weather():
    try:
        r = requests.get("https://api.open-meteo.com/v1/forecast?latitude=41.1601&longitude=27.8055&current=temperature_2m,weather_code", timeout=10)
        r.raise_for_status()
        cw = r.json().get("current", {})
        return {"temp": cw.get("temperature_2m"), "desc": WEATHER_DESC.get(cw.get("weather_code"), "Bilinmiyor"), "city": "Çorlu"}
    except Exception:
        return None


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
    global LAST_AI_MODEL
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
                    "model": LAST_AI_MODEL or "unknown",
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
                "model": LAST_AI_MODEL or "unknown",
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
    if GROQ_KAPALI and groq_warned != today:
        tg_send("⚠️ RADAR: Groq günlük kotası doldu. Bu turda özetler yedek modelle yazıldı "
                f"(Gemini: {AI_STATS['gemini']} · Cloudflare: {AI_STATS['cf']} · özetsiz: {AI_STATS['bos']}). "
                "Kota gece sıfırlanır; sorun sürerse cron'u seyrekleştir.")
        groq_warned = today
    out = {
        "updated": datetime.now(timezone.utc).isoformat(),
        "meta": {
            "generated_at": final_generated_at,
            "model": LAST_AI_MODEL or "unknown",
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
# ask_ai, summarize_batch ve cluster_items güncellenir. Eski kod silinmez.
import atexit

AI_PACE = float(os.environ.get("AI_PACE_SECONDS", "10"))
AI_TEXT_LIMIT = int(os.environ.get("AI_TEXT_LIMIT", "700"))
EVENT_CLUSTER = os.environ.get("EVENT_CLUSTER", "0").strip() == "1"
AI_STATS = {"groq": 0, "gemini": 0, "cf": 0, "bos": 0, "groq429": 0, "bekleme": 0.0, "_uyari": 0}
GROQ_KAPALI = False


def _radar_ai_ozeti():
        print("AI özeti → Groq: {} · Gemini: {} · Cloudflare: {} · boş cevap: {} · Groq 429: {} · beklenen: {:.0f} sn".format(
        AI_STATS["groq"], AI_STATS["gemini"], AI_STATS["cf"], AI_STATS["bos"],
        AI_STATS["groq429"], AI_STATS["bekleme"]))


atexit.register(_radar_ai_ozeti)


def _gunluk_limit_mi(resp):
    try:
        msg = json.dumps(resp.json(), ensure_ascii=False).lower()
    except Exception:
        msg = (getattr(resp, "text", "") or "").lower()
    return ("per day" in msg) or ("tpd" in msg) or ("rpd" in msg)


def _bekleme_suresi(resp, varsayilan):
    ra = resp.headers.get("retry-after") or resp.headers.get("Retry-After")
    try:
        w = float(ra)
    except (TypeError, ValueError):
        w = float(varsayilan)
    return max(1.0, min(w, 90.0))


def ask_ai(prompt, is_json=True):
    """Groq önce; 429'da bekleyip tekrar dener, günlük kotada o tur için kapanır."""
    global LAST_AI_MODEL, GROQ_KAPALI

    if not GROQ_KEY and not AI_STATS["_uyari"]:
        print("  ! GROQ_API_KEY tanımsız — Gemini kullanılıyor.", file=sys.stderr)
        AI_STATS["_uyari"] = 1

    if GROQ_KEY and not GROQ_KAPALI:
        for attempt in range(4):
            try:
                body = {"model": AI_MODEL_GROQ, "max_tokens": 1600, "temperature": AI_TEMPERATURE,
                        "messages": [{"role": "user", "content": prompt}], "reasoning_effort": "low"}
                if is_json: body["response_format"] = {"type": "json_object"}
                resp = requests.post("https://api.groq.com/openai/v1/chat/completions",
                                     headers={"Authorization": f"Bearer {GROQ_KEY}"}, json=body, timeout=45)
                if resp.status_code == 429:
                    AI_STATS["groq429"] += 1
                    if _gunluk_limit_mi(resp):
                        GROQ_KAPALI = True
                        print("  ! Groq GÜNLÜK kota doldu — bu turda Groq kapatıldı, Gemini deneniyor.", file=sys.stderr)
                        break
                    w = _bekleme_suresi(resp, 12 + attempt * 10)
                    AI_STATS["bekleme"] += w
                    print(f"  ! Groq 429 (hız limiti) — {w:.0f} sn bekleniyor, tekrar denenecek ({attempt + 1}/4)", file=sys.stderr)
                    time.sleep(w)
                    continue
                resp.raise_for_status()
                LAST_AI_MODEL = AI_MODEL_GROQ
                AI_STATS["groq"] += 1
                time.sleep(AI_PACE)
                return resp.json()["choices"][0]["message"]["content"]
            except Exception as e:
                print(f"  ! Groq hatası: {e}", file=sys.stderr)
                time.sleep(2)

    if GEMINI_KEY:
        for attempt in range(2):
            try:
                body = {"model": AI_MODEL_GEMINI, "max_tokens": 1600, "temperature": AI_TEMPERATURE,
                        "messages": [{"role": "user", "content": prompt}]}
                if is_json: body["response_format"] = {"type": "json_object"}
                resp = requests.post("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                                     headers={"Authorization": f"Bearer {GEMINI_KEY}"}, json=body, timeout=60)
                if resp.status_code == 429:
                    w = _bekleme_suresi(resp, 15)
                    print(f"  ! Gemini 429 — {w:.0f} sn bekleniyor.", file=sys.stderr)
                    time.sleep(w); continue
                resp.raise_for_status()
                LAST_AI_MODEL = AI_MODEL_GEMINI
                AI_STATS["gemini"] += 1
                return resp.json()["choices"][0]["message"]["content"]
            except Exception as e:
                print(f"  ! Gemini hatası: {e}", file=sys.stderr)
                time.sleep(3)
    if CF_KEY and CF_ACCT:
        for attempt in range(2):
            try:
                body = {"model": AI_MODEL_CF, "max_tokens": 1600,
                        "messages": [{"role": "user", "content": prompt}]}
                resp = requests.post(
                    f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCT}/ai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {CF_KEY}"}, json=body, timeout=90)
                if resp.status_code == 429:
                    time.sleep(10); continue
                resp.raise_for_status()
                LAST_AI_MODEL = AI_MODEL_CF
                AI_STATS["cf"] += 1
                return resp.json()["choices"][0]["message"]["content"]
            except Exception as e:
                print(f"  ! Cloudflare hatası: {e}", file=sys.stderr)
                time.sleep(3)

    AI_STATS["bos"] += 1
    print("  ! AI yanıt vermedi — bu parti özetlenemedi (sonraki turda tekrar denenecek).", file=sys.stderr)
    return ""


def summarize_batch(items):
    """Metni olmayan haberi AI'a göndermez; içeriği kısaltarak token tasarrufu yapar."""
    if not items: return {}
    lines, bos = [], []
    for it in items:
        content = it.get("text") or BeautifulSoup(it.get("rss_desc", ""), "html.parser").get_text()
        content = (content or "").strip()
        if len(content) < 40:
            bos.append(it["id"])
            continue
        lines.append(f"ID: {it['id']} | Başlık: {it['title']} | İçerik: {content[:AI_TEXT_LIMIT]}")
    if not lines:
        return {}
    if bos:
        print(f"  · Metni olmayan {len(bos)} haber AI'a gönderilmedi (kota tasarrufu).")

    prompt = (
        "Aşağıdaki haberleri Türkçe, 2 cümlelik tarafsız bir dille özetle. "
        "Her haber için 5 alan doldur:\n"
        "1. 'summary': tarafsız özet\n"
        "2. 'score': 1-10 önem puanı\n"
        "3. 'tone': 'pozitif' / 'nötr' / 'negatif'\n"
        "4. 'why_important': neden okumalıyız (1 kısa cümle)\n"
        "5. 'bias_score': 0-10 dil abartısı (0 tarafsız, 10 tık tuzağı)\n"
        "Sadece şu JSON'u ver, başka metin yazma:\n"
        '{"summaries":[{"id":"haber_id","summary":"özet","score":8,"tone":"nötr","why_important":"cümle","bias_score":3}]}\n\n'
        + "\n".join(lines)
    )
    raw = ask_ai(prompt)
    if not raw:
        return {}
    try:
        arr = json.loads(clean_json_response(raw)).get("summaries", [])
        result = {}
        for item in arr:
            iid = item.get("id")
            if not iid: continue
            tone = item.get("tone")
            if tone not in ("pozitif", "nötr", "negatif"): tone = "nötr"
            result[iid] = {
                "summary": item.get("summary") or "Özet oluşturulamadı.",
                "score": clamp_int(item.get("score"), 1, 10, 5),
                "tone": tone,
                "why_important": item.get("why_important", ""),
                "bias_score": clamp_int(item.get("bias_score"), 0, 10, None),
            }
        return result
    except Exception as e:
        print(f"JSON Ayrıştırma Hatası: {e}", file=sys.stderr)
        return {}


def _ai_olay_gruplari(clusters):
    lines = [f"{i}: {c['members'][0]['title']}" for i, c in enumerate(clusters[:120])]
    prompt = (
        "Numaralı haber başlıklarında SADECE aynı somut olayı anlatanları grupla. "
        "Emin değilsen gruplama. Her grupta en az 2 numara olsun. Gruplanmayanları yazma.\n"
        'Sadece şu JSON: {"groups":[{"event":"olayın kısa adı","idx":[3,7]}]}\n\n' + "\n".join(lines)
    )
    raw = ask_ai(prompt)
    if not raw: return []
    try:
        out = []
        for g in json.loads(clean_json_response(raw)).get("groups", []):
            idx = []
            for x in g.get("idx", []):
                try: idx.append(int(x))
                except (TypeError, ValueError): pass
            if len(idx) >= 2:
                out.append({"event": str(g.get("event", ""))[:120], "idx": idx})
        return out
    except Exception as e:
        print(f"  ! Olay kümeleme atlandı: {e}", file=sys.stderr)
        return []


def cluster_items(all_items):
    seen, clusters = set(), []
    for it in all_items:
        if it["link"] in seen: continue
        norm = " ".join(re.sub(r'[^\w\s]', '', tr_lower(it["title"])).split())
        found = None
        for c in clusters:
            sm = difflib.SequenceMatcher(None, norm, c["norm"])
            if sm.real_quick_ratio() > 0.75 and sm.quick_ratio() > 0.75 and sm.ratio() > 0.75:
                found = c; break
        if found:
            found["members"].append(it)
        else:
            clusters.append({"norm": norm, "members": [it], "event": ""})
        seen.add(it["link"])

    n0 = len(clusters)
    if EVENT_CLUSTER and n0 > 3:
        groups = _ai_olay_gruplari(clusters)
        if groups:
            merged, used = [], set()
            for g in groups:
                idxs = [i for i in dict.fromkeys(g["idx"]) if 0 <= i < n0 and i not in used]
                if len(idxs) < 2: continue
                base = clusters[idxs[0]]
                for i in idxs[1:]:
                    base["members"].extend(clusters[i]["members"]); used.add(i)
                used.add(idxs[0]); base["event"] = g.get("event", "")
                merged.append(base)
            for i, c in enumerate(clusters):
                if i not in used: merged.append(c)
            clusters = merged
            print(f"Olay kümeleme: {n0} başlık → {len(clusters)} olay")

    final = []
    for c in clusters:
        it = c["members"][0]
        others = c["members"][1:]
        if others:
            others.sort(key=lambda x: x.get("pubDate", ""))
            it["other_sources"] = [{"source": o["source"], "link": o["link"], "pubDate": o.get("pubDate"), "title": o.get("title", ""),
                                   "owner": SOURCE_OWNER.get(o["source"], "Özel")} for o in others]
            it["event_count"] = len(c["members"])
            if c.get("event"): it["event_title"] = c["event"]
        it["owner"] = SOURCE_OWNER.get(it["source"], "Özel")
        final.append(it)
    return final
# ================= /RADAR EK PAKET v2 =================

if __name__ == "__main__":
    main()

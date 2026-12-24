"""RADAR bot ayarları: ortam değişkenleri, kaynaklar, sabitler. Hiçbir radar modülünü import etmez."""
import os


# --- YAPILANDIRMA ---
GROQ_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
# Anahtar kontrolü (ve çıkış) pipeline.main()'de: bu modülü import etmek (editör, araçlar, testler) süreci öldürmesin.


AI_MODEL_GROQ   = os.environ.get("AI_MODEL_GROQ", "openai/gpt-oss-120b").strip()
AI_MODEL_GEMINI = os.environ.get("AI_MODEL_GEMINI", "gemini-3.5-flash-lite").strip()
CF_KEY  = os.environ.get("CF_API_TOKEN", "").strip()
CF_ACCT = os.environ.get("CF_ACCOUNT_ID", "").strip()
AI_MODEL_CF = os.environ.get("AI_MODEL_CF", "@cf/meta/llama-3.1-8b-instruct-fast").strip()
AI_TEMPERATURE  = float(os.environ.get("AI_TEMPERATURE", "0.2"))
AI_PROMPT_VER   = os.environ.get("AI_PROMPT_VER", "v1.3").strip()
SITE_URL        = os.environ.get("SITE_URL", "https://p9ggcdpkmw-maker.github.io/radar/").strip().rstrip("/") + "/"
RSS_LIMIT       = int(os.environ.get("RSS_LIMIT", "60"))
BRIEFING_TTL_H  = float(os.environ.get("BRIEFING_TTL_HOURS", "6"))


HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
}


SOURCE_NAMES = {
    "webtekno": "Webtekno", "shiftdelete": "ShiftDelete", "donanimhaber": "DonanımHaber",
    "webrazzi": "Webrazzi", "chip": "CHIP Online", "evrimagaci": "Evrim Ağacı", "tubitak": "TÜBİTAK Bilim Genç",
    "bbci": "BBC Türkçe", "bbc": "BBC", "ntv": "NTV", "sozcu": "Sözcü", "hurriyet": "Hürriyet",
    "milliyet": "Milliyet", "cnnturk": "CNN Türk", "mhahaber": "MHA Haber", "hamileyim": "Hamileyim", "elle": "Elle",
    "aa": "Anadolu Ajansı", "trthaber": "TRT Haber", "haberturk": "Habertürk", "dw": "DW Türkçe",
    "t24": "T24", "diken": "Diken", "bloomberght": "Bloomberg HT", "ekonomim": "Ekonomim", "bigpara": "Bigpara",
    "merlininkazani": "Merlin'in Kazanı", "ign": "IGN", "pcgamer": "PC Gamer", "gamesradar": "GamesRadar", "rockpapershotgun": "Rock Paper Shotgun", "gameinformer": "Game Informer", "gamespot": "GameSpot", "eurogamer": "Eurogamer"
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


CATEGORIES = [
    # Oyun: GamerPower ücretsiz oyun kampanyaları (API) + oyun haberi RSS'leri (1 Türkçe + 3 İngilizce; İngilizceyi AI Türkçe özetler).
    {"id": "oyun", "label": "Oyun", "api": "gamerpower", "feeds": ["https://www.merlininkazani.com/feed/", "https://www.pcgamer.com/rss/", "https://www.gamesradar.com/rss/", "https://www.rockpapershotgun.com/feed", "https://www.gameinformer.com/rss.xml", "https://www.gamespot.com/feeds/news/", "https://www.eurogamer.net/feed"]},
    {"id": "teknoloji", "label": "Teknoloji", "feeds": ["https://www.donanimhaber.com/rss/tum/", "https://shiftdelete.net/feed", "https://www.webtekno.com/rss.xml", "https://webrazzi.com/feed/"]},
    # Bilim: yalnız bilim kaynakları (genel son dakika beslemesi KOYMA: aynı bağlantı ilk işlenen kategoride kalır). Günde az yazı → 3 günlük pencere.
    {"id": "bilim", "label": "Bilim", "max_age": 3, "feeds": ["https://evrimagaci.org/rss.xml", "https://www.trthaber.com/bilim_teknoloji_articles.rss", "https://bilimgenc.tubitak.gov.tr/rss.xml"]},
    {"id": "ekonomi", "label": "Ekonomi", "feeds": ["https://www.bloomberght.com/rss", "https://www.ekonomim.com/rss", "https://www.trthaber.com/ekonomi_articles.rss", "https://www.ntv.com.tr/ekonomi.rss"]},
    # Dünya/Gündem: yalnız konu beslemeleri (son dakika beslemesi KOYMA: yurt içi haberler Dünya'ya düşüyordu).
    {"id": "dunya", "label": "Dünya", "feeds": ["https://www.trthaber.com/dunya_articles.rss", "https://www.ntv.com.tr/dunya.rss"]},
    {"id": "yasam", "label": "Yaşam", "feeds": ["https://www.ntv.com.tr/yasam.rss", "https://www.ntv.com.tr/saglik.rss", "https://www.trthaber.com/saglik_articles.rss", "https://www.hamileyim.net/feed", "https://www.elle.com.tr/rss", "https://www.haberturk.com/rss/kategori/saglik.xml"]},
    {"id": "gundem", "label": "Gündem", "feeds": ["https://www.trthaber.com/gundem_articles.rss", "https://www.ntv.com.tr/turkiye.rss", "https://feeds.bbci.co.uk/turkce/rss.xml", "https://www.aa.com.tr/tr/rss/default?cat=guncel", "https://www.hurriyet.com.tr/rss/anasayfa", "https://www.mhahaber.com/rss"]},
]


# İngilizce beslemeler: AI Türkçe başlık + özet üretir; kategori başı AI sınırına takılmaz (toplam MAX_AI_SUMMARIES yine geçerli).
EN_FEEDS = {"https://www.pcgamer.com/rss/", "https://www.gamesradar.com/rss/", "https://www.rockpapershotgun.com/feed", "https://www.gameinformer.com/rss.xml", "https://www.gamespot.com/feeds/news/", "https://www.eurogamer.net/feed"}

MAX_AGE_DAYS = 1.0
MAX_TEXT_LENGTH = 3500
WEATHER_DESC = {0:"Açık",1:"Az bulutlu",2:"Parçalı bulutlu",3:"Kapalı",45:"Sisli",48:"Kırağı sisi",51:"Hafif çisenti",53:"Çisenti",55:"Yoğun çisenti",61:"Hafif yağmur",63:"Yağmur",65:"Şiddetli yağmur",71:"Hafif kar",73:"Kar",75:"Yoğun kar",80:"Sağanak",81:"Sağanak",82:"Şiddetli sağanak",95:"Gök gürültülü sağanak",96:"Dolu",99:"Şiddetli dolu"}


NTFY_TOKEN = os.environ.get("NTFY_TOKEN", "").strip()


TG_TOKEN = os.environ.get("TELEGRAM_TOKEN", "").strip()
TG_CHAT = os.environ.get("TELEGRAM_CHAT", "").strip()
BTDN_TOKEN = os.environ.get("BUTTONDOWN_TOKEN", "").strip()
TG_SESSIZ = os.environ.get("TG_SESSIZ", "1").strip() == "1"


# Ay + yönelme eki (ünlü uyumu): "3 Aralık'a", "5 Eylül'e"
TR_AY = ["Ocak'a", "Şubat'a", "Mart'a", "Nisan'a", "Mayıs'a", "Haziran'a", "Temmuz'a", "Ağustos'a", "Eylül'e", "Ekim'e", "Kasım'a", "Aralık'a"]
# Mağaza + bulunma eki: Steam "stim" okunur → 'de
STORE_EK = {"Epic Games Store": "'da", "Steam": "'de", "GOG": "'da"}


BURC_KEYS = ["koc", "boga", "ikizler", "yengec", "aslan", "basak", "terazi", "akrep", "yay", "oglak", "kova", "balik"]
AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


HORO_V = 3  # ayrıştırma değişince artır: aynı günün eski (hatalı) verisi yeniden kullanılmasın
BURC_BASLIK = ["KOÇ", "BOĞA", "İKİZLER", "YENGEÇ", "ASLAN", "BAŞAK", "TERAZİ", "AKREP", "YAY", "OĞLAK", "KOVA", "BALIK"]


MILLIYET_BURC = "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-gunluk-yorum/"


MILLIYET_PERIOD = {"haftalik": "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-haftalik-yorum/",
                   "aylik": "https://www.milliyet.com.tr/pembenar/astroloji/{}-burcu-aylik-yorum/"}


AI_PACE = float(os.environ.get("AI_PACE_SECONDS", "15"))
# Groq ücretsiz katman: gpt-oss-120b günde 100 istek (kayan 24 sa). Parti büyüdükçe çağrı sayısı düşer; çağrı başına ~1k token, TPM sorun değil.
AI_BATCH = int(os.environ.get("AI_BATCH", "6"))
# Groq'un kategori sınırına takılan haberler Gemini'ye gider (tur başına en fazla bu kadar istek; hata/kota olursa AI'sız özet).
GEMINI_EK_ISTEK = int(os.environ.get("GEMINI_EK_ISTEK", "4"))
GEMINI_PARTI = int(os.environ.get("GEMINI_PARTI", "8"))
AI_TEXT_LIMIT = int(os.environ.get("AI_TEXT_LIMIT", "700"))
EVENT_CLUSTER = os.environ.get("EVENT_CLUSTER", "0").strip() == "1"

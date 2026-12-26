# 📡 RADAR

**Yapay zekâ ile özetlenmiş haber akışı + canlı piyasa terminali + canlı skorlar + radyo + Telegram bildirimleri + sabah brifingi. 
Sunucu yok, aylık maliyet 0 ₺.**

[![Haber Botu](https://github.com/p9ggcdpkmw-maker/radar/actions/workflows/update-news.yml/badge.svg)](https://github.com/p9ggcdpkmw-maker/radar/actions/workflows/update-news.yml)
🔗 **Canlı:** https://p9ggcdpkmw-maker.github.io/radar/

GitHub Actions **3 saatte bir** haberleri toplar (Cloudflare cron'u da tetikler; GitHub cron'una güvenilmez), 
Groq ile özetler/puanlar, sonucu statik dosya olarak GitHub Pages'e yazar. 
Piyasa katmanı tarayıcıdan + Cloudflare worker'dan **canlı** akar. 
Her sabah 08:00'de sabah brifingi Telegram'a ve e-posta abonelerine gider. 
Kişisel Telegram bildirimleri (favori takım golü, favori kaynak haberi) `radar-notify` worker'ından gelir. 
Kurulumdan sonra bakım gerektirmez; bir şey bozulursa site kendi kendini ihbar eder.

---

## 📸 Ekran görüntüleri

<table>
<tr>
<td align="center"><img src="docs/img/mobil-anasayfa.jpg" width="140"><br><sub>Ana Sayfa</sub></td>
<td align="center"><img src="docs/img/mobil-gundem.jpg" width="140"><br><sub>Gündem</sub></td>
<td align="center"><img src="docs/img/mobil-saha.jpg" width="140"><br><sub>Saha</sub></td>
<td align="center"><img src="docs/img/mobil-dalga.jpg" width="140"><br><sub>Dalga</sub></td>
<td align="center"><img src="docs/img/mobil-kasa.jpg" width="140"><br><sub>Kasa</sub></td>
<td align="center"><img src="docs/img/mobil-araclar.jpg" width="140"><br><sub>Araçlar</sub></td>
</tr>
</table>

<img src="docs/img/pc-anasayfa.jpg" width="80%">

---

## ✨ Özellikler

### 📰 Haber
- 7 kategoride RSS taraması (Gündem, Ekonomi, Teknoloji, Bilim, Dünya, Yaşam, Oyun) + Burçlar; **Oyun**: Steam/Epic/GOG ücretsiz oyun kampanyaları (GamerPower) + oyun haberleri, puana göre karışık sıralı; (Merlin'in Kazanı + IGN/GameSpot/Eurogamer; İngilizce haberler AI ile Türkçe başlık + özete çevrilir)
- Her habere: **özet**, **önem puanı (1-10)**, **duygu tonu**, **"Neden önemli?"**, **sansasyonel dil skoru (0-10)**
- Başlık kümelemesi: aynı olayı veren kaynaklar tek kartta (`+N kaynak`) + opsiyonel **AI olay kümeleme** (`EVENT_CLUSTER=1`)
- **🧵 Olay örgüsü**: haberi ilk kim verdi, diğerleri kaç dakika sonra geçti
- **🔔 Telefon bildirimi** (deneme, yalnız yönetici cihazında): önemli haber (günde en çok 3, 09-22) ve 4.0+ deprem (gece 5.0+); Telegram gerekmez, içerik uçtan uca şifreli. iPhone'da ana ekrana eklenmiş RADAR gerekir
- **Kaçırdıkların** (son girişten beri gelen önemli haberler) ve **Haftanın özeti** (arşivden 10 olay; paylaşılabilir sayfa `s/hafta.html`)
- **Paylaşım sayfaları**: her haberin özet + kaynak + benzer haberler sayfası (`s/<nid>.html`, 12 gün), düz liste `s/`, arama motorları için `s/sitemap.xml`
- Günün Analizi (4 sekme) + **sesli okuma** + AI şeffaflık etiketi (model/sıcaklık/prompt/zaman)
- **📖 Okuma modu**: haberin tam metnini proxy üzerinden çekip reklamsız/temiz okuma + **🤖 AI ile sadeleştir** (7 gün önbellek)
- **🗺️ Site Haritası**: Araçlar & Ayarlar sayfasında tüm özelliklerin kısa anlatımı
- Sonsuz kaydırma, **Ctrl+K arama paleti** (eşleşen metin vurgulu), ton & sansasyonel filtreleri, son 12 saat filtresi
- İlgi alanı kişiselleştirme, kaydet / beğen / okundu / **🕑 sonra oku** (okuyunca listeden kendi çıkar)
- **🗄️ Günlük arşiv: son 180 gün** (otomatik budanır) + **📊 Duygu Trendi** (son 7 günün ton dağılımı)
- **🎙️ Podcast**: günün en önemli 10 haberini tarayıcı TTS sesiyle dinle (hız/ses seçilebilir)
- **📅 Yaklaşan Etkinlikler**: başlıkta etkinlik anahtar kelimesi (konser, fuar, maç…) geçen haftalık haberler
- **📈 Kullanım İstatistikleri** (Araçlar → Verilerim): haber açma/kaydetme/podcast sayaçları (yalnızca bu cihazda)
- Bayat veri/bot hataları sitede görünmez; yalnız sahibine (`TELEGRAM_CHAT`) Telegram'a gider: tur sonu tek hata mesajı (feed alan adıyla; geçici zaman aşımı bir kez yeniden denenir) ve haber 4 saatten eskiyse worker botu başlatıp sağlık mesajı tetikler
- Filtreli bağlantı kopyalama, kaydedilenleri JSON dışa aktarma (Araçlar → Verilerim)
- Klavye kısayolları: `j/k` gez, `o/Enter` aç, `s` kaydet, `l` beğen, `t` sonra oku, `/` ara

### 📈 Piyasa Terminali
- **Kripto (canlı):** Binance WebSocket ile tik tik BTC/ETH + REST ile **~1.400 çift**; arama, TRY/USDT filtresi, hacim/değişim/fiyat sıralama, favoriler, canlı detay modalı, **1s/7g/30g değişim sütunları**
- **Hisseler:** TradingView scanner'dan **BIST hacme göre ilk 200 + ABD piyasa değerine göre ilk 100** (Cloudflare worker üzerinden; logolu), endeksler (BIST 100, S&P 500, Dow, Nasdaq 100); pazar/yön/sıralama filtreleri, favoriler, **CSV dışa aktarma (Excel uyumlu)**
- **💼 Portföyüm** (Kripto/Hisseler sekmesi): coin/hisse + adet + alış fiyatı; güncel değer ve kâr/zarar anlık
- **💰 Varlıklarım** (Döviz & Altın sekmesi): gram/çeyrek/yarım/Cumhuriyet altın, gümüş, dolar, euro, Bitcoin → bugün bozdurursan kaç ₺ (bu cihazda saklanır)
- **Döviz & Altın:** USD/EUR/GBP/CHF/JPY + 9 altın-gümüş çeşidi: **alış / satış / makas %** (truncgil, worker üzerinden); ons altın/gümüş spot (gold-api) + **kuyumcu primi tahmini** (ayarlanabilir işçilik yüzdesi)
- **Isı haritaları:** kripto treemap'i (hacim bazlı) + hisse ısı ızgarası, tıklayınca detay
- Küresel kapitalizasyon, BTC hakimiyeti, **Korku & Açgözlülük göstergesi**
- Piyasa saatleri: BIST/ABD/döviz/kripto açık-kapalı + kapanışa geri sayım
- Veri kaynağı etiketleri: `CANLI · tik`, `worker · 30 sn`, `~15 dk`, `bot · 3 saat` — ne izlediğini her zaman bilirsin
- Tarayıcı içi fiyat alarmı (eşik ayarlı) + ntfy push bildirimleri

### ⚽ Saha (canlı skorlar)
- Futbol (24 lig), basketbol (NBA, EuroLeague, BSL…), voleybol; ESPN + TheSportsDB, `radar-scores` worker üzerinden ~45 sn'de bir
- Maç detayı: olaylar, istatistik, **kadro sahası** (ev mavi / deplasman turuncu), form, H2H; uzatma dakikası (`90'+3'`) görünür
- Gol/durum geçişinde maç listeden düşmez (2 tur tolerans); ☆ ile takım favorile, "Takımlarım" filtresi

### 🌤️ Yaşam Widget'ları
Araçlar & Ayarlar → Günlük Araçlar: hava (7 gün + saatlik), hava kalitesi (açıklamalı AQI/PM2.5), gün ışığı, namaz vakitleri (Diyanet), son depremler (AFAD), çoklu döviz çevirici, sesli çeviri.
**📍 Şehir seçici:** varsayılan Çorlu; Araçlar → Görünüm'den şehir yazınca hava + AQI + namaz vakitleri birlikte taşınır (bot `/weather` Çorlu sabit kalır).

### 📻 Radyo & Araçlar
- 7 istasyon (ölüler **Dalga Kanal Testi** workflow'uyla ayıklanır), **kalıcı çalar çubuğu**, favoriler, uyku zamanlayıcı, HLS proxy, **son çalınan 5 kanal** şeridi, kanal sağlığı paneli
- Çeviri aracı (MyMemory → Lingva yedeği)
- Tema: koyu / açık / **sepia** / sistem · **renk: Turkuaz / Mercan / Bej** (her birinin açığı ve koyusu; paylaşım sayfalarında da geçerli) · yoğunluk (rahat-sıkı) · yazı boyutu · görsel/hareket azaltma
- PWA: ana ekrana kurulum + **offline** (service worker: ağ öncelikli, çevrimdışı fallback, yeni sürüm bandı)

> **CSP:** `index.html` meta Content-Security-Policy taşır (betik yalnız kendi kaynağımız + hls.js için jsdelivr; satır içi betik/işleyici yok; `object-src 'none'`). Yeni bir dış API alan adı eklerken `connect-src` zaten `https:` kapsar; yeni **betik** kaynağı gerekirse politikayı ve `tests/browser/t10_csp.mjs`'i birlikte güncelle. Görsel hata davranışı satır içi `onerror` yerine `data-ef="rm|hide"` + `app.js`'teki delege dinleyiciyle yapılır.
> **Kota koruması:** `radar-notify` yeni kullanıcı kaydını `MAX_CHATS` (varsayılan 40) ile sınırlar, chat başına dakikada 20 mesaj işler, çevrimiçi sayısını 15 dk'da bir okur ve `KV.list` hatasında olay kaybetmeden turu atlar. `radar-scores` `/scores` tarihini doğrular (−400/+60 gün) ve yeni gün yapısını IP başına dakikada 12 ile sınırlar.

> **Worker güvenliği:** `/tg` webhook'u `TG_WEBHOOK_SECRET` tanımlı değilse kapalıdır (503) ve gizli belirteç eşleşmeyen istekleri reddeder. `/clean` (Groq) yalnız site kaynağından (Origin), IP başına dakikada 6 ve isolate başına günde 400 AI çağrısıyla sınırlıdır. `/presence` aynı IP'den saatte en çok 30 farklı kimlik kabul eder. Telegram'a gönderilemeyen fiyat alarmları işaretlenmez, sonraki taramada tekrar denenir.

> **Kişiselleştirme:** Araçlar → "Görünümümü düzenle" (ya da Ana Sayfa altındaki düğme): sekmeleri, Ana Sayfa bölümlerini/kartlarını/piyasa satırlarını/kısayollarını, Tarama kategori sırasını, Nabız ve Araçlar kartlarını aç-kapat ve sırala; hazır profiller (Haber/Piyasa/Spor/Sade), susturulan kelimeler, dışa/içe aktarma kodu. Yalnız cihazda saklanır (`radar_layout`).

> **Yönetici paneli:** ayrı sayfa `admin.html` (alt sekmeler: Özet · Trafik · Ziyaretçiler · İçerik · Sistem; PC'de sol menü). Siteden logoya 5 kez dokunarak ya da adres sonuna `admin.html` yazarak açılır; anahtar (ya da eşleşme kodu) ilk açılışta sorulur ve yalnız o cihazda tutulur. Analiz `.md`/`.json` olarak dışa aktarılır.

> **Anonim kullanım ölçümü:** her cihaz rastgele bir kimlikle günlük sayaç (etkin dakika, oturum süreleri, açılan/okunan haber, sekme izi, kategori, açılan kaynak adı, kullanılan özellik, saat, kaç gündür geliyor, geldiği yer türü: Google/Telegram/doğrudan… ve ülke) gönderir; ad, e-posta, IP, şehir, haber başlığı, aranan kelime, adres toplanmaz. Araçlar → Verilerim'den ya da tarayıcının Do Not Track ayarıyla kapanır. Sayaçlar KV anahtar metadata'sında tutulur (`u:<gün>:<kimlik>`, 35 gün), ek yazma yok. Gün sonu (TR 23:50–23:59) sahibine Telegram raporu gider: Worker değişkeni `OWNER_CHAT` (bota `/chatid` yaz, çıkan sayıyı Cloudflare → radar-notify → Settings → Variables'a ekle). `/rapor` (yalnız sahip) raporu hemen gönderir. **Yönetici paneli:** logoya 4 sn içinde 5 kez dokun (mobilde üstteki RADAR, PC'de soldaki; PWA'da da çalışır) ya da adrese `#admin` ekle; anahtar bu cihazdaysa Araçlar'da "Yönetici paneli" düğmesi de çıkar; anahtarı (Worker gizli değişkeni `ADMIN_KEY`, en az 12 karakter, secret olarak eklenir) bir kez sorar ve yalnız o cihazda saklar. Bugünün ziyaretçileri, saat/sekme dağılımı, son günler; ziyaretçiyi "Ben" (raporda Sen satırı) ya da "Yok say" (test/bot) diye işaretlersin, işaretler KV `adm:marks`'ta durur ve rapora uyar. İstemci kendini "ben" ilan edemez. Yanlış anahtar: IP başına saatte 10 deneme. Günlük özetler `agg:<gün>` (60 gün) trend için. **Cihaz eşleştirme:** ana anahtarı her cihaza yazmak yerine, girişli cihazda panelde *Başka cihaza ekle* → 2 dk geçerli, tek kullanımlık `XXXX-XXXX` kodu çıkar; yeni cihazda logoya 5 dokunup kodu yazınca o cihaza ayrı bir belirteç verilir (KV'de yalnız sha256 özeti, 180 gün). Ana anahtar cihaza geçmez; panelde *Cihazlar* kartından tek tek ya da hepsini iptal edebilirsin. **`ADMIN_KEY` değişirse tüm eşleşmiş cihazlar kendiliğinden çıkar** (belirteç, üretildiği anahtarın izini taşır); yeni anahtarla bir kez girip cihazları yeniden eşleştirirsin. Yanlış kod/anahtar: IP başına saatte 10 deneme.

> **Tasarım önizlemeleri:** onaylanan görünümler herkese açık (`js/util.js` → `LIVE`: Ana Sayfa, yeni Tarama kartları, haber penceresi, haber akışı, tema, sekme düzenleri). Henüz onaylanmamış bir görünüm denemek için: `PV` listesine satır ekle (yalnız yönetici cihazında, ⚙️ paneli → *Önizlemeler* kartından açılıp kapanır; `localStorage` `radar_pv_*`) ve `style.css`'e `body.pv…` kuralları yaz; onaylanınca anahtarı `LIVE`'a taşı. Ana Sayfa mobilde 4 sekmeli alt çubuk (Ana Sayfa · Gündem · Canlı = Saha+Dalga · Araçlar), PC'de iki sütun ve kenar çubuğunda ilk sırada; Nabız/Kasa Ana Sayfa'daki kartlardan (Piyasalar, zil) açılır.

**Yönetici modu:** giriş yapınca cihazda kalıcı olur (siteyi gezerken sol altta 🛠 çubuğu): her haber kartında *Gizle* (herkesten), *Sabitle* (en üste), *Kaynak* (kaynağı herkesten gizle) ve kart bilgisi (puan/kategori) açılır; çubuktan *Panel* ve *Admin modundan çık*. Müdahaleler worker'da `adm:ovr`'de durur, herkes `GET /ovr` ile okuyup uygular (2 dk önbellek); yazma yalnız `x-admin-key` ile. Yönetici kodu (`js/admin.js`) yalnız anahtarı olan cihazda yüklenir, ama repo açık olduğundan kod gizli değildir: güvenlik anahtara bağlıdır, kodun gizliliğine değil. Panelde ayrıca sağlık kartı (haber botu yaşı, AI çağrı sayaçları, işaretli kaynak, bekçi, kayıtlı Telegram sohbeti) ve **duyuru bandı** var: yazdığın metin (≤200 karakter, 6 saat–3 gün) sitenin üstünde herkese çıkar (`GET /ann`, 2 dk önbellek), kullanıcı kapatınca aynı duyuru tekrar çıkmaz.

### 📬 Bot, bildirimler & bülten
- **Kategori bildirimleri:** her turda kategoriler için Telegram + ntfy mesajı; **📈 Piyasa Alarmı** %2 harekette (ntfy + Telegram)
- **ntfy güvenliği:** `NTFY_TOKEN` ile Bearer auth; token reddedilirse tokensiz dener (bildirim kopmaz)
- **📲 Kişisel Telegram bildirimleri (`radar-notify`):** Kasa → Takip Listesi'nden "Telegram'a bağla" ile eşleş; favori takımın başladı/gol/bitti, favori kaynak/kelimenin haberi 5 dk'da bir taranır. Mesaj tam cümleyle biter, buton doğru haberi/maçı açar. Komutlar: `/favoriler /ozet /sessiz /durdur /devam /kopar /sil /yardim`
- **🎯 Fiyat alarmı (Telegram):** `/alarm gram 6000`, `/alarm dolar 52` → fiyat eşiği geçince **bir kez** mesaj (5 dk'da bir kontrol, truncgil verisi; sessiz saatte bekler). `/alarmlar` listeler, `/alarmsil 2` / `/alarmsil hepsi` siler. Varlıklar: gram, ceyrek, yarim, tam, cumhuriyet, ata, bilezik, has, gumus, ons, dolar, euro, sterlin, bist
- **☀️ Sabah brifingi (`morning_briefing.py`, 08:00 TR):** 5 manşet + piyasa + dün/bugün maçlar (★ `FAV_TEAMS` önce) + Çorlu hava; Telegram + Buttondown. 36 saatten eski veri girmez, AI kullanmaz
- **📧 Email bülteni (Buttondown):** siteden herkese açık embed form (kullanıcı: `radarhaber`); günde 1 e-posta = sabah brifingi
- **Telegram retry:** gönderim hatasında 2 deneme + 3 sn bekleme

---

## 🏗️ Mimari

```
┌─ GitHub Actions (3 saatte bir) ───────────────────────────┐
│ fetch_and_summarize.py → radar/ paketi                     │
│   RSS → kümeleme → Groq (yedek Gemini/CF) → özet/puan/ton │
│   → news.json + feed*.xml + archive/YYYY-MM-DD.json       │
│   → ntfy + Telegram bildirimleri                          │
├─ GitHub Actions (her gün 05:00 UTC = 08:00 TR) ───────────┤
│ morning_briefing.py → Telegram + Buttondown brifingi      │
└──────────────────────────┬────────────────────────────────┘
                           ▼ commit
              GitHub Pages (statik barındırma)
                           ▲
┌─ Tarayıcı ───────────────┴────────────────────────────────┐
│ index.html + style.css + app.js + js/*.js (ES modülleri)  │
│   ├─ Binance WebSocket  → kripto tikleri (doğrudan)       │
│   ├─ radar-market worker→ hisse/endeks/döviz/metal (30 sn)│
│   ├─ Open-Meteo/Aladhan → yaşam widget'ları (şehir-aware) │
│   └─ news.json + archive → haber, arşiv, sparkline geçmişi│
└───────────────────────────────────────────────────────────┘
Cloudflare Workers (kodları workers/ klasöründe):
                                   radar-market  → döviz/altın/hisse/endeks
                                   radar-scores  → skorlar, maç detayı, /clean (AI sadeleştir)
                                   radar-notify  → kişisel TG bildirimleri, presence (KV + cron 5 dk)
                                   radar-hls-proxy → radyo/okuma modu CORS proxy
```

**Yedeklilik zinciri:** Groq 429 verirse `retry-after` kadar bekler → günlük kota biterse o turda kapanır → Gemini → Cloudflare → hiçbiri olmazsa **extractive fallback** (metnin ilk cümleleri tarafsız özet olarak) → o da olmazsa haber önbelleğe yazılmaz, sonraki turda yeniden denenir. 
Piyasa tarafında: TradingView ölürse Yahoo, Yahoo ölürse er-api, worker ölürse bot verisi; etiket her zaman gerçek kaynağı yazar. 
RSS çekiminde 0.5 sn rate-limit (ban koruması).

---

## 📡 Veri kaynakları ve gecikmeler

| Veri | Kaynak | Gecikme | Anahtar |
|---|---|---|---|
| Haber özetleri | Groq `gpt-oss-120b` (yedek Gemini/CF) | 3 saatte bir | ✅ Secrets |
| Kripto fiyatları | Binance WS + REST | **~1 sn** | gerekmez |
| BIST/ABD hisseleri | TradingView scanner (worker) | ~15 dk | gerekmez |
| Endeksler | TradingView / Yahoo (worker) | ~15 dk | gerekmez |
| Döviz | Yahoo → er-api (worker) | ~1 dk / günlük | gerekmez |
| Altın (alış/satış) | truncgil (worker) · ons: gold-api | ~30 sn | gerekmez |
| Skorlar | ESPN / TheSportsDB (worker) | ~45 sn | gerekmez |
| Hava / AQI / gün ışığı | Open-Meteo | ~10 dk | gerekmez |
| Namaz vakitleri | Aladhan (Diyanet metodu) | günlük | gerekmez |
| Küresel kripto metrikleri | CoinGecko Global | ~1 dk | gerekmez |
| Korku & Açgözlülük | alternative.me | günlük | gerekmez |
| Email bülteni | Buttondown API | anlık | ✅ Secrets |

---

## 🚀 Kurulum

1. Repoyu fork'la → **Settings → Pages → Branch: `main` / root**
2. **Settings → Secrets and variables → Actions → Secrets:**
   - `GROQ_API_KEY` (zorunlu) — [console.groq.com](https://console.groq.com)
   - `GEMINI_API_KEY` (yedek, önerilir)
   - `TELEGRAM_TOKEN` + `TELEGRAM_CHAT` (bot bildirimleri ve komut botu)
   - `NTFY_TOKEN` (push bildirimleri, opsiyonel) · `NTFY_TOPIC` (yalnızca bot hata bildirimi için özel kanal)
   - `BUTTONDOWN_TOKEN` (sabah brifingi e-postası; site aboneliği tokensiz çalışır)
   - `CF_API_TOKEN` + `CF_ACCOUNT_ID` (Cloudflare Workers AI yedeği, opsiyonel) · `CLOUDFLARE_API_TOKEN` (worker deploy; hesap kimliği yine `CF_ACCOUNT_ID`'den okunur)
3. **Variables** (isteğe bağlı, hepsinin kodda varsayılanı var):
   `AI_TEMPERATURE` · `AI_PROMPT_VER` · `SITE_URL` · `AI_PACE_SECONDS` (10) · `AI_TEXT_LIMIT` (700) · `EVENT_CLUSTER` (0 = kapalı) · `FAV_TEAMS` (brifingde ★ takımlar, virgülle) · `BOT_DAILY_EMAIL` (1 = haber botunun eski günlük e-postasını da aç)
4. Cloudflare'da `workers/` klasöründeki 4 worker'ı kur (`main`'e `workers/` değişikliği girince `deploy-workers.yml` otomatik deploy eder; ilk kurulumda Actions secret'ları `CLOUDFLARE_API_TOKEN` + `CF_ACCOUNT_ID` gerekir):
   - `radar-market`: ek ayar yok · `radar-hls-proxy`: ek ayar yok (yalnız `ALLOW` listesindeki radyo/haber alan adlarını proxy'ler; yeni kaynak eklenince listeye ekle)
   - `radar-scores`: secret `GROQ_API_KEY` (AI sadeleştir için)
   - `radar-notify`: KV binding `RADAR_KV`, cron `*/5 * * * *`; Worker secret'ları: `TG_TOKEN` (bot token'ı), `GH_TOKEN` (watchdog: Actions workflow dispatch yetkili GitHub token), `TG_WEBHOOK_SECRET` (harf/rakam/_/-, 1-256 karakter), isteğe bağlı `SCAN_KEY` (yalnız elle `/scan` için)
   - Telegram webhook'u secret'la kur (token'ı kendi terminalinde yaz):
     ```bash
     curl -s "https://api.telegram.org/bot<TG_TOKEN>/setWebhook" -d "url=https://radar-notify.<hesap>.workers.dev/tg" -d "secret_token=<TG_WEBHOOK_SECRET>"
     ```
   - Adresleri `js/util.js` başındaki `MKT_URL`, `SCORES_URL`, `NOTIFY_URL`, `PROXY` satırlarına yaz
5. **Actions → RADAR Haber Botu → Run workflow** → 2-3 dk sonra site dolu.

> **AI kotası:** her turda yalnız önbellekte olmayan *yeni* haberler özetlenir (kategori başı en fazla 6, tur başı en fazla 40; İngilizce haberler bu kategori sınırına takılmaz çünkü çevrilmeleri gerekir). Sınırı aşanlar AI'sız (metnin ilk cümleleri) özetlenir. Ücretsiz Groq kotasına rahat sığar; dolarsa Gemini/Cloudflare yedeği devreye girer.

---

## 🗂️ Dosya haritası

| Dosya | Görev |
|---|---|
| `index.html` / `style.css` / `app.js` | Arayüz: HTML iskeleti, stiller, giriş modülü (dosya adlarında `?v=` sürümü; `python3 tools/bump.py` hepsini ve `sw.js` sürümünü birlikte artırır) |
| `js/*.js` | Arayüz ES modülleri: `util` (yardımcılar, ağ, Worker adresleri) → `state` (S/MT/SC… durum, `G` yeniden atanan değişkenler, `H` üst katman kancaları) → `feed` (haber, kategori, arama, modal) → `market` (Nabız) → `scores` (Saha + canlı şerit) → `radio` (Dalga) → `tools` (Araçlar widget'ları, masonry) → `settings` (görünüm, menü); alttaki üsttekini import etmez, üst katman fonksiyonu alttan `H.fn()` ile çağrılır. Modül adresleri `?v=N` taşır (`bump.py` hepsini günceller). |
| `tests/browser/` | Tarayıcı regresyon testleri (Playwright, mobil + PC): `node tests/browser/run.mjs` |
| `fetch_and_summarize.py` + `radar/` | Haber botu. Giriş dosyası ince; kod `radar/` paketinde (config → utils → notify → ai → clustering → fetchers → output → pipeline). Hata mesajındaki dosya adı sorunun yeri |
| `tests/` | pytest: saf fonksiyonlar + referans çıktı (`REF_UPDATE=1` ile bilinçli güncellenir) |
| `tools/check.sh` | Sözdizimi, sürüm tutarlılığı, `news.json` şeması, testler; `ship.yml` bunu çalıştırıp `claude/*` dalını `main`'e birleştirir |
| `morning_briefing.py` | Sabah brifingi (AI'sız; Telegram + Buttondown) |
| `workers/` | 4 Cloudflare worker'ın kaynak kodu (otomatik deploy) |
| `tools/screenshots.js` | README ekran görüntülerini canlı siteden yeniler: `node tools/screenshots.js` |
| `tools/radio_probe.py` | Radyo kanallarını HTTP/DNS düzeyinde test eder |
| `logo.png`, `icon-*.png` | Logo ve PWA ikonları |
| `sw.js` / `manifest.json` | Offline önbellek ve kurulum manifesti |
| `news.json` | Canlı akış verisi (bot yazar) |
| `archive/` | Günlük snapshot'lar, **son 180 gün** (otomatik budanır) |
| `feed.xml`, `feed-*.xml` | RSS çıktıları (7 adet) |
| `.github/workflows/update-news.yml` | Haber botu: 3 saatte bir + commit zinciri |
| `.github/workflows/morning-briefing.yml` | Sabah brifingi: 08:00 TR (elle çalıştırmada `dry_run`) |
| `.github/workflows/radio-probe.yml` | Dalga Kanal Testi (elle) |

---

## 🩺 Bakım / sağlık kontrolü

- **Actions:** son koşu yeşil mi; log sonunda `news.json başarıyla yazıldı.` + `AI özeti → Groq: N · Gemini: 0 · boş cevap: 0` gör. `boş cevap > 0` ise kota/sağlık sorunu.
- **Bot:** `/stats` → toplam haber, son güncelleme, model, AI çağrı sayaçları; `/categories` → kategori dağılımı.
- **Site:** Piyasa üstündeki çipler → `hisseler: worker 30 sn` (yeşil) ve `kripto: CANLI · tik`. Griyse worker'ı kontrol et.
- **Bayat veri:** sitede uyarı çıkmaz; Telegram'a (yalnız sahibe) `🩺 RADAR sağlık kontrolü` / `⚠️ RADAR bot` mesajı gelir, ona göre Actions'a bak.
- **RSS aboneliği:** `.../radar/feed.xml` + kategori başına `feed-<id>.xml`.

---

## 🧭 Sırada (yol haritası)

- [x] **Service worker güncelleme banner'ı:** yeni sürüm düşünce "🔄 Yeni içerik var — Yenile" bildirimi
- [x] **Akıllı alarmlar:** mutlak eşik (`/alarm gram 6000`), tek bildirim
- [x] Burç yorumları, "Yaşam" kategorisi, Oyun haberleri, Araçlar/Kasa yeniden düzeni
- [ ] Kullanım ölçümü: yeni özellik eklemeden önce 1-2 hafta kullanım istatistiğine bak
- [ ] ntfy tarafında tek özet konu seçeneği (şu an kategori kategori)

---

## ⚖️ Dürüstlük & sınırlar

- Özetler ve puanlar **AI ürünüdür**, hata içerebilir; her haberin kaynak bağlantısı her zaman görünür.
- Sansasyon skoru bir **dil** değerlendirmesidir; doğruluk/güvenilirlik ölçmez.
- BIST verisi ücretsiz kaynaklarda **~15 dk gecikmelidir**; ABD kapanış sonrası son değer kalır. Bu bir yatırım tavsiyesi aracı değildir.
- Altın fiyatları truncgil'den gelir; has/gram altın **uluslararası spot bazlıdır, Kapalıçarşı primi dahil değildir** (zaman zaman %5'i aşar). Kuyumcu primi tahminidir, gerçek kuyumcu fiyatı değildir.
- Kripto `USDT` çiftleri ile aracı uygulamaların `USD` fiyatları makas/USDT farkı nedeniyle ±%0,5 sapabilir.
- Piyasa saatleri resmî tatilleri içermez.
- Podcast/okuma sesi tarayıcının TTS motoruna bağlıdır; ses kalitesi cihaza göre değişir.
- Etkinlik listesi başlık anahtar kelimesiyle **tahmin** eder; kaçırma/yanılma olabilir.
- RSS kaynaklarının telif hakları ilgili yayıncılara aittir; RADAR yalnızca özet + bağlantı sunar. Radyo yayınları yayıncıların kamuya açık akışlarıdır.

---

*Tek kişilik bir "haber + piyasa terminali" hobisi olarak başladı; hâlâ derleme adımı yok, hâlâ 0 ₺ sunucu. 📡*

# Görev: güvenlik + bakım paketi (kalan işler)

Bu dosya yeni bir oturumun görev tanımıdır. Önce `CLAUDE.md`'yi oku. Soru sorma: karar gereken yerde aşağıdaki varsayılanı uygula. Bitince tek kısa rapor yaz (ne yapıldı, ne doğrulandı, neyin doğrulanmadığı).

## Çalışma tarzı (token tasarrufu)
- Yanıt kısa (Türkçe): ilk satırda yapılan/yapılacak iş; araç çağrıları arasında metin yazma; faz değişince tek satır. Büyük dosyaları sohbete yazdırma: betikle düzenle, yalnız hata ve sonuç satırlarını oku (`| tail -n 15`).
- Kod: istenenin en küçük değişikliği. Her madde ayrı commit. Doğrulanmayanı "yapıldı" yazma.
- Betikleri `Write` aracıyla dosyaya yaz, sonra çalıştır (uzun heredoc'lar güvenlik denetimine takılabiliyor). Minified/tek satırlık JS içinde `//` yorumu koyma (satırın devamını yutar); yorumu ayrı satıra yaz.
- Beklemek için `for` döngüsü + `timeout 15 sleep 15` kullan (çıplak `sleep N` engelli). GitHub için yalnız `gh api` (GraphQL kapalı).

## Akış
- Arayüz (`index.html/app.js/style.css`) değişirse `python3 tools/bump.py`, sonra `bash tools/check.sh`.
- `claude/*` dalına push → `ship.yml` kontrolleri çalıştırıp main'e birleştirir; `workers/` değiştiyse `deploy-workers.yml` otomatik tetiklenir (ağ hatasıyla düşebilir: `gh api -X POST repos/p9ggcdpkmw-maker/radar/actions/workflows/deploy-workers.yml/dispatches -f ref=main` ile yeniden başlat).
- Yerelde pytest için: `pip install pytest`, `PYTHONPATH` ile sahte `sgmllib3k`/`trafilatura` gerekebilir (`tests/conftest.py` trafilatura'yı sahteler); `GROQ_API_KEY=x` ver. Worker testi: `node tests/worker_security.mjs` (örnek: sahte KV + `Request`, ağ yok).
- Tarayıcı testi: `python3 -m http.server 8765` + Playwright (`require('playwright')` hazır), `serviceWorkers:'block'`, harici API'leri `route` ile sahtele.

## Zaten yapıldı (dokunma)
- **radar-notify güvenliği (1. madde, commit'li, main'de):** `/fav` yalnız eşleşme koduyla; `/scan` `SCAN_KEY` secret'ı yoksa kapalı; `/tg` `TG_WEBHOOK_SECRET` tanımlıysa `X-Telegram-Bot-Api-Secret-Token` zorunlu (tanımsızsa eski davranış = geçiş); `/pair` ve `/presence` girdi doğrulama/boyut sınırı; favori listesi temizliği. Test: `tests/worker_security.mjs` (check.sh'te).
- SW artık `skipWaiting` yapmıyor (bant "Yenile" ile devralır). Canlı şerit `/live` ucu. Bot uyarıları yalnız Telegram (`TELEGRAM_CHAT`).

## Kullanıcının yapacağı (TAMAMLANDI — 4 Aralık 2026: `TG_WEBHOOK_SECRET` kuruldu, webhook secret'la yeniden kuruldu, `/tg` sahte istekte 403; `GH_TOKEN` tanımlı ve GitHub kabul ediyor: `/wd` ok). Aşağısı tarihçe olarak kalıyor.
Cloudflare → Workers → `radar-notify` → Settings → Variables → **Secret** `TG_WEBHOOK_SECRET` (harf/rakam/_/-, 1-256 karakter) ekle; ardından webhook'u secret'la yeniden kur (token'ı sohbete yazmadan, kendi terminalinde):
```bash
curl -s "https://api.telegram.org/bot<TG_TOKEN>/setWebhook" -d "url=https://radar-notify.69sygknn4y.workers.dev/tg" -d "secret_token=<TG_WEBHOOK_SECRET>"
```
Sonra Telegram'da `/yardim` yazıp cevap geldiğini doğrulasın. (`SCAN_KEY` isteğe bağlı: yalnız elle `/scan` çağrılacaksa.)

## Yapılacaklar (bu sırayla)

### 2. HLS proxy izin listesi (`workers/radar-hls-proxy.js`)
Sorun: `?url=` doğrudan `fetch`'e gidiyor, `Access-Control-Allow-Origin: *` → herkes Worker'ı genel proxy olarak kullanabilir (kota tüketimi).
Yap: hedef host izin listesinde değilse 403. Liste şunlardan çıkarılır: radyo istasyonu URL'leri (`app.js` `buildStations`/istasyon verisi), okuma modunun açtığı haber kaynakları (`radar/config.py` `CATEGORIES` feed alan adları + haber linklerinin alan adları; `www.` farkını yoksay, alt alan adı kuralı ekle). Yalnız GET/HEAD/OPTIONS; yönlendirme sonrası hedef de kontrol edilir (`redirect:"manual"` ile elle takip, en çok 3); `http/https` dışı şema reddedilir; yanıt boyutuna makul üst sınır (örn. m3u8 metni 2 MB; ses akışı akıtılır, sınırsız kalabilir ama süre/izin kontrolü şart).
Dikkat: okuma modu ve radyo bozulmamalı. Doğrulama: izinli radyo + izinli haber URL'si 200; izinsiz host (örn. `example.com`) 403; `file:`/`ftp:` reddedilir. Mevcut radyo kanallarını `tools/radio_probe.py` / `radio-probe.yml` ile canlı doğrula. Alan adı listesini `tests/` içinde bir worker testiyle (sahte `fetch`) kilitle ve check.sh'e bağla.

### 3. `esc()` açıkları (`app.js`, `workers/radar-scores.js`)
- `scMicroRaw(m)` çıktısı (2 yerde, `<span class="scmicro">`) HTML'e kaçışsız giriyor: golcü adlarını `esc()`'le (veya worker'da temizle).
- `stIc(r)`: `r.logo` doğrudan `src`'e: yalnız `/^[a-z0-9._-]+$/i` ise kullan, değilse `coinIc` yoluna düş.
- `toast(m,k)` `innerHTML` kullanıyor; e-posta aboneliğinde `toast('✅ Abone olundu: '+email)` kendi girdini basıyor: `esc(email)` kullan. Diğer `toast(` çağrılarında dış kaynaklı metin var mı tara (`grep -n "toast(" app.js`), varsa `esc()`.
- Genel tarama: dış veriyi (ESPN/TradingView/RSS/CoinGecko) `innerHTML`'e `esc()`'siz basan başka yer var mı bak, bulduklarını düzelt. Playwright ile `<img src=x onerror=...>` içeren sahte veri verip alert/JS çalışmadığını doğrula.

### 4. Bot (Python)
- `radar/notify.py` `tg_send`: `requests.post` sonucunu denetle (`r.ok` ve Telegram JSON `ok`); 429'da `retry_after` kadar bekle (üst sınır 20 sn), diğer 4xx'te yeniden deneme yok ama `note_error("notify.tg_send", "HTTP <kod>", log=False)`. Token mesajda geçmesin. Test ekle (`tests/test_errors.py`: sahte `requests.post` 400/429).
- `radar/pipeline.py`: `need_summary = ai_q` ataması sonrası bildirim ve `fresh_count` döngüleri yalnız AI'ya giden haberleri görüyor; AI kotası dışında extractive özetlenen yeni haberler (`rest`) bildirimden ve briefing tazeleme sayımından düşüyor. Çöz: atamadan önce `new_items = list(need_summary)` tut, 175. satır civarındaki `fresh_count` ve 227. satır civarındaki bildirim döngülerinde `new_items` kullan. `tests/ref_output.json` değişirse nedenini incele; bilinçli ise `REF_UPDATE=1 python3 -m pytest tests/test_ref.py`.

### 5. Dokümantasyon + ölü kod
- `README.md` kurulum: Actions secret adı `CF_ACCOUNT_ID` (workflow bunu okuyor; README `CLOUDFLARE_ACCOUNT_ID` diyor → düzelt), Worker secret'ları: `TG_TOKEN`, `GH_TOKEN` (watchdog için: Actions workflow dispatch yetkili), `TG_WEBHOOK_SECRET`, isteğe bağlı `SCAN_KEY`, radar-scores için `GROQ_API_KEY`; webhook kurulum komutu (yukarıdaki).
- Ölü kod: `app.js` içinde çağrılmayan `mCryptoOld`, `mStocksOld`, `mFxOld`, `mHeatOld` fonksiyonlarını sil (önce `grep` ile hiçbir çağrı/başvuru olmadığını doğrula; yalnız bunların ürettiği yetim yardımcılar varsa onları da say, silmeden raporla). `bump.py` + Nabız 4 sekmesini Playwright ile aç, hata yok.

### 6. Presence KV yazma azaltma (`workers/radar-notify.js`, `app.js`)
Sorun: her açık sekme 5 dk'da bir `KV.put` yapıyor (günde ≤288/sekme); ücretsiz KV yazma kotası (1000/gün) alarm/favori yazımlarıyla ortak. Yap: istemci yalnız sekme görünürken (`!document.hidden`) ve 10 dk'da bir beat atsın; worker TTL'i buna göre (≈1320 sn). Aynı kimlik için worker'da son yazma <8 dk ise `put` atlansın (isolate belleğinde `Map`). Okuma (`presN`) davranışı aynı kalsın. Test: sahte KV ile yazma sayısı.

### 7. Actions SHA sabitleme
`.github/workflows/*.yml` içindeki `actions/checkout@v5`, `actions/setup-python@v6`, `actions/setup-node@v5` satırlarını tam commit SHA'ya çevir, yanına `# v5` gibi yorum bırak (Dependabot bunu günceller). SHA'ları `gh api repos/actions/checkout/git/ref/tags/v5` vb. ile al; `git/tags` nesnesi ise `object.sha`'yı bir adım daha çöz. Doğrulama: `ship.yml` bir `claude/*` push'unda yeşil.

## Bu görevde YAPMA
React/TypeScript/bundler, `app.js`'i modüllere bölme (ayrı iş: önce tarayıcı regresyon testleri), EVENT_CLUSTER değişikliği, yeni özellik.

## Sonraki ayrı iş (bu görevden sonra, istenirse)
1) Playwright ile 5 kritik akışı repoya otomatik test olarak ekle (haber yükleme+modal, kategori/arama, piyasa verisiz açılış, Telegram eşleştirme akışı sahte worker ile, SW yeni sürüm bandı). 2) Sonra `app.js`'i `<script type="module">` ile bölmeyi dene (derleyici yok). Regresyon ağı olmadan bölme yapma.

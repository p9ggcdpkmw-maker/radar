# Görev: tarayıcı regresyon testleri + `app.js` bölme

Yeni oturumun tek görev tanımı. Önce `CLAUDE.md`'yi oku. Soru sorma; karar gereken yerde aşağıdaki varsayılanı uygula. Bitince 10 satırı geçmeyen tek rapor: yapılanlar, doğrulananlar, doğrulanmayanlar.

## Çalışma tarzı (token tasarrufu)
- Yanıt kısa (Türkçe): ilk satırda iş; araç çağrıları arasında metin yok; büyük dosyaları sohbete yazdırma, betikle düzenle, çıktıyı `| tail -n 15` ile kes.
- Her adım ayrı commit. Doğrulamadığını "yapıldı" yazma. Betikleri `Write` ile dosyaya yaz (uzun heredoc güvenlik denetimine takılabiliyor). Tek satırlık/minified JS içine `//` yorumu koyma (satırın devamını yutar).
- Bekleme: `for` döngüsü + `timeout 15 sleep 15`. GitHub: yalnız `gh api`. Push `claude/*` dalına, `ship.yml` main'e alır. Arayüz değişince `python3 tools/bump.py` sonra `bash tools/check.sh`.
- Tarayıcı testi: `python3 -m http.server 8765` + Playwright (`require('playwright')` hazır; yeniden kurma), `serviceWorkers:'block'`, harici API'leri `route` ile sahtele (radar-market/scores/notify/binance/coingecko/alternative.me → `route` ile kes veya sahte JSON ver).

## Önceki işler (dokunma)
Güvenlik paketi tamam (HLS proxy izin listesi, `/tg` secret, `/fav` kodla, XSS kaçışları, presence azaltma, SHA sabitleme). Mevcut test araçları: `tests/worker_security.mjs`, `tests/browser_xss.mjs` (Playwright, elle çalışıyor), `tools/check.sh`, 28 pytest. Eski deneme betikleri (`/tmp` altında) yoktur; sıfırdan yaz.

## Aşama A — Tarayıcı regresyon testleri (ÖNCE bu; bitmeden B'ye geçme)
Amaç: `app.js` bölünürken davranış bozulursa yakalayan ağ. Klasör: `tests/browser/`. Tek çalıştırıcı: `node tests/browser/run.mjs` (hepsini sırayla koşar, hata varsa çıkış 1, özet satırı yazar). Ortak yardımcı: `tests/browser/lib.mjs` (sunucu ayağa kaldırma/yakalama, mock route'lar, `newPage` + sayfa hatası toplayıcı, mobil (iPhone 13) ve PC (1440×900) profilleri). Her test hem mobil hem PC profilinde koşar.

Kapsanacak akışlar (her biri bir test dosyası/fonksiyonu):
1. **Haber:** `news.json` (repodaki gerçek dosya) yüklenir; `#newsGrid` ≥ 10 kart; bir karta tıkla → haber modalı açılır, kapanır; kaydet/sonra oku düğmesi `Kasa`'ya yansır.
2. **Kategori + arama:** her kategori düğmesi kart sayısını değiştirir (`oyun`, `burc` dahil: burç 12 burç kartı); Ctrl+K arama paleti sonuç bulur.
3. **Nabız verisiz:** `radar-market`/`binance`/`coingecko` abort → 4 sekme (`fx, stocks, crypto, heat`) açılır, sayfa hatası yok, boş durum metni görünür. Veri varken (sahte JSON): Döviz&Altın'da Varlıklarım/Piyasa uyarısı/Kuyumcu primi/Çevirici görünür, Hisseler'de gizli; Varlıklarım toplamı doğru hesaplanır.
4. **Telegram eşleştirme (sahte notify):** Kasa'da "Telegram'a bağla" → 6 haneli kod üretilir, sahte `/pair` çağrısı gövdesinde `code` ve `favs` vardır; favori ekleyince `/fav` yalnız `code` ile gider (ham `chat` yok).
5. **Service Worker yeni sürüm:** siteyi geçici bir dizine kopyala, SW etkin; `sw.js` içindeki `radar-vN` değiştirip `registration.update()` → bant (`#swBar`) görünür, sayfa kendiliğinden yenilenmez; "Yenile" → yenilenir, yeni SW devralır. (Bu test `serviceWorkers:'allow'` ister.)
6. **Saha + canlı şerit (sahte `/live` ve `/scores`):** üç sporda canlı maç → `#liveRow` hepsini gösterir ve `.mqt.run` kayar; Saha'da voleybol seçiliyken şerit değişmez; şeritten basketbol maçına tıklayınca Saha basketbola geçip detay modalı açılır; `/live` 404 → futbol yedeğine düşer.
7. **Araçlar:** masonry 3 sütun (PC) / tek sütun (mobil), taşma yok; PC'de sütun alt kenarları birbirine yakın; mobilde `.mfold` başlığı kartı kapatır/açar, durum yenilemede kalır; `details.fold` açılınca kart başka sütuna zıplamaz.
8. **XSS:** mevcut `tests/browser_xss.mjs` senaryolarını aynı çatıya taşı (veya `run.mjs` içinden çağır).
9. **Genel:** tüm alt sekmeler (`feed, market, radio, scores, saved, menu`) açılır, `pageerror` yok; konsol `error`ları yalnız bilinen engellenmiş istekler (abort edilen API'ler) olabilir.

Her testi **mutasyonla doğrula**: ilgili davranışı bilerek bozunca test düşmeli, geri alınca geçmeli (en az testlerin yarısı için; sonuçları raporda say).

CI: `ship.yml` "Kontroller" adımına tarayıcı testlerini ekle: `npx playwright install --with-deps chromium` (önbellekle), sonra `node tests/browser/run.mjs`. Toplam ship süresi 8 dk `timeout-minutes` sınırını zorlarsa sınırı 12 dk yap; testler 3 dk'yı geçerse yalnız mobil profili koş. `tools/check.sh` yerelde Playwright yoksa tarayıcı testlerini atlayıp uyarı versin (yoksa `check.sh` bozulmasın). Doğrulama: `claude/*` push'unda ship yeşil.

## Aşama B — `app.js`'i ES modüllerine böl (A yeşil ve CI'da koşuyorsa)
Kurallar: **derleyici/bundler yok**; `index.html` `<script type="module" src="app.js?v=N">`, modüller `js/*.js`. Davranış değişmez, yalnız taşıma (kopyala, yeniden yazma değil). Her modül ayrı commit; her commit sonunda `bash tools/check.sh` + `node tests/browser/run.mjs` yeşil olmadan sonrakine geçme. Biri düşerse **o commit'i geri al**, nedenini bul, tekrar dene; çözülmüyorsa dur, monoliti olduğu gibi bırak ve raporla.

Plan (mevcut 25 `/* ===== … */` bölüm işaretini rehber al):
1. Önce bağımlılık haritası çıkar (`grep`/betik): hangi fonksiyon hangi paylaşılan değişkeni (`S, MT, SC, LV, NEWS, META, …`) okuyor/yazıyor. Paylaşılan durum **tek** `js/state.js`'te nesne olarak dışa aktarılır (`export const S = …`); modüller `import {S} from './state.js'` ile **aynı nesneyi** değiştirir (yeniden atama yerine alan güncelleme; gerekiyorsa `S.x = …` biçimine çevir).
2. Katman sırası (alttaki üsttekini import etmez, döngü yok): `util.js` (`$, $$, esc, LS, jget/jpost, toast, nf…`) → `state.js` → `feed.js` (haber/kategori/arama/modal) → `market.js` (Nabız) → `scores.js` (Saha + canlı şerit) → `radio.js` (Dalga) → `tools.js` (Araçlar: widget'lar, masonry, mfold) → `settings.js` (Kasa/Telegram/favoriler/görünüm) → `app.js` (yalnız `init()` ve olay bağlama). Döngü gerekirse küçük bir olay yolu (`on/emit`) kullan, modüller arası doğrudan çağrı yerine.
3. `index.html` içindeki satır içi olay işleyicileri (`onclick=`) veya `window.` başvuruları varsa bunları `window`'a açıkça ata (önce `grep -n "onclick=\|window\._\|window\." index.html app.js`).
4. Önbellek sürümü: `tools/bump.py` yalnız `app.js?v=` ve `style.css?v=` yerine `js/*.js` içindeki göreli `import … from './x.js?v=N'` ifadelerini de güncellemeli (modül adresi her sürümde değişsin; yoksa eski modül önbellekte kalır). `check.sh` sürüm tutarlılığı kontrolünü buna göre genişlet (hepsi aynı N).
5. `sw.js` `SHELL` listesine tüm `js/*.js` dosyalarını ekle (çevrimdışı ilk açılış); `V` bump'ı zaten otomatik.
6. `tools/check.sh` içindeki `node -e "new Function(…app.js…)"` söz dizimi kontrolü modüller için `node --check js/*.js app.js` olsun (ESM: `.mjs` kopyası veya `--input-type=module` ile).
7. Bitiş ölçütü: `app.js` girişi ≲ 400 satır; modüllerin hiçbiri ~600 satırı geçmesin (bir modül büyükse mantıklı alt modüle böl); `CLAUDE.md` ve `README.md` dosya haritası güncel; canlıda tüm sekmeler açılıyor, `pageerror` yok; SW yeni sürümü bant ile veriyor.

Bu görevde YAPMA: React/TS/bundler, yeni özellik, EVENT_CLUSTER, tasarım değişikliği.

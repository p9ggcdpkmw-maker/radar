# RADAR — çalışma kuralları

Kullanıcı Türkçe yazar; cevaplar Türkçe, kısa, ilk satırda yapılacak iş. Gereksiz soru sorma: yalnız cevabı yapılacak işi değiştiren durumlarda sor.
Üslup: en az token. `caveman` (kısa, süssüz; dil Türkçe kalır) + `ponytail` (en küçük tam çözüm). Selam, özet tekrarı, kapanış cümlesi yok. Güvenlik uyarısı, geri alınamaz işlem, commit/doküman metni normal yazılır.

## Proje
- Statik site (GitHub Pages): `index.html` + `app.js` + `js/*.js` + `style.css` + `sw.js`. Bot: `fetch_and_summarize.py` (Actions, ~3 saatte bir). Workers: `workers/*.js` (Cloudflare).
- Arayüz kodu: `app.js` giriş (olay bağlama, gezinme, `init`) + `js/` ES modülleri, derleyici yok: `util` (yardımcılar, ağ, Worker adresleri) → `state` (S/MT/SC… durum, `G` yeniden atanan değişkenler, `H` üst katman kancaları) → `feed` (haber, kategori, arama, modal) → `market` (Nabız) → `scores` (Saha + canlı şerit) → `radio` (Dalga) → `tools` (Araçlar widget'ları, masonry) → `home` (Ana Sayfa: mobil panosu / PC iki sütun, mevcut verileri gösterir; simgeler `util.P`) → `settings` (görünüm, menü); kişiselleştirme ("Görünümümü düzenle": sekme/kart aç-kapat, sıra, profil; ayar `radar_layout`, `state.js` LY) `layout.js` (app.js'ten yüklenir, üstteki modüllere dokunur); yönetici paneli ayrı sayfa `admin.html` + `js/adminpage.js` (yalnız `util`'i paylaşır; sitedeki yönetici modu `js/admin.js`); alttaki üsttekini import etmez, üst katman fonksiyonu alttan `H.fn()` ile çağrılır. Paylaşılan haber sayfaları (`s/<nid>.html`, `s/index.html`, `s/hafta.html|json`, `s/sitemap.xml`) bot çıktısıdır (`radar/output.py`); stil `paylas.css`, sayaç `js/paylas.js`. Telefon bildirimi (Web Push): kart `js/push.js` (Kasa; deneme aşamasında yalnız `radar_admin` olan cihazda), gösterme `sw.js`, kurallar ve gönderim `workers/radar-notify.js` (`/push/*`, VAPID anahtarı KV `push:vapid`: silinirse tüm abonelikler ölür). Modül adresleri `?v=N` taşır (`bump.py` hepsini günceller).
- Bot kodu `radar/` paketinde (config → utils → notify → ai → clustering → fetchers → output → pipeline; alttaki üsttekini import etmez); hata mesajındaki dosya adı sorunun yeri. `fetch_and_summarize.py` yalnız giriş noktası. Testler: `tests/` (referans çıktı `tests/ref_output.json`; bilinçli çıktı değişikliğinde `REF_UPDATE=1 python3 -m pytest tests/test_ref.py`).
- Maliyet hedefi 0₺: yalnız ücretsiz katmanlar. AI kotası özet/analiz içindir.
- Kullanıcı metni her zaman `esc()` ile basılır. Sırlar (token) asla loglanmaz/commitlenmez.
- `news.json`'daki eski alanlar silinmez (arayüz ve arşiv kullanıyor).

## Akış (token tasarrufu)
- Arayüz değişince: `python3 tools/bump.py` (önbellek sürümü), sonra `bash tools/check.sh`.
- `claude/*` dalına push → `.github/workflows/ship.yml` kontrolleri çalıştırıp main'e birleştirir; `workers/` değiştiyse deploy'u da tetikler. Ayrı PR/merge gerekmez.
- Canlı uç noktaları denetlemek için `radio-probe.yml` (`urls` girdisi; `page:URL` sayfa metni, JSON iskeleti).
- Tarayıcı regresyon testleri: `node tests/browser/run.mjs [filtre]` (akışlar × mobil/PC; `SHARD=1/6`…`6/6` ile parçalar aynı anda koşar; kendi sunucusunu açar, dış API'ler `route` ile sahte/kesik; `PROFILES=pc` ile tek profil). `check.sh` Playwright varsa çalıştırır; ship.yml CI'da koşar. Test sayfası localhost'ta çevrimiçi sayacına yazmaz.
- Zamanlama GitHub cron'una güvenmez: haber botu ve sabah bülteni radar-notify (Cloudflare cron) tarafından da başlatılır.

## Kod ilkeleri (Karpathy yönergelerinden uyarlandı)
1. **Önce düşün:** varsayımı açıkça söyle; birden çok yorum varsa ve sonuç değişiyorsa seçenekleri göster. Daha basit yol varsa söyle.
2. **Önce sadelik:** istenenden fazlası yok; tek kullanımlık soyutlama, istenmemiş ayar, imkânsız durum için hata yönetimi yok. 200 satır 50 olabiliyorsa yeniden yaz.
3. **Cerrahi değişiklik:** yalnız gerekeni değiştir; komşu kodu "iyileştirme", mevcut stile uy. Kendi değişikliğinin öksüz bıraktığını temizle, eski ölü kodu sadece söyle.
4. **Hedefle doğrula:** her işi doğrulanabilir hedefe çevir (ör. "hatayı yeniden üreten test → düzelt → test geçer"). Çok adımlı işte: `adım → doğrula: kontrol`. Doğrulamadığını "yapıldı" diye bildirme.

Kaynak: https://github.com/multica-ai/andrej-karpathy-skills (MIT)

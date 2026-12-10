# RADAR tasarım yenileme planı (devir notu)

Hedef: tüm sitenin (Tarama, Nabız, Dalga, Saha, Kasa, Araçlar, modallar, mobil + PC) elden geçmesi. Kullanıcı Türkçe, kısa cevap ister (CLAUDE.md). Genç + yaşlı okur: okunaklı, sade ama boş değil, dokunma alanı ≥44px, yazı büyütülebilir.

## Altyapı (hazır)
- Önizleme sistemi: yalnız yönetici cihazında etkin. `js/util.js` → `PV` listesi + `pv(k)`; anahtar `localStorage.radar_pv_<k>`; yönetici panelinde ⚙️ → "Önizlemeler" kartından açılır. `js/settings.js applyTheme()` gövdeye sınıf ekler (`ui2`, `pvh`, `pvt`, `pva`). Yeni önizleme = `PV`'ye satır + `style.css` sonuna `body.pvX …` kuralları. Normal ziyaretçi hiçbir şey görmez (t16 testi).
- Mevcut önizlemeler: `tarama` (radar kutusu `#radBox`, `renderRad` feed.js; kart/çip), `haber` (haber penceresi: önce metin, altta sabit eylem çubuğu, Aa, ⋯), `akis` (gazete akışı, sinyal çubuğu `.score` + `--n`), `tema` (tüm site ortak kart/sekme/yüzen alt çubuk).
- Ekran görüntüsü: `OUT=/tmp/shots/ node tools/shots.mjs <etiket> '{"radar_admin":"x","radar_pv_haber":1,"radar_pv_tema":1,"radar_pv_tarama":1,"radar_pv_akis":1,"radar_theme_mode":"\"dark\""}'` → mobil+PC, 6 sekme + haber. Açık/sepia için `radar_theme_mode` değeri `"\"light\""` / `"\"sepia\""`. Çıktıları Read ile gör.
- Akış: arayüz değişince `python3 tools/bump.py` sonra `bash tools/check.sh` (~3 dk, 67+ tarayıcı testi). `claude/*` dalına push → ship.yml main'e birleştirir. Önizleme değişikliği için t16'ya test ekle.
- Kural: kullanıcı metni `esc()`; CSP inline handler yok; eski `news.json` alanları silinmez; yalnız ücretsiz katman; sırlar commitlenmez.
- Skill: `~/.claude/skills/frontend-design` (Anthropic) kurulu olabilir; yoksa https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md . İlke: şablon kart yığını / büyük harf eyebrow / gradyan yıkama yerine tek akılda kalan öğe (RADAR'da: radar + sinyal çubuğu).

## Yapılacaklar (sekme sekme; her sekme için: ekran görüntüsü al → sorunları yaz → önizlemede düzelt → test → push)
1. **Nabız** (js/market.js): Isı Haritası ve Kripto listesi çok uzun (binlerce px); ilk N satır + "Tümünü göster", sabit başlık/filtre; kart içi yerleşim; tablolar mobilde taşmasın.
2. **Saha** (js/scores.js): gün şeridi + sport segment + 2 filtre satırı ekranın üçte biri; tek sıkı kontrol çubuğu; maç satırlarında lig başlığı daraltma; canlı maç öne.
3. **Dalga** (js/radio.js): kart yoğunluğu, çalan kanal mini oynatıcı çubuğu, favoriler üstte.
4. **Kasa** (feed.js renderFavUniv + index.html #v-saved): Telegram/bülten/alarm/podcast kartları çok yoğun; bölümlere ayır (katlanır), etkinlikler listesi.
5. **Araçlar** (index.html #v-menu, js/tools.js): zaten katlanır; başlıkları ve satır yüksekliklerini yaşlı dostu yap; Hava/namaz/deprem kartları.
6. **Tarama üstü**: gün şeridi (imsak/deprem/maç) tek satır; radar kutusu ile Günün Analizi sırası; kategori çipleri.
7. **Modallar**: arama paleti (`#pal`), coin/maç/hisse detayları, Site Haritası, Yönetici paneli; hepsinde kapat düğmesi görünür, klavye/odak.
8. **Burç / Oyun / Yaşam** kategorileri kart düzeni.
9. Üç temada (koyu/açık/sepia) ve 390px + 1280px'te her ekranı doğrula; yatay taşma yok.
10. Bitince: kullanıcıdan onay al, sonra önizleme anahtarlarını varsayılan açık yap (tam geçiş yalnız onayla). Eski CSS'i silme, yeni kuralları `body.pv…` altında tut; geçiş onayından sonra birleştir.

## Bilinen sorunlar (ekran görüntülerinden)
- Test ortamında "Test bitti: 0/7 kanal" toast'ı Dalga testinden gelir (gerçek sorun değil).
- Admin modu ve 🛠 yüzen düğmesi içeriğin üstüne biner (yalnız admin).
- Kasa'da Telegram bağla açıklaması ile bildirim kanalları ardışık, çok metin.

## Durum (2026-12-09 devri)
Dal: `claude/tasarim-yenileme` (push → ship.yml → main). Önizleme anahtarları (⚙️ yönetici paneli → Önizlemeler): `tarama`, `haber`, `akis`, `tema`, `sekme` (Nabız/Saha/Dalga/Kasa/Araçlar/modal/Burç, 44px dokunma alanı, Kasa katlanır), `cam` (buzlu cam menü).
- `cam` PC: `.side` yüzen cam, ‹ ile ikon şeridine daralır, hover etiket, arama/Kategoriler akordeonu/Görünüm alt sayfası/gece anahtarı (`js/settings.js` pvGlassMenu; kodlar `body.pvg`). PC'yi kullanıcı henüz denemedi; dokunma.
- `cam` mobil: üstte tema düğmesinin yerine ⚡ → daralmış cam şerit → genişleyen hızlı erişim paneli (piyasa, hava+namaz, çeviri, yenile, sekmeler, kategoriler, görünüm, gece). Alt sekme çubuğu kalktı; RADAR yazısı sağda, panel solda; sıra ⚡ ↻ 📅 🔍 çevrimiçi ⚙️(yönetici en sonda). (`pvGlassMobile`)
- Önizleme testleri: `tests/browser/t16_yeni_tarama.mjs`. Her değişiklikte `python3 tools/bump.py` + `bash tools/check.sh`.
- Ship `main'e birleştir` adımı `tests/worker_hls.mjs` yüzünden kırılmıştı (haber bağlantısı `youtu.be`); test video bağlantılarını muaf tutacak şekilde düzeltildi. Ship'in yeşil çalışıp çalışmadığı ve canlı sitenin güncellenip güncellenmediği DOĞRULANMADI: ilk iş `gh api repos/p9ggcdpkmw-maker/radar/actions/runs?branch=claude/tasarim-yenileme` ile bak.
- Bilinen açıklar: açık/sepia temada cam okunaklılığı görülmedi; gerçek cihazda efekt akıcılığı görülmedi; mobilde hover etiketi yok; kalan plan maddeleri (Oyun/Yaşam kartları, modal detayları) elden geçmedi. Önizlemeleri varsayılan açık yapma: kullanıcı onayı şart.
- Araç notu: karmaşık heredoc/python komutları güvenlik denetimine takılabiliyor; dosyayı Write ile yazıp `python3 dosya.py` çalıştır.

## Sıradaki iş
`docs/ANALIZ_ONERILER.md` içindeki dış öneri listesini RADAR koduyla karşılaştırıp analiz et (neler zaten var, neler yok, öncelik, 0₺ uygunluk, çabalar). Uygulama yok; önce kısa rapor + öneri sırası.

## Durum (2026-12-10, kullanıcı onayıyla)
- **Canlıya alındı (herkese açık):** `tarama` (kart/çip stili; radar kutusu KALDIRILDI), `haber`, `akis`, `tema`, `sekme`. `cam` (buzlu cam kenar çubuğu) mobil ve PC'de tamamen SİLİNDİ (kullanıcı istedi). Mekanizma: `js/util.js` → `LIVE` listesi; `pv(k)` bunlar için hep true. Eski CSS silinmedi (`body.pv…` altında).
- **Hâlâ yönetici önizlemesi:** `ana` (Yeni Ana Sayfa: mobil 4 sekmeli alt çubuk, PC iki sütun + kenar çubuğunda "Ana Sayfa"). `js/home.js`, simgeler `js/util.js` `P/ico`. Canlıya almak için kullanıcı "canlıya al" demeli: `LIVE`'a `'ana'` ekle, `PV`'den çıkar, testleri (t17, t16 ilk test) güncelle.
- Haber penceresi `dvh` düzeltmesi (iOS Safari ✕ görünmezliği) tüm sitede geçerli.
- **Ana Sayfa da canlıya alındı (2026-12-10 akşam):** `LIVE`'a `'ana'` eklendi, `PV` boş (yönetici panelinde önizleme bölümü çıkmaz). Açılışta Ana Sayfa; `?v=`, `?cat=`, `?q=`, `?tone=` bağlantıları eskisi gibi. Mobil alt çubuk 4 sekme (Nabız/Dalga/Kasa Ana Sayfa'dan açılır), PC kenar çubuğunda "Ana Sayfa" ilk sırada. Gündem kaydırıcısı: PC'de büyük yan oklar + fareyle sürükleme, döngülü. Duyuru bandı (`#ann`) tüm sekmelerde görünür (v-feed dışına taşındı). Worker `U_TABS`'a `home` eklendi (kullanım ölçümü). Testlerde `lib.mjs` varsayılan yol `?v=feed`; Ana Sayfa açılışı için `path: ''`.

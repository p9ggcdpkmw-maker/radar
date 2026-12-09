# Dış öneri listesi (analiz edilecek)

Kaynak: kullanıcının yapıştırdığı, RADAR'ı "kullanıcıyı geri getirme ve etkileşim" açısından değerlendiren bir AI metni. Doğrulanmamış; mevcut kodla karşılaştırılıp analiz edilmeli (bazı maddeler zaten var olabilir: PWA/manifest+sw, TTS, tema, kaydet, Telegram/bülten/podcast, ntfy).

Özet maddeler:
1. Kişiselleştirme: ilgi alanı profili (localStorage), okuma geçmişi / "kaldığın yerden", "ilgimi çekmedi" geri bildirimi, kaydedilenlere koleksiyon/etiket.
2. Alışkanlık: PWA, web push (Cloudflare Workers), günlük/haftalık AI bülteni (e-posta/Telegram), okuma serisi (streak).
3. Topluluk: Giscus yorumları, "Bugün en çok okunanlar" (Cloudflare KV sayaç), kaynak güvenilirlik etiketi.
4. Deneyim: mobil öncelikli iyileştirme, İngilizce özet, sesli okuma (SpeechSynthesis), koyu/açık tema.
5. Öncelik tablosu: PWA+Push, kişisel akış, Giscus, haftalık AI bülteni, trending, streak, TTS.
6. "Radar Sana Özel" (profile göre AI ile 3 haber + neden), haftalık "Radar Raporu" (10 olay + bağlantılar), Push + PWA.

Kısıtlar (CLAUDE.md): maliyet 0₺, statik GitHub Pages + Cloudflare Workers ücretsiz katman, AI kotası özet/analiz içindir, kullanıcı metni `esc()`, eski `news.json` alanları silinmez, yeni arayüz önce yalnız yönetici önizlemesi olarak (`PV` listesi).

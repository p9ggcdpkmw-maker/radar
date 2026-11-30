# Görev: `fetch_and_summarize.py` modüllere bölme (davranış değişmeden)

Bu dosya yeni bir oturumun tek görev tanımıdır. Önce `CLAUDE.md`'yi oku. Soru sorma: karar gereken yerde aşağıdaki varsayılanı uygula. Bitince tek kısa rapor yaz (ne yapıldı, ne doğrulandı, neyin doğrulanmadığı).

## Çalışma tarzı (token tasarrufu — eklentiler yüklü olmasa da uygula)
- Yanıt kısa: ilk satırda ne yapıldığı/yapılacağı; selamlama, özet tekrarı, kapanış cümlesi yok. Araç çağrıları arasında metin yazma; faz değişince tek satır.
- Kod: istenenin en küçük değişikliği (taşıma = kopyala, yeniden yazma değil). Büyük dosyaları sohbete yazdırma/okutma: betikle taşı, yalnız hata ve sonuç satırlarını oku. Uzun komut çıktısını `| tail -n 15` ile kes.
- Bir adımın sonucu net (geçti/kaldı) ise sonraki adıma hemen geç; durum anlatma.
- Son raporu 10 satırı geçmeden yaz: yapılanlar, doğrulananlar, doğrulanmayanlar.

## Neden
1281 satırlık tek dosya. Hata olunca satır aramak zor; bölününce hata `radar/ai.py` gibi dosya adıyla gelir. Bu oturumda iki kez bu dosyada hata yaptık (sözdizimi hatası botu durdurdu; bozuk AI cevabı iyi analizin üzerine yazıldı).

## Değişmeyecekler (kırmızı çizgiler)
- `news.json` şeması ve tüm alanlar aynı kalır (eski alanlar silinmez).
- Workflow'lar `python fetch_and_summarize.py` çağırmaya devam eder (giriş dosyası aynı kalır, ince bir sarmalayıcı olur).
- Sırlar asla loglanmaz. Davranış değişmez: bu bir taşıma, yeniden yazma değil. Kod mantığına dokunma, gerekirse sadece import ekle.
- 0₺ hedefi, `esc()` kuralı, ship.yml/check.sh akışı aynı.

## Adım 0 — Güvenlik ağı (bölmeden ÖNCE)
1. `tests/test_pure.py` yaz (pytest). En az bu saf fonksiyonlar, gerçek örneklerle:
   `is_bait` (örn. "Yusuf Kenan Bağır kimdir, kaç yaşında, nereli?" → True; "Merkez Bankası faizi sabit tuttu" → False; BBC "neden … mı?" açıklayıcı soruları → False),
   `clean_json_response` (```json çitli, iç içe), `clean_bullets` (`a","b` tek metne sıkışmış → ayrı maddeler), `split_burc`, `extractive_summary`, `source_name`, `tr_lower`, `cluster_items` (3-4 başlıkla; benzer olanlar birleşir, EVENT_CLUSTER=0 iken AI çağrılmaz).
   İthalat için `trafilatura` yoksa `sys.modules` ile sahtele; `GROQ_API_KEY=x` ver (testte ağ çağrısı yok).
2. `requirements-dev.txt` (pytest). `tools/check.sh`'e `python3 -m pytest -q tests` ekle (pytest yoksa atla, uyar).
3. **Referans çıktı:** mevcut kodla, ağ çağrıları sahte (requests.get / ask_ai monkeypatch), sabit girdiyle `main()` benzeri akışın ürettiği JSON'u `tests/ref_output.json` olarak kaydet. Bölmeden sonra aynı girdiyle aynı çıktı çıkmalı (zaman damgaları hariç). Bu mümkün değilse en azından `news.json` alan adları listesini ve `meta` anahtarlarını kilitle.
4. Hepsi geçince commit: "Test iskeleti + referans çıktı".

## Adım 1 — Bölme (8 modül, bu sırayla; her taşıma ayrı commit)
Önce `tools/split_move.py` yaz: fonksiyonları satır aralığına göre kaynak dosyadan hedef modüle **kopyalayıp** kaynaktan silen, yeniden yazmayan bir betik (ast ile `FunctionDef` aralıklarını bul). Kodu sohbete tek tek yazma; token harcar.

Paket: `radar/` (`__init__.py` boş). Katman kuralı: **alttaki üsttekini import etmez** (döngü yok).
1. `radar/config.py` — env okumaları, `SOURCE_NAMES`, `SOURCE_OWNER`, `BAIT_*`, `CATEGORIES`, `HEADERS`, `AY_ADI`, `BURC_KEYS`, limitler/modeller. Hiçbir şey import etmez.
2. `radar/utils.py` — `tr_lower, source_name, clamp_int, xe, write_atomic, is_bait, source_report, _ascii_tr`.
3. `radar/notify.py` — `ntfy, tg_send, bd_send`.
4. `radar/ai.py` — `ask_ai, summarize_batch, clean_json_response, extractive_summary, _gunluk_limit_mi, _bekleme_suresi, _radar_ai_ozeti`, `AI_STATS/GROQ_KAPALI/LAST_AI_MODEL` durumu (modül içinde kalır; diğerleri `ai.LAST_AI_MODEL` diye okur).
5. `radar/clustering.py` — `cluster_items, _ai_olay_gruplari`.
6. `radar/fetchers.py` — `fetch_*`, `milliyet_burc`, `split_burc`, `fetch_horoscope*`. Burç AI yedeği `ai.ask_ai`'yi çağırıyorsa fonksiyon içinde import et (döngü olmasın).
7. `radar/output.py` — `build_rss, write_feeds, write_share_pages, generate_daily_briefings, clean_bullets`.
8. `radar/pipeline.py` — `load_cache, main`. `fetch_and_summarize.py` yalnız `from radar.pipeline import main` + `if __name__ == "__main__": main()` kalır.

Her taşımadan sonra: `bash tools/check.sh` + `pytest -q` + referans çıktı karşılaştırması. Biri başarısızsa **o taşımayı geri al** (`git revert`/`reset` kendi commit'ini), nedenini bul, tekrar dene. Başarısız hâliyle sonraki adıma geçme.

## Adım 2 — Hata görünürlüğü (bölme bitince, küçük)
- Sessiz yutulan `except Exception: pass/continue` yerlerinden **veri kaybettirenleri** bul (özellikle ai.py, output.py, fetchers.py). Hatayı `modül.fonksiyon: kısa neden` biçiminde stderr'e yaz ve tur sonunda toplanan hata listesi boş değilse Telegram'a tek mesaj gönder ("⚠️ RADAR bot: ai.summarize_batch: JSON bozuk (3x)"). Davranışı (devam etme/etmeme) değiştirme, yalnız görünür yap.
- Mesaj tur başına en fazla bir tane; token içermesin.

## Adım 3 — `main()` küçültme (isteğe bağlı, vaktin varsa)
`main()` 254 satır. Mantığı değiştirmeden adım fonksiyonlarına böl: `collect()`, `summarize()`, `build_output()`, `notify()`. Referans çıktı aynı kalmalı.

## Bitince
- `CLAUDE.md`'ye "Bot kodu `radar/` paketinde; hata mesajındaki dosya adı sorunun yeri" notunu ekle.
- Canlıda doğrulama: `update-news.yml` workflow_dispatch ile bir tur çalıştır; sonra `news.json`'da haber sayısı, analiz (4 bölüm dolu + maddeler), burç kaynağı, `sources` alanı dolu mu kontrol et. Yalnız doğruladığını "doğrulandı" diye yaz.
- Push `claude/*` dalına yapılır; ship.yml main'e alır.

## Bu görevde YAPMA
Dependabot, README görselleri, EVENT_CLUSTER değişikliği, app.js bölme, yeni özellik. Bunlar sonraki işler.

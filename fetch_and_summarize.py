"""
RADAR - Haber Motoru, Piyasa Takipçisi ve Akıllı Bildirim Sistemi
Giriş noktası (workflow'lar bunu çağırır). Kod radar/ paketinde: config → utils → notify → ai → clustering → fetchers → output → pipeline.
"""
from radar.pipeline import main

if __name__ == "__main__":
    main()

import json

import pytest
import requests

from conftest import bot


@pytest.mark.parametrize("title,exp", [
    ("Yusuf Kenan Bağır kimdir, kaç yaşında, nereli?", True),
    ("Merkez Bankası faizi sabit tuttu", False),
    ("Neden bu kadar çok deprem oluyor, iklim mi etkiliyor?", False),
    ("Gazze'de ateşkes neden çöktü mü? Uzmanlar anlatıyor", False),
    ("ŞOK ŞOK ŞOK fiyatlar uçtu!", True),
    ("Bugün hava nasıl olacak? İl il hava durumu", True),
])
def test_is_bait(title, exp):
    assert bot.is_bait(title) is exp


def test_clean_json_response():
    assert json.loads(bot.clean_json_response('```json\n{"a": 1}\n```')) == {"a": 1}
    assert json.loads(bot.clean_json_response('```\n{"a": {"b": 2}}\n```')) == {"a": {"b": 2}}
    assert json.loads(bot.clean_json_response('ön metin {"a": {"b": [1]}} {"c": 3}')) == {"a": {"b": [1]}}
    assert bot.clean_json_response("json yok") == "json yok"


def test_clean_bullets():
    sık = 'Faiz sabit kaldı ve piyasa sakin","Deprem Ege açıklarında oldu","Seçim takvimi açıklandı bugün'
    assert bot.clean_bullets([sık]) == ["Faiz sabit kaldı ve piyasa sakin", "Deprem Ege açıklarında oldu",
                                        "Seçim takvimi açıklandı bugün"]
    assert bot.clean_bullets(["kısa", "çok kısa"]) == []
    assert bot.clean_bullets(None) == []
    assert len(bot.clean_bullets(["Bu madde yeterince uzun bir cümle %d" % i for i in range(9)])) == 6


def test_split_burc():
    metin = " ".join(f"{b} bugün {b.lower()} burcu için uzun ve anlamlı bir yorum cümlesi yazılmıştır."
                     for b in ["KOÇ", "BOĞA", "İKİZLER"])
    out = bot.split_burc(metin)
    assert set(out) == {"koc", "boga", "ikizler"}
    assert out["koc"].startswith("bugün")
    assert bot.split_burc("KOÇ kısa") == {}


def test_extractive_summary():
    assert bot.extractive_summary("kısa") == ""
    t = "Birinci cümle burada bitiyor ve uzunca. İkinci cümle de geliyor. Üçüncü cümle eklenmez mi?"
    assert bot.extractive_summary(t) == "Birinci cümle burada bitiyor ve uzunca. İkinci cümle de geliyor."
    uzun = bot.extractive_summary("kelime " * 200)
    assert len(uzun) <= 281 and uzun.endswith("…")


def test_source_name():
    assert bot.source_name("https://feeds.bbci.co.uk/turkce/rss.xml") == "BBC Türkçe"
    assert bot.source_name("https://www.webtekno.com/rss.xml") == "Webtekno"
    assert bot.source_name("https://ornek.com.tr/feed") == "Ornek"


def test_tr_lower():
    assert bot.tr_lower("İSTANBUL ILIK") == "istanbul ılık"


def _it(i, title, src="NTV"):
    return {"id": f"g_{i}", "title": title, "link": f"https://x.com/{i}", "source": src, "pubDate": f"2026-11-30T0{i}:00:00+00:00"}


def test_cluster_items_no_ai(monkeypatch):
    def boom(*a, **k):
        raise AssertionError("EVENT_CLUSTER=0 iken AI çağrıldı")
    monkeypatch.setattr(requests, "post", boom)
    items = [_it(1, "Merkez Bankası faizi yüzde 50'de sabit tuttu"),
             _it(2, "Merkez Bankası faizi yüzde 50'de sabit tuttu!", "TRT Haber"),
             _it(3, "Ege'de 5 büyüklüğünde deprem"),
             _it(4, "Yeni iPhone modeli tanıtıldı")]
    out = bot.cluster_items(items)
    assert [o["id"] for o in out] == ["g_1", "g_3", "g_4"]
    assert out[0]["event_count"] == 2 and out[0]["other_sources"][0]["source"] == "TRT Haber"
    assert out[0]["other_sources"][0]["owner"] == "Kamu"
    assert "other_sources" not in out[1]

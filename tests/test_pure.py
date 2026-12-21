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


def test_cluster_items_three_same_title(monkeypatch):
    monkeypatch.setattr(requests, "post", lambda *a, **k: (_ for _ in ()).throw(AssertionError("AI çağrıldı")))
    items = [_it(1, "Borsa güne yükselişle başladı bugün"), _it(2, "Borsa güne yükselişle başladı bugün", "TRT Haber"),
             _it(3, "Borsa güne yükselişle başladı bugün", "BBC Türkçe")]
    out = bot.cluster_items(items)
    assert len(out) == 1 and out[0]["event_count"] == 3 and len(out[0]["other_sources"]) == 2


def test_xe_escapes_and_strips_control_chars():
    assert bot.xe('a & b < c > "d" \'e\'') == "a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;"
    assert bot.xe("x\x00y\x08z\x1fw") == "xyzw"
    assert bot.xe("satır\nsonu\tsekme") == "satır\nsonu\tsekme"  # \n ve \t korunur
    assert bot.xe(None) == "" and bot.xe(5) == "5"


def test_write_atomic(tmp_path):
    p = tmp_path / "o.json"
    bot.write_atomic(str(p), "ilk")
    bot.write_atomic(str(p), "ikinci ü")
    assert p.read_text(encoding="utf-8") == "ikinci ü"
    assert not (tmp_path / "o.json.tmp").exists()


def test_source_report_prunes_dedupes_and_flags(tmp_path, monkeypatch):
    from datetime import datetime, timedelta, timezone
    monkeypatch.chdir(tmp_path)
    today = datetime.now(timezone(timedelta(hours=3))).date().isoformat()
    eski = {f"2026-01-0{i}": {"Eski": [1, 0]} for i in range(1, 9)}      # 8 eski gün
    eski[today] = {"Dünkü tur": [99, 99]}                                   # aynı gün = son tur, ezilmeli
    (tmp_path / "news.json").write_text(json.dumps({"source_stats": eski}), encoding="utf-8")
    items = [{"link": f"https://x/{i}", "source": "Tuzak", "_bait": i < 8} for i in range(10)]
    items.append({"link": "https://x/0", "source": "Tuzak", "_bait": True})   # yinelenen bağlantı sayılmaz
    items.append({"link": "https://y/1", "source": "Temiz"})
    hist, rep = bot.source_report(items)
    assert len(hist) == 7 and today in hist and "2026-01-01" not in hist      # 7 güne budandı
    assert hist[today] == {"Tuzak": [10, 8], "Temiz": [1, 0]}                  # bugün ezildi, tekrarlar elendi
    r = {x["source"]: x for x in rep}
    assert r["Tuzak"]["n"] == 10 and r["Tuzak"]["bait"] == 8 and r["Tuzak"]["flag"] is True
    assert r["Temiz"]["flag"] is False and r["Temiz"]["owner"] == "Özel"
    assert "Dünkü tur" not in r
    assert rep[-1]["source"] == "Tuzak"                                        # sıra: tuzak oranı artan, en tuzaklı en sonda


def test_config_import_without_keys_does_not_exit(tmp_path):
    """Anahtar yokken `import radar.config` süreci öldürmemeli (çıkış pipeline.main()'in işi)."""
    import os, subprocess, sys
    env = {k: v for k, v in os.environ.items() if k not in ("GROQ_API_KEY", "GEMINI_API_KEY")}
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    r = subprocess.run([sys.executable, "-c", "import radar.config; print('ok')"], cwd=root, env=env,
                       capture_output=True, text=True, timeout=30)
    assert r.returncode == 0 and r.stdout.strip() == "ok"


def test_main_exits_cleanly_without_keys(monkeypatch, capsys):
    from radar import pipeline
    monkeypatch.setattr(pipeline, "GROQ_KEY", "")
    monkeypatch.setattr(pipeline, "GEMINI_KEY", "")
    monkeypatch.setattr(requests, "get", lambda *a, **k: (_ for _ in ()).throw(AssertionError("ağ çağrıldı")))
    with pytest.raises(SystemExit) as e:
        pipeline.main()
    assert e.value.code == 1
    assert "Hiçbir API anahtarı bulunamadı" in capsys.readouterr().err


def test_bilim_beslemeleri_genel_kategorilerle_paylasilmaz():
    """Aynı besleme iki kategoride olursa haber ilk işlenende kalır; Bilim genel haberle dolmuştu."""
    from radar.config import CATEGORIES
    bilim = next(c for c in CATEGORIES if c["id"] == "bilim")
    diger = {f for c in CATEGORIES if c["id"] != "bilim" for f in c.get("feeds", [])}
    assert not set(bilim["feeds"]) & diger

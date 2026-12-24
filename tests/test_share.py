"""Paylaşım sayfaları: kaçış, yönlendirme yok, AI'sız özet noindex, benzer haberler, site haritası."""
import xml.dom.minidom

from radar.output import write_share_pages


def _i(n, ai="m", **k):
    return {"nid": f"abcdef{n:04d}", "title": f"Başlık {n}", "summary": f"Özet {n}.", "source": "NTV", "cat": "Dünya", "catId": "dunya",
            "link": f"https://x.example/{n}", "pubDate": "2026-12-24T21:30:00+00:00", "image": "https://x.example/a.jpg", "ai": {"model": ai}, **k}


def test_paylasim_sayfasi(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    write_share_pages([_i(1, title='<script>alert(1)</script> "x"', why_important="Çünkü."), _i(2), _i(3, ai="extractive"), _i(4, link="javascript:alert(1)")])
    p = (tmp_path / "s/abcdef0001.html").read_text(encoding="utf-8")
    assert "<script>alert" not in p and "&lt;script&gt;" in p
    assert 'http-equiv="refresh"' not in p and "location.replace" not in p
    assert "Özet 1." in p and "Çünkü." in p and "25 Aralık 2026, 00:30" in p and "news=abcdef0001" in p and "noindex" not in p
    assert "abcdef0002.html" in p and "abcdef0003.html" not in p          # benzer haber: yalnız AI özetliler
    assert "noindex" in (tmp_path / "s/abcdef0003.html").read_text(encoding="utf-8")
    assert "javascript:" not in (tmp_path / "s/abcdef0004.html").read_text(encoding="utf-8")
    sm = (tmp_path / "s/sitemap.xml").read_text(encoding="utf-8")
    xml.dom.minidom.parseString(sm)
    assert "abcdef0001.html" in sm and "abcdef0003.html" not in sm
    assert "abcdef0002.html" in (tmp_path / "s/index.html").read_text(encoding="utf-8")


def test_haftanin_ozeti(tmp_path, monkeypatch):
    import json
    from datetime import datetime, timedelta, timezone
    from radar.output import write_week
    monkeypatch.chdir(tmp_path)
    now = datetime.now(timezone.utc)
    t = lambda g: (now - timedelta(days=g)).isoformat()
    adlar = ["Deprem sonrası çadırkent kuruldu", "Merkez faizi indirdi", "Uydu fırlatması tamamlandı", "Aşı kampanyası genişletildi", "Zirvede ateşkes kararı", "Metro hattı açıldı"]
    items = [_i(n, title=a, score=7, catId=f"k{n % 4}", pubDate=t(n % 3)) for n, a in enumerate(adlar)]
    items += [_i(20, title="Çok eski olay haberi", score=10, pubDate=t(9)), _i(21, title="Ham metin haberi", score=10, ai="extractive", pubDate=t(1)),
              _i(22, title="Deprem sonrası çadırkent büyüyor", score=6, catId="k9", pubDate=t(1))]
    write_week(items[:3])
    assert not (tmp_path / "s/hafta.json").exists()          # az haber: dosya yazılmaz
    (tmp_path / "archive").mkdir()
    (tmp_path / "archive" / f"{now - timedelta(days=1):%Y-%m-%d}.json").write_text(json.dumps({"items": items[3:]}), encoding="utf-8")
    write_week(items[:3])
    d = json.loads((tmp_path / "s/hafta.json").read_text(encoding="utf-8"))
    ad = [i["title"] for i in d["items"]]
    assert sorted(ad) == sorted(adlar)                        # eski, AI'sız ve benzer başlık yok; arşiv dahil
    assert "Metro hattı" in (tmp_path / "s/hafta.html").read_text(encoding="utf-8")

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

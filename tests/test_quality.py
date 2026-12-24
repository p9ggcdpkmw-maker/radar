"""Haber kalitesi: kaynak dengesi, Günün Analizi girdisi, Gemini'ye taşan haberler, konu beslemeleri."""
import json

import ref_harness
from radar import ai, output, pipeline
from radar.config import CATEGORIES
from radar.fetchers import balance_sources


def _i(src, n):
    return [{"source": src, "pubDate": f"2026-01-01T{23 - k:02d}:00"} for k in range(n)]


def test_kaynak_dengesi():
    out = balance_sources(_i("A", 20) + _i("B", 6) + _i("C", 6), 20)
    say = {s: sum(i["source"] == s for i in out) for s in "ABC"}
    assert len(out) == 20 and say == {"A": 8, "B": 6, "C": 6}
    assert len(balance_sources(_i("A", 24), 20)) == 20                       # tek kaynak: eski davranış
    assert len(balance_sources(_i("A", 22) + _i("B", 2), 20)) == 20          # yer kalınca sınır aşılır


def test_dunya_son_dakika_beslemesi_yok():
    for c in CATEGORIES:
        assert not [f for f in c.get("feeds", []) if "son-dakika" in f or "sondakika" in f], c["id"]


def test_analiz_her_kategoriden_haber_gorur(monkeypatch):
    gorulen = []
    good = json.dumps({k: "x" * 70 for k in ("genel", "teknoloji", "ekonomi", "gundem")})
    monkeypatch.setattr(output, "ask_ai", lambda p: gorulen.append(p) or good)
    news = [{"cat": "Yaşam", "catId": "yasam", "title": f"y{i}", "summary": "s", "score": 9} for i in range(12)]
    news += [{"cat": "Ekonomi", "catId": "ekonomi", "title": "faiz karari", "summary": "s", "score": 4}]
    assert output.generate_daily_briefings(news)
    assert "faiz karari" in gorulen[0] and gorulen[0].count("- Yaşam |") == 3


def _run(tmp_path, monkeypatch, cevap):
    monkeypatch.setenv("MAX_AI_SUMMARIES", "0")
    monkeypatch.setattr(pipeline, "GEMINI_KEY", "x")
    cagri = []

    def sahte(prompt, *a, **k):
        cagri.append(prompt)
        ai.LAST_AI_MODEL = "gemini-test"
        if not cevap: return ""
        ids = [l.split(" | ")[0][4:] for l in prompt.split("\n") if l.startswith("ID: ")]
        return json.dumps({"summaries": [{"id": i, "summary": "Gemini özeti", "score": 7} for i in ids]})
    monkeypatch.setattr(ai, "ask_gemini", sahte)
    return ref_harness.run(tmp_path, monkeypatch)["news"]["items"], cagri


def test_kota_disi_haber_gemini_ile_ozetlenir(tmp_path, monkeypatch):
    items, cagri = _run(tmp_path, monkeypatch, True)
    assert cagri and any(i["summary"] == "Gemini özeti" and i["score"] == 7 for i in items)


def test_gemini_yanit_vermezse_ai_siz_ozet(tmp_path, monkeypatch):
    items, cagri = _run(tmp_path, monkeypatch, False)
    assert any(i["ai"]["model"] == "extractive" and i["score"] == 4 for i in items)

import json

from radar import output, utils

NEWS = [{"cat": "Gündem", "title": "t", "summary": "s", "score": 5}]
GOOD = json.dumps({k: "x" * 70 for k in ("genel", "teknoloji", "ekonomi", "gundem")})


def run(monkeypatch, answers):
    it = iter(answers)
    monkeypatch.setattr(output, "ask_ai", lambda p: next(it))
    utils.ERRORS.clear()
    return output.generate_daily_briefings(NEWS), list(utils.ERRORS)


def test_tekrar_basarili_uyari_yok(monkeypatch):
    out, errs = run(monkeypatch, ["{}", GOOD])
    assert out and not errs


def test_iki_deneme_bozuk_tek_uyari(monkeypatch):
    out, errs = run(monkeypatch, ["{}", "{}"])
    assert out == {} and errs == ["output.generate_daily_briefings: analiz eksik/bozuk"]

"""Adım 2: veri kaybettiren hatalar tur sonunda tek Telegram mesajında toplanır; token sızmaz."""
import importlib

import ref_harness
from conftest import bot


def test_error_summary_format():
    bot.ERRORS.clear()
    for _ in range(3):
        bot.note_error("ai.summarize_batch", "JSON bozuk", log=False)
    bot.note_error("fetchers.fetch_weather", "ConnectionError", log=False)
    assert bot.error_summary() == "ai.summarize_batch: JSON bozuk (3x)\nfetchers.fetch_weather: ConnectionError"
    bot.ERRORS.clear()
    assert bot.error_summary() == ""


def test_single_telegram_message(tmp_path, monkeypatch):
    notify = importlib.import_module("radar.notify")
    monkeypatch.setattr(notify, "TG_TOKEN", "GIZLI123")
    monkeypatch.setattr(notify, "TG_CHAT", "42")
    sent = []
    orig = ref_harness.fake_post

    def spy(url, *a, json=None, **k):
        if "telegram" in url:
            sent.append(json["text"])
        return orig(url, *a, json=json, **k)
    monkeypatch.setattr(ref_harness, "fake_post", spy)
    ref_harness.run(tmp_path, monkeypatch)
    warn = [t for t in sent if t.startswith("⚠️ RADAR bot")]
    assert len(warn) == 1
    assert "fetchers.fetch_stocks: hiçbir hisse alınamadı" in warn[0]
    assert "fetchers.fetch_category: feed alınamadı" in warn[0]
    assert "GIZLI123" not in warn[0]


def test_feed_retry_and_host_in_message(monkeypatch):
    """Geçici zaman aşımı bir kez yeniden denenir (hata sayılmaz); kalıcı hata mesajında feed alan adı görünür, URL değil."""
    import requests
    from radar import fetchers, utils
    bot.ERRORS.clear()
    monkeypatch.setattr(fetchers, "FEED_RETRY_S", 0)
    rss = b'<?xml version="1.0"?><rss version="2.0"><channel><title>t</title></channel></rss>'
    calls = {"n": 0}

    class R:
        content = rss
        def raise_for_status(self): pass

    def flaky(url, **k):
        calls["n"] += 1
        if "kalici" in url:
            raise requests.Timeout("sürekli")
        if calls["n"] == 1:
            raise requests.Timeout("bir kez")
        return R()
    monkeypatch.setattr(requests, "get", flaky)
    cat = {"id": "x", "label": "X", "feeds": ["https://gecici.example.com/rss", "https://www.kalici.example.org/feed?tok=GIZLI"]}
    fetchers.fetch_category(cat, {})
    msg = utils.error_summary()
    assert "kalici.example.org" in msg and "gecici.example.com" not in msg
    assert "GIZLI" not in msg and "tok=" not in msg
    assert calls["n"] == 4  # geçici: 2 deneme (2.si başarılı); kalıcı: 2 deneme

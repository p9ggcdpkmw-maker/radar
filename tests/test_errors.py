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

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


class _R:
    def __init__(self, status, js):
        self.status_code, self.ok, self._js = status, status < 400, js

    def json(self):
        return self._js


def _tg(monkeypatch, responses):
    notify = importlib.import_module("radar.notify")
    monkeypatch.setattr(notify, "TG_TOKEN", "GIZLI123")
    monkeypatch.setattr(notify, "TG_CHAT", "42")
    calls, sleeps = [], []
    monkeypatch.setattr(notify.requests, "post", lambda url, **k: calls.append(url) or responses.pop(0))
    monkeypatch.setattr(notify.time, "sleep", lambda s: sleeps.append(s))
    bot.ERRORS.clear()
    notify.tg_send("merhaba")
    return calls, sleeps


def test_tg_send_400_no_retry(monkeypatch, capsys):
    calls, sleeps = _tg(monkeypatch, [_R(400, {"ok": False, "description": "Bad Request: chat not found"})])
    assert len(calls) == 1 and sleeps == []
    assert bot.ERRORS == {"notify.tg_send: HTTP 400": 1}
    assert "GIZLI123" not in capsys.readouterr().err + bot.error_summary()


def test_tg_send_429_waits_retry_after(monkeypatch):
    calls, sleeps = _tg(monkeypatch, [_R(429, {"ok": False, "parameters": {"retry_after": 99}}), _R(200, {"ok": True})])
    assert len(calls) == 2 and sleeps == [20.0]
    assert bot.ERRORS == {}


def test_tg_send_429_twice_noted(monkeypatch):
    calls, sleeps = _tg(monkeypatch, [_R(429, {"parameters": {"retry_after": 5}}), _R(429, {"parameters": {"retry_after": 5}})])
    assert len(calls) == 2 and sleeps == [5.0]
    assert bot.ERRORS == {"notify.tg_send: HTTP 429": 1}


def test_tg_send_ok_false_in_body(monkeypatch):
    _tg(monkeypatch, [_R(200, {"ok": False})])
    assert bot.ERRORS == {"notify.tg_send: HTTP 200": 1}


def test_extractive_new_items_notify(tmp_path, monkeypatch):
    """AI kotası dışında (extractive) özetlenen yeni haberler de bildirime girer."""
    monkeypatch.setenv("MAX_AI_SUMMARIES", "0")
    topics = []
    orig = ref_harness.fake_post

    def spy(url, *a, json=None, **k):
        if "ntfy" in url:
            topics.append(json["topic"])
        return orig(url, *a, json=json, **k)
    monkeypatch.setattr(ref_harness, "fake_post", spy)
    out = ref_harness.run(tmp_path, monkeypatch)
    assert any(i["ai"]["model"] == "extractive" for i in out["news"]["items"])
    assert "radar-teknoloji-x8f2" in topics


def _tg_post(status, body="{}"):
    return lambda url, *a, **k: ref_harness.Resp(body, status=status)


def test_tg_send_return_values(monkeypatch):
    """tg_send: True = Telegram kabul etti, False = gönderilemedi, None = Telegram ayarlı değil."""
    import requests
    notify = importlib.import_module("radar.notify")
    monkeypatch.setattr(notify.time, "sleep", lambda s: None)
    monkeypatch.setattr(notify, "TG_TOKEN", "")
    monkeypatch.setattr(notify, "TG_CHAT", "")
    assert notify.tg_send("x") is None
    monkeypatch.setattr(notify, "TG_TOKEN", "GIZLI")
    monkeypatch.setattr(notify, "TG_CHAT", "42")
    bot.ERRORS.clear()
    monkeypatch.setattr(requests, "post", _tg_post(200, '{"ok": true}'))
    assert notify.tg_send("x") is True
    monkeypatch.setattr(requests, "post", _tg_post(400, '{"ok": false}'))
    assert notify.tg_send("x") is False
    monkeypatch.setattr(requests, "post", _tg_post(429, '{"ok": false, "parameters": {"retry_after": 1}}'))
    assert notify.tg_send("x") is False
    def boom(*a, **k):
        raise requests.ConnectionError("GIZLI ağ hatası")
    monkeypatch.setattr(requests, "post", boom)
    assert notify.tg_send("x") is False


def test_market_alarm_marked_only_after_telegram_accepts(tmp_path, monkeypatch):
    """Piyasa alarmı 'bugün gönderildi' işareti Telegram kabul ettikten sonra konur; gönderilemezse sonraki turda tekrar denenir."""
    notify = importlib.import_module("radar.notify")
    monkeypatch.setattr(notify, "TG_TOKEN", "T")
    monkeypatch.setattr(notify, "TG_CHAT", "42")
    state = {"code": 500}
    orig = ref_harness.fake_post

    def post(url, *a, json=None, **k):
        if "telegram" in url:
            return ref_harness.Resp("{}", status=state["code"])
        return orig(url, *a, json=json, **k)
    monkeypatch.setattr(ref_harness, "fake_post", post)
    out = ref_harness.run(tmp_path, monkeypatch)
    assert "Bitcoin" not in (out["news"].get("alerts_sent") or {}), "Telegram 500 iken alarm 'gönderildi' sayıldı"
    state["code"] = 200
    ikinci = tmp_path / "ikinci"
    ikinci.mkdir()
    out = ref_harness.run(ikinci, monkeypatch)
    assert "Bitcoin" in out["news"]["alerts_sent"], "Telegram kabul edince alarm işaretlenmedi"


def test_health_menu_retries_transient_network_errors(monkeypatch):
    """Sağlık kontrolü: geçici ConnectionError alarm olmaz (yeniden denenir); 3 denemede de düşerse mesaj verir."""
    import os, sys
    import requests
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
    import health
    monkeypatch.setattr(health, "HEALTH_RETRY_S", 0)
    menu = [{"command": c} for c in sorted(health.MENU)]

    class R:
        def json(self):
            return {"result": menu}
    n = {"c": 0}

    def flaky(url, **k):
        n["c"] += 1
        if n["c"] == 1:
            raise requests.ConnectionError("bir kez")
        return R()
    monkeypatch.setattr(requests, "get", flaky)
    assert health.menu_problems("TOKEN") == [] and n["c"] == 2

    def down(url, **k):
        raise requests.ConnectionError("hep")
    monkeypatch.setattr(requests, "get", down)
    msg = health.menu_problems("TOKEN")
    assert len(msg) == 1 and "ConnectionError" in msg[0] and "3 deneme" in msg[0] and "TOKEN" not in msg[0]

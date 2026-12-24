import json

from radar.ai import _parse_summaries


def test_sozluk_bicimi():
    raw = json.dumps({"summaries": {"a_0": {"summary": "x"}}})
    assert _parse_summaries(raw) == [{"summary": "x", "id": "a_0"}]


def test_metin_ogesi_atlanir():
    raw = json.dumps({"summaries": ["bozuk", {"id": "a_1", "summary": "y"}]})
    assert _parse_summaries(raw) == [{"id": "a_1", "summary": "y"}]


def test_yalniz_metin_tekrar_denenir():
    assert _parse_summaries(json.dumps({"summaries": ["a", "b"]})) is None

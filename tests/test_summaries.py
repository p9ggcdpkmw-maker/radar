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


def test_farkli_bicimler_kurtarilir():
    o = [{"id": "a", "summary": "x {y}"}, {"id": "b", "summary": "z"}]
    assert _parse_summaries(json.dumps(o)) == o                          # üst düzey liste
    assert _parse_summaries(json.dumps(o[0])) == o[:1]                   # tek nesne
    assert _parse_summaries(json.dumps({"haberler": o})) == o            # başka anahtar adı
    assert _parse_summaries("```json\n" + json.dumps(o) + "\n```") == o
    assert _parse_summaries(json.dumps({"summaries": o})[:-12]) == o[:1]  # kesik cevap
    assert _parse_summaries("özür dilerim") is None and _parse_summaries('{"a": 1}') is None

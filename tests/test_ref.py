"""Bölme/yeniden düzenleme sonrası çıktı aynı mı? Güncellemek için: REF_UPDATE=1 pytest tests/test_ref.py"""
import json
import os

import ref_harness

REF = os.path.join(os.path.dirname(__file__), "ref_output.json")


def test_reference_output(tmp_path, monkeypatch):
    got = ref_harness.run(tmp_path, monkeypatch)
    if os.environ.get("REF_UPDATE") == "1":
        with open(REF, "w", encoding="utf-8") as f:
            json.dump(got, f, ensure_ascii=False, indent=1, sort_keys=True)
    with open(REF, encoding="utf-8") as f:
        ref = json.load(f)
    assert sorted(got["news"]) == sorted(ref["news"])
    assert sorted(got["news"]["meta"]) == sorted(ref["news"]["meta"])
    assert json.loads(json.dumps(got)) == ref

#!/usr/bin/env bash
# Hızlı sözdizimi + tutarlılık kontrolü. Yerelde ve ship.yml'de çalışır. Hata varsa 1 ile çıkar.
#   bash tools/check.sh
set -u
cd "$(dirname "$0")/.."
fail=0
ok(){ echo "OK   $1"; }
bad(){ echo "HATA $1"; fail=1; }

for f in *.py tools/*.py radar/*.py tests/*.py; do
  [ -e "$f" ] || continue
  python3 -m py_compile "$f" 2>/tmp/pyc.err && ok "$f" || { bad "$f"; cat /tmp/pyc.err; }
done
for f in workers/*.js; do
  node --check "$f" 2>/tmp/js.err && ok "$f" || { bad "$f"; cat /tmp/js.err; }
done
node -e "new Function(require('fs').readFileSync('app.js','utf8'))" 2>/tmp/app.err && ok "app.js" || { bad "app.js"; cat /tmp/app.err; }

# Sürüm tutarlılığı: index.html'deki style/app ?v=N ve sw.js radar-vN aynı olmalı.
python3 - <<'PY' || fail=1
import re, sys
h = open("index.html", encoding="utf-8").read(); s = open("sw.js", encoding="utf-8").read()
v = set(re.findall(r'(?:style\.css|app\.js)\?v=(\d+)', h)); w = re.findall(r"radar-v(\d+)", s)
if len(v) != 1 or not w or w[0] not in v:
    print(f"HATA sürüm uyuşmuyor: index {sorted(v)} · sw {w[:1]}"); sys.exit(1)
print(f"OK   sürüm v{w[0]}")
# index.html <div> dengesi (kaçan </div> sayfayı boş bırakabiliyor)
o, c = len(re.findall(r"<div\b", h)), len(re.findall(r"</div>", h))
if o != c:
    print(f"HATA index.html <div> {o} açık / {c} kapalı"); sys.exit(1)
print("OK   index.html div dengesi")
PY

# Canlı veri dosyası: şema ve analiz doluluğu (bozuk news.json main'e girmesin).
python3 tools/schema_check.py || fail=1

# Worker güvenlik testi (sahte KV, ağ yok): /fav /pair /scan /tg /presence
if [ -f tests/worker_security.mjs ]; then
  node tests/worker_security.mjs >/tmp/wsec.out 2>&1 && ok "tests/worker_security.mjs" || { bad "tests/worker_security.mjs"; tail -n 12 /tmp/wsec.out; }
fi

# Bot testleri (saf fonksiyonlar + referans çıktı). pytest yoksa atla.
if python3 -c "import pytest, requests, bs4, feedparser" 2>/dev/null; then
  python3 -m pytest -q -p no:warnings -p no:cacheprovider tests 2>&1 | tail -n 15
  [ "${PIPESTATUS[0]}" -eq 0 ] && ok "pytest" || bad "pytest"
else
  echo "UYARI pytest/bağımlılıklar yok, testler atlandı (pip install -r requirements.txt -r requirements-dev.txt)"
fi

[ $fail -eq 0 ] && echo "Tüm kontroller geçti." || echo "Kontroller BAŞARISIZ."
exit $fail

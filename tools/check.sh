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
# Arayüz ES modülleri (app.js + js/*.js): söz dizimi kontrolü .mjs kopyasıyla
mtmp=$(mktemp -d)
for f in app.js js/*.js; do
  [ -e "$f" ] || continue
  cp "$f" "$mtmp/x.mjs"
  node --check "$mtmp/x.mjs" 2>/tmp/app.err && ok "$f" || { bad "$f"; cat /tmp/app.err; }
done
rm -rf "$mtmp"

# Sürüm tutarlılığı: index.html'deki style/app ?v=N ve sw.js radar-vN aynı olmalı.
python3 - <<'PY' || fail=1
import re, sys
h = open("index.html", encoding="utf-8").read(); s = open("sw.js", encoding="utf-8").read()
import glob
v = set(re.findall(r'(?:style\.css|app\.js)\?v=(\d+)', h)); w = re.findall(r"radar-v(\d+)", s)
v |= set(re.findall(r"\.(?:js|css)\?v=(\d+)", s))
# Çevrimdışı ilk açılış: sayfanın yüklediği her modül/stil Service Worker kabuğunda olmalı (yönetici modülleri ve paylaşım sayfası hariç).
need = ["./app.js", "./style.css"] + ["./" + f for f in glob.glob("js/*.js") if f not in ("js/admin.js", "js/adminpage.js", "js/paylas.js")]
eksik = [n for n in need if "'" + n + "?v=" not in s]
if eksik:
    print(f"HATA sw.js SHELL listesinde eksik: {eksik}"); sys.exit(1)
for f in ["app.js"] + glob.glob("js/*.js"):
    v |= set(re.findall(r"""(?:from\s+|import\s*\(\s*|import\s+)['"][^'"]+\.js\?v=(\d+)""", open(f, encoding="utf-8").read()))
if len(v) != 1 or not w or w[0] not in v:
    print(f"HATA sürüm uyuşmuyor (index/sw/modül importları): {sorted(v)} · sw {w[:1]}"); sys.exit(1)
print(f"OK   sürüm v{w[0]}")
# index.html <div> dengesi (kaçan </div> sayfayı boş bırakabiliyor)
o, c = len(re.findall(r"<div\b", h)), len(re.findall(r"</div>", h))
if o != c:
    print(f"HATA index.html <div> {o} açık / {c} kapalı"); sys.exit(1)
print("OK   index.html div dengesi")
PY

# Canlı veri dosyası: şema ve analiz doluluğu (bozuk news.json main'e girmesin).
python3 tools/schema_check.py || fail=1

# Worker testleri (sahte KV/fetch, ağ yok): tests/worker_*.mjs
for f in tests/worker_*.mjs; do
  [ -e "$f" ] || continue
  node "$f" >/tmp/wsec.out 2>&1 && ok "$f" || { bad "$f"; tail -n 12 /tmp/wsec.out; }
done

# Bot testleri (saf fonksiyonlar + referans çıktı). pytest yoksa atla.
if python3 -c "import pytest, requests, bs4, feedparser" 2>/dev/null; then
  python3 -m pytest -q -p no:warnings -p no:cacheprovider tests 2>&1 | tail -n 15
  [ "${PIPESTATUS[0]}" -eq 0 ] && ok "pytest" || bad "pytest"
else
  echo "UYARI pytest/bağımlılıklar yok, testler atlandı (pip install -r requirements.txt -r requirements-dev.txt)"
fi

# Tarayıcı regresyon testleri (Playwright). Yoksa ya da RADAR_NO_BROWSER=1 ise atla.
if [ "${RADAR_NO_BROWSER:-0}" = "1" ]; then
  echo "UYARI tarayıcı testleri atlandı (RADAR_NO_BROWSER=1)"
elif node -e "require('playwright')" 2>/dev/null && [ -f tests/browser/run.mjs ]; then
  node tests/browser/run.mjs >/tmp/browser.out 2>&1 && ok "$(tail -n 1 /tmp/browser.out)" || { bad "tarayıcı testleri"; grep -E "^HATA|Tarayıcı testleri" /tmp/browser.out | tail -n 12; }
else
  echo "UYARI Playwright yok, tarayıcı testleri atlandı (npm i playwright && npx playwright install chromium)"
fi

[ $fail -eq 0 ] && echo "Tüm kontroller geçti." || echo "Kontroller BAŞARISIZ."
exit $fail

"""Önbellek sürümünü bir artırır: index.html (style.css?v=N, app.js?v=N), app.js + js/*.js içindeki
modül adresleri (./x.js?v=N) ve sw.js (radar-vN, kabuk listesindeki ?v=N). Modül adresi her sürümde değişir,
böylece tarayıcı eski modülü önbellekten vermez. Arayüz dosyası değişince çalıştır:  python3 tools/bump.py
"""
import glob, os, re

os.chdir(os.path.join(os.path.dirname(__file__), ".."))
h = open("index.html", encoding="utf-8").read()
s = open("sw.js", encoding="utf-8").read()
cur = max(int(x) for x in re.findall(r'(?:style\.css|app\.js)\?v=(\d+)', h) + re.findall(r"radar-v(\d+)", s))
new = cur + 1
h = re.sub(r'((?:style\.css|app\.js)\?v=)\d+', rf"\g<1>{new}", h)
s = re.sub(r"radar-v\d+", f"radar-v{new}", s)
s = re.sub(r"(\.(?:js|css)\?v=)\d+", rf"\g<1>{new}", s)
open("index.html", "w", encoding="utf-8").write(h)
open("sw.js", "w", encoding="utf-8").write(s)
if os.path.exists("admin.html"):
    a = open("admin.html", encoding="utf-8").read()
    a = re.sub(r"((?:style\.css|admin\.css|adminpage\.js)\?v=)\d+", rf"\g<1>{new}", a)
    open("admin.html", "w", encoding="utf-8").write(a)
for f in ["app.js"] + sorted(glob.glob("js/*.js")):
    t = open(f, encoding="utf-8").read()
    t2 = re.sub(r"""((?:from\s+|import\s*\(\s*|import\s+)['"][^'"]+\.js\?v=)\d+""", rf"\g<1>{new}", t)
    if t2 != t:
        open(f, "w", encoding="utf-8").write(t2)
print(f"v{cur} -> v{new}")

"""Önbellek sürümünü bir artırır: index.html (style.css?v=N, app.js?v=N) ve sw.js (radar-vN).
Arayüz dosyası değişince çalıştır:  python3 tools/bump.py
"""
import os, re

os.chdir(os.path.join(os.path.dirname(__file__), ".."))
h = open("index.html", encoding="utf-8").read()
s = open("sw.js", encoding="utf-8").read()
cur = max(int(x) for x in re.findall(r'(?:style\.css|app\.js)\?v=(\d+)', h) + re.findall(r"radar-v(\d+)", s))
new = cur + 1
h = re.sub(r'((?:style\.css|app\.js)\?v=)\d+', rf"\g<1>{new}", h)
s = re.sub(r"radar-v\d+", f"radar-v{new}", s)
open("index.html", "w", encoding="utf-8").write(h)
open("sw.js", "w", encoding="utf-8").write(s)
print(f"v{cur} -> v{new}")

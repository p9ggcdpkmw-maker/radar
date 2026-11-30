"""news.json şema/akıl kontrolü: gerekli alanlar var mı, analiz dolu mu. Hata varsa 1 ile çıkar.
  python3 tools/schema_check.py [news.json]"""
import json, sys

p = sys.argv[1] if len(sys.argv) > 1 else "news.json"
d = json.load(open(p, encoding="utf-8"))
err = []
for k in ("updated", "meta", "items", "briefings", "horoscope", "market", "crypto", "stocks", "weather", "alerts_sent"):
    if k not in d:
        err.append(f"alan yok: {k}")
if len(d.get("items") or []) < 30:
    err.append(f"haber sayısı düşük: {len(d.get('items') or [])}")
for i, it in enumerate((d.get("items") or [])[:200]):
    for k in ("title", "link", "source", "catId"):
        if not it.get(k):
            err.append(f"items[{i}] '{k}' boş"); break
b = d.get("briefings") or {}
for k in ("genel", "teknoloji", "ekonomi", "gundem"):
    if len(str(b.get(k, ""))) < 60 or str(b.get(k, "")).strip() == "Analiz yok.":
        err.append(f"analiz boş: {k}")
if len((d.get("horoscope") or {}).get("signs") or []) != 12:
    err.append("burç: 12 burç yok")
print("HATA news.json:", "; ".join(err[:6])) if err else print("OK   news.json şeması")
sys.exit(1 if err else 0)

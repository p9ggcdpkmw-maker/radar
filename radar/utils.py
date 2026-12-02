"""RADAR bot yardımcıları: metin, kaynak adı, tıklama tuzağı, atomik yazma."""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from xml.sax.saxutils import escape as _xml_escape
from radar.config import BAIT_LIMIT, BAIT_STRONG, BAIT_WEAK, SOURCE_NAMES, SOURCE_OWNER


def is_bait(title):
    t = tr_lower(title or "")
    if any(re.search(p, t) for p in BAIT_STRONG):
        return True
    caps = len(re.findall(r"\b[A-ZÇĞİÖŞÜ]{4,}\b", title or "")) >= 3
    return sum(1 for p in BAIT_WEAK if re.search(p, t)) + caps >= 2


def source_report(items):
    """Kaynak başına 7 günlük haber / tuzak sayısı. Günlük sayım news.json'da tutulur (aynı gün = son tur)."""
    today = datetime.now(timezone(timedelta(hours=3))).date().isoformat()
    try:
        with open("news.json", encoding="utf-8") as f:
            hist = json.load(f).get("source_stats") or {}
    except Exception:
        hist = {}
    day, seen = {}, set()
    for it in items:
        if it["link"] in seen:
            continue
        seen.add(it["link"])
        d = day.setdefault(it["source"], [0, 0])
        d[0] += 1
        d[1] += 1 if it.get("_bait") else 0
    hist[today] = day
    hist = {k: hist[k] for k in sorted(hist)[-7:]}
    tot = {}
    for dd in hist.values():
        for src, (n, b) in dd.items():
            t = tot.setdefault(src, [0, 0])
            t[0] += n
            t[1] += b
    rep = [{"source": src, "owner": SOURCE_OWNER.get(src, "Özel"), "n": n, "bait": b, "rate": round(b / n, 3) if n else 0,
            "flag": bool(n >= 10 and b / n > BAIT_LIMIT)} for src, (n, b) in tot.items()]
    rep.sort(key=lambda r: (r["rate"], -r["n"]))
    return hist, rep


# Tur hataları: veri kaybettiren hatalar burada sayılır, tur sonunda tek Telegram mesajıyla bildirilir.
ERRORS = {}
ERROR_DETAILS = {}  # hata anahtarı -> ayrıntı listesi (örn. sorunlu feed alan adları); mesajda tek satırda birleşir


def note_error(where, reason, log=True, detail=None):
    """Hatayı görünür yap: 'modül.fonksiyon: kısa neden' stderr'e (log=True) + tur sonu listesine. Davranışı değiştirmez.
    reason kısa ve sabit olmalı (istisna türü gibi): URL/token içermesin."""
    key = f"{where}: {reason}"
    if key not in ERRORS:
        ERROR_DETAILS.pop(key, None)
    ERRORS[key] = ERRORS.get(key, 0) + 1
    if detail and detail not in ERROR_DETAILS.setdefault(key, []):
        ERROR_DETAILS[key].append(detail)
    if log:
        print(f"  ! {key}", file=sys.stderr)


def error_summary(limit=8):
    """'ai.summarize_batch: JSON bozuk (3x)' satırları; hata yoksa boş metin."""
    def row(k, n):
        d = ERROR_DETAILS.get(k)
        s = f"{k} ({n}x)" if n > 1 else k
        return s + (" [" + ", ".join(d[:6]) + (", …" if len(d) > 6 else "") + "]" if d else "")
    rows = [row(k, n) for k, n in list(ERRORS.items())[:limit]]
    if len(ERRORS) > limit:
        rows.append(f"… +{len(ERRORS) - limit} hata türü daha")
    return "\n".join(rows)


def tr_lower(text):
    return text.replace('İ', 'i').replace('I', 'ı').lower()


def source_name(feed_url):
    """feeds.bbci.co.uk gibi alt alan adlarını atlayıp gerçek kaynağı bulur."""
    host = urlparse(feed_url).netloc.lower()
    parts = [p for p in host.split('.') if p and p not in ("www", "feeds", "rss", "m", "api")]
    for p in parts:
        if p in SOURCE_NAMES:
            return SOURCE_NAMES[p]
    return parts[0].capitalize() if parts else "Haber"


def clamp_int(val, lo, hi, default=None):
    try:
        n = int(float(val))
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, n))


def xe(value):
    """XML metnini ve atribütünü güvenli hale getirir (kontrol karakterleri dahil)."""
    s = str(value if value is not None else "")
    s = re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F]', '', s)
    return _xml_escape(s, {'"': "&quot;", "'": "&apos;"})


def write_atomic(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def _ascii_tr(t):
    return tr_lower(t).translate(str.maketrans("çğıöşüâ", "cgiosua"))

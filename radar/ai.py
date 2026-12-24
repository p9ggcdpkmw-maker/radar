"""RADAR bot AI katmanı: Groq → Gemini → Cloudflare yedekli çağrı, toplu özet, JSON temizleme. Tur durumu (AI_STATS, GROQ_KAPALI, LAST_AI_MODEL) burada tutulur; diğer modüller ai.X diye okur."""
import json
import re
import requests
import sys
import time
from bs4 import BeautifulSoup
from radar.config import AI_MODEL_CF, AI_MODEL_GEMINI, AI_MODEL_GROQ, AI_PACE, AI_TEMPERATURE, AI_TEXT_LIMIT, CF_ACCT, CF_KEY, GEMINI_KEY, GROQ_KEY
from radar.utils import clamp_int, note_error


LAST_AI_MODEL = None


def clean_json_response(text):
    """AI'nın JSON cevabını temizler; iç içe veya birden fazla JSON varsa sadece ilk geçerli nesneyi döndürür."""
    text = text.strip()
    if text.startswith("```json"): text = text[7:]
    elif text.startswith("```"): text = text[3:]
    if text.endswith("```"): text = text[:-3]
    text = text.strip()
    # İlk { ... } bloğunu bul
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if not match:
        return text
    json_str = match.group(0)
    # İç içe JSON varsa sadece ilkini al
    try:
        json.loads(json_str)
        return json_str
    except json.JSONDecodeError:
        # Geçersizse, ilk geçerli JSON nesnesini bul
        depth = 0
        for i, char in enumerate(json_str):
            if char == '{':
                depth += 1
            elif char == '}':
                depth -= 1
                if depth == 0:
                    return json_str[:i+1]
        return json_str


def extractive_summary(text, max_chars=280):
    """AI hiç yanıt vermezse: gövdenin ilk cümlelerini tarafsız özet olarak kullan."""
    t = re.sub(r"\s+", " ", (text or "")).strip()
    if len(t) < 40:
        return ""
    sentences = re.split(r"(?<=[.!?…])\s+", t)
    out = sentences[0]
    if len(sentences) > 1 and len(out) + len(sentences[1]) + 1 <= max_chars:
        out += " " + sentences[1]
    if len(out) > max_chars:
        out = out[:max_chars].rsplit(" ", 1)[0] + "…"
    return out


# ask_ai, summarize_batch ve cluster_items güncellenir. Eski kod silinmez.
import atexit


AI_STATS = {"groq": 0, "gemini": 0, "cf": 0, "bos": 0, "groq429": 0, "bekleme": 0.0, "_uyari": 0, "groq_tok": 0}
GROQ_KAPALI = False
CF_KAPALI = False


def _radar_ai_ozeti():
        print("AI özeti → Groq: {} · Gemini: {} · Cloudflare: {} · boş cevap: {} · Groq 429: {} · beklenen: {:.0f} sn · Groq token: {}".format(
        AI_STATS["groq"], AI_STATS["gemini"], AI_STATS["cf"], AI_STATS["bos"],
        AI_STATS["groq429"], AI_STATS["bekleme"], AI_STATS["groq_tok"]))


atexit.register(_radar_ai_ozeti)


def _gunluk_limit_mi(resp):
    try:
        msg = json.dumps(resp.json(), ensure_ascii=False).lower()
    except Exception:
        msg = (getattr(resp, "text", "") or "").lower()
    return ("per day" in msg) or ("tpd" in msg) or ("rpd" in msg)


def _bekleme_suresi(resp, varsayilan):
    ra = resp.headers.get("retry-after") or resp.headers.get("Retry-After")
    try:
        w = float(ra)
    except (TypeError, ValueError):
        w = float(varsayilan)
    return max(1.0, min(w, 90.0))


def ask_gemini(prompt, is_json=True, tries=1):
    """Yalnız Gemini. Yanıt yoksa boş metin (çağıran yedeğe geçer)."""
    global LAST_AI_MODEL
    if not GEMINI_KEY: return ""
    for attempt in range(tries):
        try:
            body = {"model": AI_MODEL_GEMINI, "max_tokens": 1600 if tries > 1 else 3200, "temperature": AI_TEMPERATURE,
                    "messages": [{"role": "user", "content": prompt}]}
            if is_json: body["response_format"] = {"type": "json_object"}
            resp = requests.post("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                                 headers={"Authorization": f"Bearer {GEMINI_KEY}"}, json=body, timeout=60)
            if resp.status_code == 429:
                w = _bekleme_suresi(resp, 15)
                print(f"  ! Gemini 429 (deneme {attempt + 1}/{tries}).", file=sys.stderr)
                if attempt + 1 < tries: time.sleep(w)
                continue
            resp.raise_for_status()
            LAST_AI_MODEL = AI_MODEL_GEMINI
            AI_STATS["gemini"] += 1
            return resp.json()["choices"][0]["message"]["content"] or ""
        except Exception as e:
            print(f"  ! Gemini hatası: {e}", file=sys.stderr)
            if attempt + 1 < tries: time.sleep(3)
    return ""


def ask_ai(prompt, is_json=True):
    """Groq önce; 429'da bekleyip tekrar dener, günlük kotada o tur için kapanır."""
    global LAST_AI_MODEL, GROQ_KAPALI, CF_KAPALI

    if not GROQ_KEY and not AI_STATS["_uyari"]:
        print("  ! GROQ_API_KEY tanımsız — Gemini kullanılıyor.", file=sys.stderr)
        AI_STATS["_uyari"] = 1

    if GROQ_KEY and not GROQ_KAPALI:
        for attempt in range(4):
            try:
                body = {"model": AI_MODEL_GROQ, "max_tokens": 1600, "temperature": AI_TEMPERATURE,
                        "messages": [{"role": "user", "content": prompt}], "reasoning_effort": "low"}
                if is_json: body["response_format"] = {"type": "json_object"}
                resp = requests.post("https://api.groq.com/openai/v1/chat/completions",
                                     headers={"Authorization": f"Bearer {GROQ_KEY}"}, json=body, timeout=45)
                if resp.status_code == 429:
                    AI_STATS["groq429"] += 1
                    if _gunluk_limit_mi(resp):
                        GROQ_KAPALI = True
                        try: print("  · Groq limit mesajı: " + str(resp.json().get("error", {}).get("message", ""))[:300], file=sys.stderr)
                        except Exception: pass
                        print("  ! Groq GÜNLÜK kota doldu — bu turda Groq kapatıldı, Gemini deneniyor.", file=sys.stderr)
                        break
                    w = _bekleme_suresi(resp, 12 + attempt * 10)
                    AI_STATS["bekleme"] += w
                    print(f"  ! Groq 429 (hız limiti) — {w:.0f} sn bekleniyor, tekrar denenecek ({attempt + 1}/4)", file=sys.stderr)
                    time.sleep(w)
                    continue
                resp.raise_for_status()
                LAST_AI_MODEL = AI_MODEL_GROQ
                AI_STATS["groq"] += 1
                time.sleep(AI_PACE)
                j = resp.json()
                AI_STATS["groq_tok"] += int((j.get("usage") or {}).get("total_tokens") or 0)
                return j["choices"][0]["message"]["content"]
            except Exception as e:
                print(f"  ! Groq hatası: {e}", file=sys.stderr)
                time.sleep(2)

    out = ask_gemini(prompt, is_json, tries=2)
    if out: return out
    if CF_KEY and CF_ACCT and not CF_KAPALI:
        for attempt in range(2):
            try:
                body = {"model": AI_MODEL_CF, "max_tokens": 1600,
                        "messages": [{"role": "user", "content": prompt}]}
                resp = requests.post(
                    f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCT}/ai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {CF_KEY}"}, json=body, timeout=90)
                if resp.status_code == 429:
                    time.sleep(10); continue
                if resp.status_code in (404, 410):  # model/uç nokta kalktı: bu turda tekrar deneme
                    CF_KAPALI = True
                    print(f"  ! Cloudflare {resp.status_code}: model ({AI_MODEL_CF}) kaldırılmış olabilir — bu turda kapatıldı.", file=sys.stderr)
                    break
                resp.raise_for_status()
                LAST_AI_MODEL = AI_MODEL_CF
                AI_STATS["cf"] += 1
                return resp.json()["choices"][0]["message"]["content"]
            except Exception as e:
                print(f"  ! Cloudflare hatası: {e}", file=sys.stderr)
                time.sleep(3)

    AI_STATS["bos"] += 1
    note_error("ai.ask_ai", "AI yanıt vermedi", log=False)
    print("  ! AI yanıt vermedi — bu parti özetlenemedi (sonraki turda tekrar denenecek).", file=sys.stderr)
    return ""


def _parse_summaries(raw):
    """AI cevabından özet listesini çıkarır. JSON bozuksa (kesik/eksik virgül) tam olan nesneleri tek tek kurtarır; hiçbiri yoksa None."""
    try:
        arr = json.loads(clean_json_response(raw)).get("summaries", [])
        if isinstance(arr, dict):  # model bazen {"id": {...}} sözlüğü döndürüyor
            arr = [dict(v, id=k) for k, v in arr.items() if isinstance(v, dict)]
        arr = [x for x in arr if isinstance(x, dict)]  # düz metin öğeleri tüm paketi düşürmesin
        if arr: return arr
    except Exception:
        pass
    out, depth, start, in_str, esc_ = [], 0, None, False, False
    for i, ch in enumerate(raw):
        if in_str:
            if esc_: esc_ = False
            elif ch == "\\": esc_ = True
            elif ch == '"': in_str = False
            continue
        if ch == '"': in_str = True
        elif ch == "{":
            depth += 1
            if depth == 2: start = i
        elif ch == "}":
            if depth == 2 and start is not None:
                try:
                    o = json.loads(raw[start:i + 1])
                    if isinstance(o, dict) and o.get("id"): out.append(o)
                except Exception:
                    pass
                start = None
            depth = max(0, depth - 1)
    return out or None


def summarize_batch(items, ask=None):
    """Metni olmayan haberi AI'a göndermez; içeriği kısaltarak token tasarrufu yapar."""
    if not items: return {}
    ask = ask or ask_ai
    lines, bos = [], []
    for it in items:
        content = it.get("text") or BeautifulSoup(it.get("rss_desc", ""), "html.parser").get_text()
        content = (content or "").strip()
        if len(content) < 40:
            bos.append(it["id"])
            continue
        dil = " | Dil: İngilizce" if it.get("lang") == "en" else ""
        lines.append(f"ID: {it['id']} | Başlık: {it['title']}{dil} | İçerik: {content[:AI_TEXT_LIMIT]}")
    if not lines:
        return {}
    if bos:
        print(f"  · Metni olmayan {len(bos)} haber AI'a gönderilmedi (kota tasarrufu).")

    prompt = (
        "Aşağıdaki haberleri Türkçe, 2 cümlelik tarafsız bir dille özetle. "
        "Her haber için 5 alan doldur:\n"
        "1. 'summary': tarafsız özet\n"
        "2. 'score': 1-10 önem puanı (9-10: ülkeyi ya da dünyayı etkileyen; 7-8: çok kişiyi ilgilendiren; 4-6: sıradan; 1-3: tek kişilik adli olay, magazin, yerel etkinlik, tanıtım)\n"
        "3. 'tone': 'pozitif' / 'nötr' / 'negatif'\n"
        "4. 'why_important': neden okumalıyız (1 kısa cümle)\n"
        "5. 'bias_score': 0-10 dil abartısı (0 tarafsız, 10 tık tuzağı)\n"
        "(Haberin 'Dil: İngilizce' ise ayrıca 'title_tr' alanına başlığın doğal Türkçe çevirisini yaz; Türkçe haberde bu alanı ekleme.)\n"
        "Sadece şu JSON'u ver, başka metin yazma:\n"
        '{"summaries":[{"id":"haber_id","summary":"özet","score":8,"tone":"nötr","why_important":"cümle","bias_score":3}]}\n\n'
        + "\n".join(lines)
    )
    raw = ask(prompt)
    if not raw:
        return {}
    arr = _parse_summaries(raw)
    if arr is None:  # bozuk cevap: bir kez daha sor (sağlayıcı değişebilir)
        raw = ask(prompt)
        arr = _parse_summaries(raw) if raw else None
    try:
        if arr is None: raise ValueError("özet çıkarılamadı")
        result = {}
        for item in arr:
            iid = item.get("id")
            if not iid: continue
            tone = item.get("tone")
            if tone not in ("pozitif", "nötr", "negatif"): tone = "nötr"
            result[iid] = {
                "summary": item.get("summary") or "Özet oluşturulamadı.",
                "score": clamp_int(item.get("score"), 1, 10, 5),
                "tone": tone,
                "why_important": item.get("why_important", ""),
                "bias_score": clamp_int(item.get("bias_score"), 0, 10, None),
                "title_tr": (item.get("title_tr") or "").strip(),
            }
        return result
    except Exception as e:
        print(f"JSON Ayrıştırma Hatası: {e}", file=sys.stderr)
        note_error("ai.summarize_batch", "JSON bozuk", log=False)
        return {}

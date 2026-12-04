"""Günlük sağlık kontrolü: canlı news.json'a bakar, sorun varsa Telegram'a tek mesaj atar.
Sorun yoksa sessiz kalır. Kullanım: python tools/health.py   (TELEGRAM_TOKEN / TELEGRAM_CHAT ortamdan)
"""
import json, os, sys, time
from datetime import datetime, timezone, timedelta
import requests

SITE = "https://p9ggcdpkmw-maker.github.io/radar/"
HEALTH_RETRY_S = 4


def problems(d):
    out = []
    now = datetime.now(timezone.utc)
    try:
        age = (now - datetime.fromisoformat(d["updated"])).total_seconds() / 3600
        if age > 4:
            out.append(f"Haberler {age:.1f} saattir güncellenmedi (bot çalışmıyor olabilir).")
    except Exception:
        out.append("news.json 'updated' alanı okunamadı.")
    n = len(d.get("items") or [])
    if n < 40:
        out.append(f"Haber sayısı düşük: {n} (normalde 90+).")
    h = d.get("horoscope") or {}
    today = (now + timedelta(hours=3)).date().isoformat()
    if h.get("date") != today:
        out.append(f"Burç yorumları bugünün değil ({h.get('date')}).")
    elif h.get("source") != "Milliyet":
        out.append(f"Burç kaynağı yedekte: {h.get('source')} (Milliyet okunamadı).")
    if not (d.get("briefings") or {}).get("maddeler"):
        out.append("60 saniyede gündem maddeleri yok (AI briefing başarısız olabilir).")
    if not d.get("sources"):
        out.append("Kaynak istatistiği (sources) boş.")
    m = d.get("meta") or {}
    if m.get("groq_calls", 1) == 0 and (m.get("gemini_calls", 0) or m.get("cf_calls", 0)):
        out.append("Groq kullanılamadı, özetler yedek AI ile yazıldı (kota dolmuş olabilir).")
    return out


MENU = {"yardim", "favoriler", "ezan", "deprem", "alarm", "alarmlar", "alarmsil", "ozet", "sessiz",
        "durdur", "devam", "test", "kopar", "sil"}


def menu_problems(tok):
    """BotFather menüsü (getMyCommands) beklenen komutlarla aynı mı?"""
    if not tok:
        return []
    got, err = None, None
    for attempt in range(3):  # geçici ağ hatası (zaman aşımı/bağlantı kopması) alarm olmasın: 3 deneme, aralarında 4 sn
        try:
            got = {c["command"] for c in requests.get(f"https://api.telegram.org/bot{tok}/getMyCommands", timeout=15).json().get("result", [])}
            break
        except (requests.Timeout, requests.ConnectionError) as e:
            err = e
            time.sleep(HEALTH_RETRY_S)
        except Exception as e:
            return [f"Telegram menüsü okunamadı: {type(e).__name__}"]
    if got is None:
        return [f"Telegram menüsü okunamadı: {type(err).__name__} (3 deneme)"]
    print("Telegram menüsü:", " ".join(sorted(got)) or "(boş)")
    out = []
    if MENU - got:
        out.append("Telegram menüsünde eksik komut: " + ", ".join(sorted(MENU - got)))
    if got - MENU:
        out.append("Telegram menüsünde artık olmayan komut: " + ", ".join(sorted(got - MENU)))
    return out


def main():
    try:
        d = requests.get(SITE + "news.json?t=" + str(int(time.time())), timeout=20).json()
        p = problems(d)
    except Exception as e:
        p = [f"news.json alınamadı: {type(e).__name__}"]
    p += menu_problems(os.environ.get("TELEGRAM_TOKEN"))
    if not p:
        print("Sağlık: her şey yolunda.")
        return
    msg = "🩺 RADAR sağlık kontrolü\n" + "\n".join("• " + x for x in p)
    print(msg)
    tok, chat = os.environ.get("TELEGRAM_TOKEN"), os.environ.get("TELEGRAM_CHAT")
    if tok and chat:
        requests.post(f"https://api.telegram.org/bot{tok}/sendMessage", json={"chat_id": chat, "text": msg}, timeout=15)


if __name__ == "__main__":
    main()

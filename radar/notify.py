"""RADAR bot bildirimleri: ntfy, Telegram, Buttondown. Token loglanmaz."""
from radar.config import BTDN_TOKEN
from radar.config import NTFY_TOKEN
from radar.config import TG_CHAT
from radar.config import TG_TOKEN
import requests
import sys
import time


def ntfy(topic, title, msg, tags="", priority=3):
    if not topic: return
    payload = {
        "topic": topic, "title": title, "message": msg,
        "tags": tags.split(",") if tags else [], "priority": priority
    }
    headers = {"Authorization": f"Bearer {NTFY_TOKEN}"} if NTFY_TOKEN else {}
    try:
        res = requests.post("https://ntfy.sh/", json=payload, headers=headers, timeout=10)
        if res.status_code in (401, 403) and NTFY_TOKEN:
            print(f"  ! Ntfy token reddetti ({topic}) — güvenlik nedeniyle tokensiz deneme YAPILMADI.", file=sys.stderr)
            return
        res.raise_for_status()
    except Exception as e:
        print(f"  ! Ntfy hatası ({topic}): {e}", file=sys.stderr)


def bd_send(subject, body):
    if not BTDN_TOKEN: return
    try:
        resp = requests.post("https://api.buttondown.com/v1/emails",
                             json={"subject": subject, "body": body},
                             headers={"Authorization": f"Token {BTDN_TOKEN}"}, timeout=10)
        resp.raise_for_status()
    except Exception as e:
        print(f"  ! Buttondown hatası: {e}", file=sys.stderr)


def tg_send(text, retry=2, silent=False, markup=None):
    if not TG_TOKEN or not TG_CHAT: return
    for attempt in range(retry):
        try:
            requests.post(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage",
                          json={"chat_id": TG_CHAT, "text": text[:4000],
                                "disable_web_page_preview": True,
                                "disable_notification": silent, **({"reply_markup": markup} if markup else {})}, timeout=10)
            return
        except Exception as e:
            err_msg = str(e).replace(TG_TOKEN, "***TOKEN***") if TG_TOKEN else str(e)
            print(f"  ! Telegram hatası ({attempt+1}/{retry}): {err_msg}", file=sys.stderr)
            if attempt < retry-1: time.sleep(3)

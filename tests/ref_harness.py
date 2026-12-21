"""Sabit girdiyle main()'i ağsız çalıştırır; news.json + RSS çıktısını döndürür.
Saat donuk (2026-11-30 10:00 UTC), requests.get/post sahte, time.sleep boş."""
import glob
import json
import os
import re
import sys
from datetime import datetime as _RealDT, timezone

import requests
import time

from conftest import bot

NOW = _RealDT(2026, 11, 30, 10, 0, 0, tzinfo=timezone.utc)


class FrozenDT(_RealDT):
    @classmethod
    def now(cls, tz=None):
        n = NOW.astimezone(tz) if tz else NOW.replace(tzinfo=None)
        return cls(n.year, n.month, n.day, n.hour, n.minute, n.second, n.microsecond, n.tzinfo)


class Resp:
    def __init__(self, body=b"", status=200, js=None):
        self.status_code, self.headers = status, {}
        self.ok = status < 400
        self._js = js
        self.content = body if isinstance(body, bytes) else body.encode("utf-8")
        self.text = self.content.decode("utf-8")

    def json(self):
        return self._js if self._js is not None else json.loads(self.text)

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(str(self.status_code))


def rss(prefix, titles):
    items = "".join(
        f"<item><title>{t}</title><link>https://{prefix}.example.com/h{i}</link>"
        f"<pubDate>Mon, 30 Nov 2026 0{i % 9}:1{i}:00 +0000</pubDate>"
        f"<description>&lt;p&gt;{t} hakkında kısa RSS açıklaması burada yer alıyor.&lt;/p&gt;</description></item>"
        for i, t in enumerate(titles))
    return f'<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>{items}</channel></rss>'


FEEDS = {
    "https://www.webtekno.com/rss.xml": rss("webtekno", ["Yeni telefon modeli tanıtıldı", "Yapay zeka yasası Meclis'te",
                                                         "Ünlü oyuncu kimdir, kaç yaşında?"]),
    "https://www.ntv.com.tr/son-dakika.rss": rss("ntv", ["Merkez Bankası faizi sabit tuttu", "Ege'de 4.8 büyüklüğünde deprem"]),
    "https://www.trthaber.com/sondakika.rss": rss("trthaber", ["Merkez Bankası faizi sabit tuttu!", "Kabine toplantısı sona erdi"]),
    "https://www.bloomberght.com/rss": rss("bloomberght", ["Borsa güne yükselişle başladı"]),
    "https://evrimagaci.org/rss.xml": rss("evrimagaci", ["Teleskop yeni bir gezegen görüntüledi"]),
}
GAMES = [{"status": "Active", "open_giveaway_url": "https://gp.example.com/g1", "platforms": "PC, Epic Games Store",
          "title": "Örnek Oyun (Epic Games) Giveaway", "end_date": "2026-12-05 23:59:00", "worth": "$19.99",
          "published_date": "2026-11-29 15:00:00", "image": "https://gp.example.com/i.jpg"}]
BURC = ["Koç", "Boğa", "İkizler", "Yengeç", "Aslan", "Başak", "Terazi", "Akrep", "Yay", "Oğlak", "Kova", "Balık"]


def milliyet(url):
    k = re.search(r"astroloji/([a-z]+)-burcu", url).group(1)
    kind = "haftalık" if "haftalik" in url else "aylık" if "aylik" in url else "günlük"
    return (f"<html><body><script>x=1</script><p>Aylık Yorum Genel Özellikleri {k} burcu için {kind} yorum: "
            f"bugün enerjiniz yüksek, işlerinizi planlı yürütürseniz güzel sonuçlar alırsınız. Sabırlı olun.</p>"
            f"<p>{BURC[0]} Burcu Erkeği</p></body></html>")


def article(url):
    return (f'<html><head><meta property="og:image" content="/img/{abs(hash(url)) % 1}.jpg"></head><body><article>'
            f"<p>{url} adresindeki haberin gövdesi. Bu cümle ilk cümledir ve yeterince uzundur.</p>"
            f"<p>İkinci paragraf ayrıntı verir. Üçüncü cümle burada.</p></article></body></html>")


def fake_get(url, *a, **k):
    if url in FEEDS:
        return Resp(FEEDS[url])
    if "gamerpower" in url:
        return Resp(json.dumps(GAMES))
    if "milliyet.com.tr" in url:
        return Resp(milliyet(url))
    if url.startswith("https://") and ".example.com/h" in url:
        return Resp(article(url))
    if "coingecko" in url:
        return Resp(json.dumps({"bitcoin": {"try": 3000000, "try_24h_change": 3.5},
                                "ethereum": {"try": 100000, "try_24h_change": -0.5}}))
    if "er-api" in url:
        return Resp(json.dumps({"rates": {"TRY": 34.5, "EUR": 0.92}}))
    if "open-meteo" in url:
        return Resp(json.dumps({"current": {"temperature_2m": 9.5, "weather_code": 3}}))
    raise requests.ConnectionError(f"sahte ağ: {url}")


POSTS = []


def ai_answer(prompt):
    if '"summaries"' in prompt:
        ids = re.findall(r"ID: (\S+) \|", prompt)
        return json.dumps({"summaries": [
            {"id": i, "summary": f"{i} için tarafsız özet. İkinci cümle.", "score": 9 - n, "tone": "nötr",
             "why_important": "Gündemi etkiler.", "bias_score": n} for n, i in enumerate(ids)]}, ensure_ascii=False)
    if "4 farklı alanda analiz" in prompt:
        uzun = "Bu bölüm günün haberlerinden yola çıkan, altmış karakteri aşan tarafsız bir analiz metnidir."
        return "```json\n" + json.dumps({"maddeler": ['Faiz sabit kaldı ve piyasa sakin","Ege açıklarında deprem oldu",'
                                                      '"Yeni telefon modeli tanıtıldı bugün'],
                                         "genel": uzun, "teknoloji": uzun, "ekonomi": uzun, "gundem": ""},
                                        ensure_ascii=False) + "\n```"
    return "{}"


def fake_post(url, *a, json=None, **k):
    POSTS.append(url.split("/bot")[0])
    if "groq.com" in url:
        return Resp(js={"choices": [{"message": {"content": ai_answer(json["messages"][0]["content"])}}]})
    return Resp("{}")


def run(workdir, monkeypatch):
    monkeypatch.chdir(workdir)
    os.makedirs("s", exist_ok=True)
    monkeypatch.setattr(requests, "get", fake_get)
    monkeypatch.setattr(requests, "post", fake_post)
    monkeypatch.setattr(time, "sleep", lambda s: None)
    POSTS.clear()
    bot.ERRORS.clear()
    for m in bot.mods():
        if vars(m).get("datetime") is _RealDT:
            monkeypatch.setattr(m, "datetime", FrozenDT)
    # ai durumunu sıfırla (modül hangi dosyadaysa)
    for m in bot.mods():
        if "AI_STATS" in vars(m):
            for key in m.AI_STATS:
                monkeypatch.setitem(m.AI_STATS, key, 0)
            for key, val in (("GROQ_KAPALI", False), ("LAST_AI_MODEL", None)):
                if key in vars(m):
                    monkeypatch.setattr(m, key, val)
    bot.main()
    out = {"news": json.load(open("news.json", encoding="utf-8")),
           "feeds": {f: open(f, encoding="utf-8").read() for f in sorted(glob.glob("feed*.xml"))},
           "share_pages": sorted(os.path.basename(p) for p in glob.glob("s/*.html")),
           "posts": sorted(set(POSTS))}
    return out

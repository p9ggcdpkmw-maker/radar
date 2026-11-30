"""Ortak test ayarı: ağ yok, sahte anahtar. Bot kodu fetch_and_summarize.py veya radar/ paketinde olabilir."""
import importlib
import os
import sys
import types

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault("GROQ_API_KEY", "x")
os.environ["AI_PACE_SECONDS"] = "0"
for k in ("GEMINI_API_KEY", "CF_API_TOKEN", "TELEGRAM_TOKEN", "NTFY_TOKEN", "BUTTONDOWN_TOKEN", "EVENT_CLUSTER"):
    os.environ.pop(k, None)

try:
    import trafilatura  # noqa: F401
except ImportError:  # CI/yerelde kurulu değilse sahtele
    sys.modules["trafilatura"] = types.SimpleNamespace(extract=lambda *a, **k: "")

MODULES = ["radar.pipeline", "radar.output", "radar.fetchers", "radar.clustering", "radar.ai",
           "radar.notify", "radar.utils", "radar.config", "fetch_and_summarize"]


class _Bot:
    """bot.is_bait → adı tanımlayan modüldeki nesne (bölme öncesi/sonrası aynı test)."""
    def mods(self):
        out = []
        for m in MODULES:
            try:
                out.append(importlib.import_module(m))
            except ImportError:
                pass
        return out

    def __getattr__(self, name):
        for m in self.mods():
            if name in vars(m):
                return vars(m)[name]
        raise AttributeError(name)


bot = _Bot()

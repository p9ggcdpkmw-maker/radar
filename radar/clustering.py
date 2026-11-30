"""RADAR bot kümeleme: benzer başlıkları birleştirir; EVENT_CLUSTER=1 ise AI ile olay gruplar."""
import difflib
import json
import re
import sys
from radar.ai import ask_ai, clean_json_response
from radar.config import EVENT_CLUSTER, SOURCE_OWNER
from radar.utils import note_error, tr_lower


def _ai_olay_gruplari(clusters):
    lines = [f"{i}: {c['members'][0]['title']}" for i, c in enumerate(clusters[:120])]
    prompt = (
        "Numaralı haber başlıklarında SADECE aynı somut olayı anlatanları grupla. "
        "Emin değilsen gruplama. Her grupta en az 2 numara olsun. Gruplanmayanları yazma.\n"
        'Sadece şu JSON: {"groups":[{"event":"olayın kısa adı","idx":[3,7]}]}\n\n' + "\n".join(lines)
    )
    raw = ask_ai(prompt)
    if not raw: return []
    try:
        out = []
        for g in json.loads(clean_json_response(raw)).get("groups", []):
            idx = []
            for x in g.get("idx", []):
                try: idx.append(int(x))
                except (TypeError, ValueError): pass
            if len(idx) >= 2:
                out.append({"event": str(g.get("event", ""))[:120], "idx": idx})
        return out
    except Exception as e:
        print(f"  ! Olay kümeleme atlandı: {e}", file=sys.stderr)
        note_error("clustering._ai_olay_gruplari", "JSON bozuk", log=False)
        return []


def cluster_items(all_items):
    seen, clusters = set(), []
    for it in all_items:
        if it["link"] in seen: continue
        norm = " ".join(re.sub(r'[^\w\s]', '', tr_lower(it["title"])).split())
        found = None
        for c in clusters:
            sm = difflib.SequenceMatcher(None, norm, c["norm"])
            if sm.real_quick_ratio() > 0.75 and sm.quick_ratio() > 0.75 and sm.ratio() > 0.75:
                found = c; break
        if found:
            found["members"].append(it)
        else:
            clusters.append({"norm": norm, "members": [it], "event": ""})
        seen.add(it["link"])

    n0 = len(clusters)
    if EVENT_CLUSTER and n0 > 3:
        groups = _ai_olay_gruplari(clusters)
        if groups:
            merged, used = [], set()
            for g in groups:
                idxs = [i for i in dict.fromkeys(g["idx"]) if 0 <= i < n0 and i not in used]
                if len(idxs) < 2: continue
                base = clusters[idxs[0]]
                for i in idxs[1:]:
                    base["members"].extend(clusters[i]["members"]); used.add(i)
                used.add(idxs[0]); base["event"] = g.get("event", "")
                merged.append(base)
            for i, c in enumerate(clusters):
                if i not in used: merged.append(c)
            clusters = merged
            print(f"Olay kümeleme: {n0} başlık → {len(clusters)} olay")

    final = []
    for c in clusters:
        it = c["members"][0]
        others = c["members"][1:]
        if others:
            others.sort(key=lambda x: x.get("pubDate", ""))
            it["other_sources"] = [{"source": o["source"], "link": o["link"], "pubDate": o.get("pubDate"), "title": o.get("title", ""),
                                   "owner": SOURCE_OWNER.get(o["source"], "Özel")} for o in others]
            it["event_count"] = len(c["members"])
            if c.get("event"): it["event_title"] = c["event"]
        it["owner"] = SOURCE_OWNER.get(it["source"], "Özel")
        final.append(it)
    return final

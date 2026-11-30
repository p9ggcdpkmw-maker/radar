"""Üst düzey tanımları (fonksiyon/atama/import) kaynak dosyadan radar/ modülüne KOPYALAYIP kaynaktan siler.
Kod yeniden yazılmaz; yalnız gereken import satırları eklenir. Kaynak, taşınanları hedef modülden import eder.
  python3 tools/split_move.py radar/utils.py tr_lower is_bait ... [--src fetch_and_summarize.py] [--doc "açıklama"]
Seçici: tanım adı (def/atama/import adı) ya da L:baş-son (satır aralığı, örn. atexit.register)."""
import ast
import builtins
import glob
import os
import sys


def defined(node):
    if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
        return {node.name}
    if isinstance(node, (ast.Assign, ast.AnnAssign)):
        tg = node.targets if isinstance(node, ast.Assign) else [node.target]
        return {n.id for t in tg for n in ast.walk(t) if isinstance(n, ast.Name)}
    if isinstance(node, (ast.Import, ast.ImportFrom)):
        return {(a.asname or a.name).split(".")[0] for a in node.names}
    return set()


def group_imports(stmts):
    """'from m import a' satırlarını modül başına birleştirir; radar.* en sonda."""
    plain, frm = set(), {}
    for st in stmts:
        if st.startswith("from "):
            m, names = st[5:].split(" import ")
            frm.setdefault(m, set()).update(n.strip() for n in names.split(","))
        else:
            plain.add(st)
    order = sorted(frm, key=lambda m: (m.startswith("radar"), m))
    return sorted(plain) + [f"from {m} import {', '.join(sorted(frm[m]))}" for m in order]


def main(argv):
    src, doc, sel = "fetch_and_summarize.py", None, []
    target = argv[0]
    it = iter(argv[1:])
    for a in it:
        if a == "--src": src = next(it)
        elif a == "--doc": doc = next(it)
        else: sel.append(a)
    lines = open(src, encoding="utf-8").read().split("\n")
    tree = ast.parse("\n".join(lines))
    body = tree.body
    names = {s for s in sel if not s.startswith("L:")}
    ranges = [tuple(map(int, s[2:].split("-"))) for s in sel if s.startswith("L:")]
    picked = []
    for n in body:
        d = defined(n)
        if (d & names) or any(a <= n.lineno and n.end_lineno <= b for a, b in ranges):
            if d - names and not isinstance(n, (ast.Import, ast.ImportFrom)) and not ranges:
                sys.exit(f"HATA: satır {n.lineno} başka adlar da tanımlıyor: {d - names}")
            picked.append(n)
    moved_names = set().union(*(defined(n) for n in picked)) if picked else set()
    if missing := names - moved_names:
        sys.exit(f"HATA: bulunamadı: {missing}")

    # Satır aralıkları (hemen üstteki yorum satırlarıyla birlikte)
    spans = []
    for n in picked:
        a = n.lineno - 1
        while a > 0 and lines[a - 1].lstrip().startswith("#") and not lines[a - 1].startswith("# ====="):
            a -= 1
        spans.append((a, n.end_lineno))
    code, prev = "", None
    for a, b in spans:  # kaynakta bitişik olan atamalar bitişik kalır
        sep = "" if prev is None else "\n" if prev == a else "\n\n\n"
        code += sep + "\n".join(lines[a:b]).rstrip()
        prev = b

    # Gerekli importlar: taşınan kodda okunan, yerel olmayan adlar
    mod = ast.parse(code)
    loads = {n.id for n in ast.walk(mod) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)}
    stores = {n.id for n in ast.walk(mod) if isinstance(n, ast.Name) and not isinstance(n.ctx, ast.Load)}
    stores |= {a.arg for n in ast.walk(mod) if isinstance(n, ast.arguments)
               for a in n.args + n.kwonlyargs + n.posonlyargs + [x for x in (n.vararg, n.kwarg) if x]}
    stores |= {n.name for n in ast.walk(mod) if isinstance(n, (ast.FunctionDef, ast.ExceptHandler)) and n.name}
    stores |= {(a.asname or a.name).split(".")[0] for n in ast.walk(mod) if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names}
    glob_decl = {g for n in ast.walk(mod) if isinstance(n, ast.Global) for g in n.names}
    free = (loads - stores - set(dir(builtins))) | (glob_decl - moved_names)
    free -= moved_names
    imports, radar_imp = [], {}
    src_imports = [n for n in body if isinstance(n, (ast.Import, ast.ImportFrom)) and n not in picked]
    radar_defs = {}
    for f in sorted(glob.glob("radar/*.py")):
        m = os.path.splitext(os.path.basename(f))[0]
        if f == target or m == "__init__": continue
        for n in ast.parse(open(f, encoding="utf-8").read()).body:
            if isinstance(n, (ast.Import, ast.ImportFrom)): continue
            for d in defined(n): radar_defs.setdefault(d, m)
    for name in sorted(free):
        hit = None
        for n in src_imports:
            for a in n.names:
                if (a.asname or a.name).split(".")[0] == name:
                    hit = (f"import {a.name}" + (f" as {a.asname}" if a.asname else "")) if isinstance(n, ast.Import) \
                        else f"from {n.module} import {a.name}" + (f" as {a.asname}" if a.asname else "")
        if hit:
            imports.append(hit)
        elif name in radar_defs:
            radar_imp.setdefault(radar_defs[name], []).append(name)
        else:
            sys.exit(f"HATA: '{name}' çözülemedi (henüz taşınmamış üst katman mı?)")

    # Hedefi yaz (varsa sona ekle; import başlığını birleştir)
    tmod = os.path.splitext(os.path.basename(target))[0]
    os.makedirs("radar", exist_ok=True)
    if not os.path.exists("radar/__init__.py"):
        open("radar/__init__.py", "w").close()
    head = group_imports(imports + [f"from radar.{m} import {n}" for m, v in radar_imp.items() for n in v])
    if os.path.exists(target):
        old = open(target, encoding="utf-8").read().rstrip()
        oldt = ast.parse(old)
        last_imp = max([n.end_lineno for n in oldt.body if isinstance(n, (ast.Import, ast.ImportFrom))] + [0])
        ol = old.split("\n")
        add = [h for h in head if h not in ol[:last_imp]]
        if last_imp == 0:  # docstring sonrası
            last_imp = oldt.body[0].end_lineno if oldt.body and isinstance(oldt.body[0], ast.Expr) else 0
        out = "\n".join(ol[:last_imp] + add + ol[last_imp:]) + "\n\n\n" + code + "\n"
    else:
        out = (f'"""{doc or "RADAR bot: " + tmod}"""\n' + "\n".join(head) + "\n\n\n" + code + "\n")
    open(target, "w", encoding="utf-8").write(out)

    # Kaynaktan sil, yerine import ekle
    drop = set()
    for a, b in spans: drop.update(range(a, b))
    keep = [l for i, l in enumerate(lines) if i not in drop]
    exported = sorted(d for n in picked if not isinstance(n, (ast.Import, ast.ImportFrom)) for d in defined(n))
    t2 = ast.parse("\n".join(keep))
    last = max(n.end_lineno for n in t2.body if isinstance(n, (ast.Import, ast.ImportFrom)) and n.col_offset == 0
               and n.lineno < 40)
    if exported:
        keep.insert(last, f"from radar.{tmod} import {', '.join(exported)}  # noqa: F401")
    txt = "\n".join(keep)
    while "\n\n\n\n" in txt: txt = txt.replace("\n\n\n\n", "\n\n\n")
    open(src, "w", encoding="utf-8").write(txt)
    print(f"{target}: {len(picked)} tanım taşındı ({', '.join(exported)}); import: {head}")


if __name__ == "__main__":
    main(sys.argv[1:])

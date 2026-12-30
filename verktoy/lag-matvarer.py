#!/usr/bin/env python3
"""Lager data/matvarer.json av Matvaretabellen (Mattilsynet, CC BY 4.0).

  git clone --depth 1 https://github.com/Mattilsynet/matvaretabellen-deux
  python3 verktoy/lag-matvarer.py matvaretabellen-deux

Én rad per matvare: [id, navn, kcal, protein, karbo, fett, fiber, [[porsjon, gram], ...], synonym]
Alt er per 100 g spiselig del.
"""
import json, sys, pathlib

src = pathlib.Path(sys.argv[1]) / "data"
out = pathlib.Path(__file__).resolve().parent.parent / "data" / "matvarer.json"
foods = json.load(open(src / "foodcase-food-nb.json", encoding="utf-8"))["foods"]
ptypes = {p["id"]: p["name"] for p in json.load(open(src / "foodcase-data-nb.json", encoding="utf-8"))["portiontypes"]}

def num(f, key):
    try:
        return round(float(f[key]["value"]), 1)
    except (KeyError, TypeError, ValueError):
        return None

rows, skipped = [], 0
for f in foods:
    kcal = num(f, "Energi2")
    if kcal is None:
        skipped += 1
        continue
    # «Portion» er ett objekt eller en liste av {"ref": porsjonstype, "value": gram}
    raw = f.get("Portion") or []
    raw = raw if isinstance(raw, list) else [raw]
    portions = [[ptypes[p["ref"]], float(p["value"])] for p in raw if p.get("ref") in ptypes and float(p.get("value") or 0) > 0]
    rows.append([f["id"], f["name"], round(kcal)] + [num(f, k) for k in ("Protein", "Karbo", "Fett", "Fiber")] + [portions, f.get("synonym") or ""])
rows.sort(key=lambda r: r[1].lower())
out.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n", encoding="utf-8")
print(len(rows), "matvarer,", skipped, "hoppet over,", out.stat().st_size // 1024, "kB")

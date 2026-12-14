#!/usr/bin/env python3
"""Verify the canonical asset counts: 138 base + 240 cards = 378 unique, 756 PNG (assets/1x + assets/3x)."""
import json, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent / "assets"
man = json.loads((root / "manifest.json").read_text())
assets = man["assets"]
base = [a for a in assets if a["group"] != "cards"]
cards = [a for a in assets if a["group"] == "cards"]
missing = [a["file_1x"] for a in assets if not (root / "1x" / a["file_1x"]).exists() or not (root / "3x" / a["file_1x"]).exists()]
n1 = len(list((root / "1x").rglob("*.png"))); n3 = len(list((root / "3x").rglob("*.png")))
extra = [p for p in ("manifest.json", "atlas.png", "atlas.json", "preview_sheet.png") if not (root / p).exists()]
res = {"base_models": len(base), "soldier_cards": len(cards), "unique_assets": len(assets), "png_1x": n1, "png_3x": n3, "total_png": n1 + n3, "missing": missing, "missing_extras": extra}
print(json.dumps(res))
ok = (len(base), len(cards), len(assets), n1 + n3) == (138, 240, 378, 756) and not missing and not extra
sys.exit(0 if ok else 1)

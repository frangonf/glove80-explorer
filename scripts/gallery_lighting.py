"""Extract only Sunaku's per-key underglow tables from two local device.dtsi files.

Usage: python3 scripts/gallery_lighting.py path/to/v42/device.dtsi path/to/v52/device.dtsi [--check]
Each file is available beside keymap.json at the full commit URL in the
corresponding gallery snapshot. This is a fixed-format extractor, not a C
preprocessor. It performs no downloads and never executes input code.
"""

import argparse
import hashlib
import json
import re
from pathlib import Path

GALLERY = Path(__file__).resolve().parents[1] / "src" / "gallery"
OUTPUT = GALLERY / "lightingData.json"
# SHA-256 of device.dtsi at the catalog's pinned v42-rc6 and v52 commits.
SOURCES = {
    "v42-rc6": "9ccdc36d0cdcc9bbb91570fdd35ee35f53ff33b9fb93a022adca867361313478",
    "v52": "d82c0d478973fec4fee1e131f5f0d15ac99af936617937fb8d1ef70c63469ff7",
}
LOCKS = {"sl": "scroll", "nl": "num", "cl": "caps"}


def extract(version, path, palette):
    snapshot = json.loads((GALLERY / "keymaps" / f"engrammer-{version}.json").read_text())
    source = path.read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCES[version]:
        raise ValueError(f"Expected {snapshot['source'].replace('keymap.json', 'device.dtsi')}")
    text = re.sub(r"/\*.*?\*/|//[^\n]*", "", source.decode(), flags=re.S)
    values = {name: "#" + value.upper() for name, value in
              re.findall(r"#define\s+(\w+_RGB)\s+0x([0-9a-fA-F]{6})", text)}
    colors = {key: values[value] for key, value in
              re.findall(r"#define\s+(\w+)\s+&ug\s+(\w+_RGB)", text)}
    for name, value in re.findall(r"#define\s+(\w+)\s+(\w+)[ \t]*$", text, re.M):
        if value in colors:
            colors[name] = colors[value]
    for key, color in colors.items():
        if palette.setdefault(key, color) != color:
            raise ValueError(f"Different RGB constants for {key}")
    locks = {}
    pattern = r"#define\s+(\w+)\s+&ug_(\w+)\s+(\w+_RGB)\s+(\w+_RGB)"
    for key, kind, off, on in re.findall(pattern, text):
        locks[key] = dict(lock=LOCKS[kind], off=values[off], on=values[on])
    layers = {}
    names = snapshot["layer_names"]
    for row, token in re.findall(r"bindings\s*=\s*<([^>]+)>;\s*layer-id\s*=\s*<(\w+)>", text):
        name = names[int(token)] if token.isdecimal() else token.removeprefix("LAYER_")
        keys = row.split()
        if name not in names or name in layers or len(keys) != 80 or set(keys) - colors.keys() - locks.keys():
            raise ValueError(f"Unexpected {version} underglow map for {name}")
        layers[name] = " ".join(keys)
    if len(locks) != 6 or len(layers) != 25:
        raise ValueError(f"Incomplete {version} underglow data")
    return dict(source=snapshot["source"], locks=locks, layers=layers)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", nargs=2, type=Path, metavar="device.dtsi")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    palette = {}
    versions = [extract(v, path, palette) for v, path in zip(SOURCES, args.sources)]
    earlier, later = [item["layers"] for item in versions]
    shared = {name: row for name, row in earlier.items()
              if later.get(name) == row and set(row.split()) <= palette.keys()}
    for name in shared:
        del earlier[name]
        del later[name]
    data = dict(palette=palette, shared=shared, versions=versions)
    if args.check:
        if data != json.loads(OUTPUT.read_text()):
            raise SystemExit("Gallery lighting data is stale.")
    else:
        OUTPUT.write_text(json.dumps(data, indent=2) + "\n")
    print(f"Two 25-layer lighting maps, {len(shared)} shared rows.")


if __name__ == "__main__":
    main()

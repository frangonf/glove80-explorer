"""Export the Glove80's symbolic source bindings from the local main commit.

This parser targets the modular layout in frangonf/zmk. It preserves macros
for inspection and does not compile Zephyr or read a connected keyboard.
"""

import argparse
import json
import re
import subprocess
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
BOARD = "app/boards/arm/glove80"
OUTPUT = PROJECT / "src" / "firmware.json"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def read_positions(layout, matrix, aliases):
    cells = re.findall(r"<&key_physical_attrs\s+([^>]+)>", layout)
    addresses = re.findall(r"RC\((\d+),\s*(\d+)\)", matrix)
    check(len(cells) == len(addresses) == len(set(addresses)) == 80,
          "Expected 80 physical keys and unique matrix positions")
    positions = []
    for i, (attrs, address) in enumerate(zip(cells, addresses)):
        # Glove80 column names count outwards from the split on both hands.
        row, col = map(int, address)
        hand = "LH" if col < 7 else "RH"
        column = 6 - col if col < 7 else col - 7
        key = f"C{column}R{row + 1}" if column else f"T{row + 1}"
        check(aliases[f"POS_{hand}_{key}"] == i, f"Matrix mismatch at position {i}")
        w, h, x, y, rot, rx, ry = (int(v.strip("()")) / 100 for v in attrs.split())
        positions.append(dict(id=f"{hand} {key}", x=x, y=y, w=w, h=h, rot=rot, rx=rx, ry=ry))
    return positions


def read_layers(read, aliases):
    layers = []
    includes = re.findall(r'#include\s+"(includes/layers/[^"]+)"', read("glove80.keymap"))
    for path in includes:
        src = read(path)
        for node in re.finditer(r"layer_(\w+)\s*\{\s*bindings\s*=\s*<([^>]+)>;", src):
            name, body = node.groups()
            check(aliases[f"LAYER_{name}"] == len(layers), f"Unexpected layer order at {name}")
            keys = [cell.strip() for cell in re.findall(r"&[^&]+", body)]
            check(len(keys) == 80, f"{name} has {len(keys)} bindings")
            layers.append(dict(name=name.removesuffix("_Linux"), file=f"{BOARD}/{path}",
                               line=src.count("\n", 0, node.start()) + 1, keys=keys))
    check(len(layers) == 64, f"Expected 64 layers, got {len(layers)}")
    check([layer["name"] for layer in layers[:32]] == [layer["name"] for layer in layers[32:]],
          "Mismatched macOS and Linux layer families")
    return layers


def read_key_aliases(definitions, default_layer):
    # These are chosen at build time, even when another layout is activated.
    block = re.search(
        rf"#if defined\(LAYER_{default_layer}\) && LAYER_{default_layer} == 0(.*?)#endif",
        definitions, re.S)
    check(block, f"Missing key aliases for {default_layer}")
    pairs = dict(re.findall(r"#define\s+((?:KEY|LAY)_[LR]H_\w+)\s+(\S+)", block[1]))
    check(len(pairs) == 92, f"Expected 92 position aliases for {default_layer}")
    return pairs


def read_combos(src, definitions, aliases):
    def number(token):
        return int(token) if token.isdecimal() else aliases[token]

    pattern = r"\b(combo_\w+)\s*\{([^}]+)\}"
    # Both files open /combos. The identical node paths merge in devicetree.
    duplicates = dict(re.findall(pattern, definitions))
    combos = []
    for node in re.finditer(pattern, src):
        name, body = node.groups()
        if name in duplicates:
            check(duplicates.pop(name).split() == body.split(), f"Conflicting combo {name}")
        props = dict(re.findall(r"([\w-]+)\s*=\s*<([^>]+)>;", body))
        keys = list(map(number, props["key-positions"].split()))
        layers = list(map(number, props["layers"].split()))
        check(all(0 <= k < 80 for k in keys) and all(0 <= layer < 64 for layer in layers),
              f"Invalid positions or layers for {name}")
        combos.append(dict(name=name, keys=keys, layers=layers, binding=props["bindings"].strip(),
                           ms=number(props["timeout-ms"].strip()),
                           line=src.count("\n", 0, node.start()) + 1))
    check(not duplicates and len(combos) == len({c["name"] for c in combos}) == 20,
          "Expected 20 distinct combo nodes")
    return combos


def read_rgb(src, aliases):
    palette = dict(re.findall(r"#define\s+(\w+_RGB)\s+0x([0-9a-fA-F]{6})", src))
    # Keep both lock states. Layer LEDs use raw palette values before brightness scaling.
    locks = {"cl": "caps", "sl": "scroll", "nl": "num"}
    lock_colors = {key: (locks[kind], "#" + palette[color].upper()) for key, kind, color in
                   re.findall(r"#define\s+(\w+)\s+&ug_(cl|sl|nl)\s+\w+_RGB\s+(\w+_RGB)", src)}
    colors = {key: "#" + palette[color].upper() for key, color in
              re.findall(r"#define\s+(\w+)\s+&ug\w*\s+(\w+_RGB)", src)}
    for key, target in re.findall(r"#define\s+(\w+)\s+(\w+)\s*$", src, re.M):
        if target in colors:
            colors[key] = colors[target]
            if target in lock_colors:
                lock_colors[key] = lock_colors[target]
    rgb, overrides = {}, {}
    for body, token in re.findall(r"bindings\s*=\s*<([^>]+)>;\s*layer-id\s*=\s*<(\w+)>", src):
        layer = int(token) if token.isdecimal() else aliases[token]
        check(layer not in rgb and len(body.split()) == 80, f"Invalid RGB map for {layer}")
        keys = body.split()
        rgb[layer] = [colors[key] for key in keys]
        changed = [dict(key=i, lock=lock_colors[key][0], color=lock_colors[key][1])
                   for i, key in enumerate(keys) if key in lock_colors]
        if changed:
            overrides[layer] = changed
    check(len(rgb) == 25, f"Expected 25 configured lighting maps, got {len(rgb)}")
    return dict(sorted(rgb.items())), dict(sorted(overrides.items()))


def snapshot(repo):
    def git(*args):
        return subprocess.check_output(["git", "-C", repo, *args], encoding="utf-8")

    revision = git("rev-parse", "--verify", "refs/heads/main^{commit}").strip()

    def read(path):
        source = git("show", f"{revision}:{BOARD}/{path}")
        # Preserve source line numbers while skipping comments and templates.
        return re.sub(r"/\*.*?\*/|//[^\n]*", lambda m: "\n" * m[0].count("\n"), source, flags=re.S)

    helpers = read("includes/helpers.dtsi")
    definitions = read("includes/behaviors/definitions.dtsi")
    aliases = {}
    pattern = r"#define\s+(LAYER_\w+|POS_\w+|COMBO_FIRING_DECAY)\s+(\d+)[ \t]*$"
    for name, value in re.findall(pattern, helpers + "\n" + definitions, re.M):
        # Keep the first definition before any #ifndef fallback.
        aliases.setdefault(name, int(value))
    layers = read_layers(read, aliases)
    rgb, overrides = read_rgb(read("includes/custom-nodes.dtsi"), aliases)
    return dict(
        revision=revision,
        positions=read_positions(read("glove80-layouts.dtsi"), read("glove80.dtsi"), aliases),
        layers=layers,
        aliases=read_key_aliases(definitions, layers[0]["name"]),
        combos=read_combos(read("includes/combos.dtsi"), definitions, aliases),
        rgb=rgb,
        rgbOverrides=overrides,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", nargs="?", type=Path, default=PROJECT.parent / "zmk",
                        help="Path to the firmware Git repository (default ../zmk)")
    parser.add_argument("--check", action="store_true", help="Verify without rewriting firmware.json")
    args = parser.parse_args()
    data = snapshot(args.repo)
    payload = (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_bytes() != payload:
            raise SystemExit("firmware.json is stale. Run scripts/sync.py to refresh it.")
    else:
        OUTPUT.write_bytes(payload)
    print(f"main {data['revision'][:12]} · 64 layers × 80 keys · 20 combos · 25 RGB maps")


if __name__ == "__main__":
    main()

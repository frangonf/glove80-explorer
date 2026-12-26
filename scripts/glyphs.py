"""Index the World and Emoji outputs of frangonf/zmk's main branch.

Resolve each nested mod-morph against the explicit modifiers available on
that layer. Both stacks call the same Unicode macros. The glyph is the
intended result under macOS Unicode Hex Input, not a host-independent key.
"""

import argparse
from itertools import combinations
import json
from pathlib import Path
import re
import subprocess
import unicodedata

from sync import BOARD, PROJECT, check, snapshot


def unicode_macros(source):
    macros = {}
    pattern = r"UNICODE\((\w+_macro),\s*/\* (.*?) \*/(.*?)\n  \)"
    for match in re.finditer(pattern, source, re.S):
        label, expected, body = match.groups()
        line = source.count("\n", 0, match.start()) + 1
        # The Mac keyboard recipe emits UTF-16 code units, including surrogate
        # pairs and variation selectors. Check the annotation independently.
        glyph = ""
        for seq in re.findall(r"UNICODE_SEQ_MACOS\(([^)]*)\)", body):
            check(re.fullmatch(r"(?:&kp _N[0-9A-F]\s*)+", seq), f"Invalid sequence for {label}")
            digits = "".join(re.findall(r"_N([0-9A-F])", seq))
            glyph += bytes.fromhex(digits).decode("utf-16-be")
        check(glyph and glyph == expected, f"Unexpected Unicode output for {label}")
        macros[label] = glyph, line
    return macros


def mod_morphs(source):
    morphs = {}
    pattern = r"((?:world|emoji)_\w+):\s*\w+\s*\{([^}]+)\};"
    for label, body in re.findall(pattern, source):
        normal, shifted = re.findall(r"&(\w+)", body)
        # Terminal wrappers mask some modifiers but both branches select
        # the same macro. Only the upstream nodes choose between characters.
        mods = set(re.findall(r"MOD_([LR]\w+)", body))
        check(normal == shifted or mods, f"No modifier mask for {label}")
        morphs[label] = normal, shifted, mods
    return morphs


def name_for(label, glyph):
    # Prefer familiar names when the formal Unicode name describes the
    # underlying components or monochrome glyph instead of the pictogram.
    alias = label.removeprefix("emoji_").removesuffix("_macro").replace("_", " ")
    if "skin tone" in alias or alias.startswith("person "):
        return alias
    names = {
        "zwj": "zero width joiner (ZWJ)", "astronaut": "astronaut",
        "tada": "party popper (tada)", "rofl": "rolling on the floor laughing (ROFL)",
        "theme love heart": "red heart", "theme party face": "partying face",
        "theme magic wizard": "wizard", "theme game dice": "dice",
        "theme game dart": "dart hitting target", "theme sigh fail": "facepalm",
        "face smile up": "slight smile", "face smile down": "upside-down smile",
        "left arrow": "left arrow", "right arrow": "right arrow",
        "point up": "index pointing up", "pray": "praying hands",
        "100": "100 points", "question": "question mark", "check": "check mark",
        "sunny": "sunny", "mostly sunny": "mostly sunny",
        "mostly cloudy": "mostly cloudy", "partly cloudy": "partly cloudy",
    }
    return names.get(alias, unicodedata.name(glyph.strip("\ufe0f")[0]).lower())


def glyphs(source, keys, layer):
    macros = unicode_macros(source)
    morphs = mod_morphs(source)
    available = [b[4:].replace("CTRL", "CTL").replace("SHFT", "SFT")
                 for b in keys if b.startswith("&sk ")]
    for key, binding in enumerate(keys):
        if not binding.startswith(("&world_", "&emoji_")) or binding.endswith("_preset"):
            continue
        # Visit subsets in increasing size so each key/glyph pair gets a
        # shortest recipe even when multiple modifier masks reach it.
        seen = set()
        for size in range(len(available) + 1):
            for mods in combinations(available, size):
                label = binding[1:]
                path = set()
                while label in morphs:
                    check(label not in path, f"Mod-morph cycle at {label}")
                    path.add(label)
                    normal, shifted, mask = morphs[label]
                    label = normal if mask.isdisjoint(mods) else shifted
                glyph, line = macros[label]
                if glyph not in seen:
                    seen.add(glyph)
                    yield dict(key=key, layer=layer, mods=mods, glyph=glyph,
                               name=name_for(label, glyph), line=line)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", nargs="?", type=Path, default=PROJECT.parent / "zmk")
    repo = parser.parse_args().repo
    firmware = snapshot(repo)

    def read(name):
        path = f"{firmware['revision']}:{BOARD}/includes/behaviors/{name}.dtsi"
        return subprocess.check_output(["git", "-C", repo, "show", path], encoding="utf-8")

    definitions = read("definitions")
    check(re.search(r"^#define OPERATING_SYSTEM 'M'", definitions, re.M)
          and not re.search(r"^\s*#define WORLD_USE_COMPOSE\b", definitions, re.M),
          "Review Unicode transport before regenerating")
    rows = []
    for layer, name in [(19, "emoji"), (20, "world-characters")]:
        keys = firmware["layers"][layer]["keys"]
        linux = firmware["layers"][layer + 32]["keys"]
        check(keys == [k.removesuffix("_Linux") for k in linux], f"Stack mismatch on {name}")
        source = read(name)
        if layer == 19:
            presets = re.findall(r"^\s*#define EMOJI_\w+_PRESET '(.)'", source, re.M)
            check(presets == ["N"] * 3, "Review non-neutral Emoji presets")
        rows.extend(glyphs(source, keys, layer))

    output = PROJECT / "src" / "glyphs.json"
    lines = [json.dumps(row, ensure_ascii=False) for row in rows]
    output.write_text("[\n  " + ",\n  ".join(lines) + "\n]\n", encoding="utf-8")
    print(f"Indexed {len(rows)} Unicode recipes from {firmware['revision'][:12]}")


if __name__ == "__main__":
    main()

# Explorer reference

[Glove80 Explorer](../README.md) / Reference

## Layouts and views

| Feature                                             | Bundled layout                                            | Imported layout                                          |
| --------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------- |
| 2D and 3D views, key positions, tap and hold labels | Yes                                                       | Yes                                                      |
| Search                                              | Bindings, layers, combos, guided shortcuts and characters | Layer names, bindings, position labels and parsed combos |
| Colors                                              | Firmware RGB maps with locks off                          | Editor background colors when present in JSON            |
| Combos                                              | Chord positions, layer scope and timing slider            | Parsed positions, layer scope and timeout                |
| Operating systems                                   | macOS and Linux, including Compare                        | Layers in the file’s own order                           |
| Printing                                            | Layer, active combos and pinned guides                    | Current layer diagram                                    |
| Source                                              | Revision-specific firmware links                          | Binding text in the inspector                            |

The 3D view requires WebGL 2. If the context is unavailable or lost, the Explorer displays the interactive 2D board. The 3D camera menu offers **Perspective**, **Top**, **Profile**, **Rear** and **Underside**.

## Controls and symbols

| Input or mark                     | Meaning                                                                  |
| --------------------------------- | ------------------------------------------------------------------------ |
| `/`, Ctrl+K or Cmd+K              | Focus search                                                             |
| Up / Down, Enter in search        | Select a result and open it                                              |
| Tab, then arrow keys on the board | Focus the board and move between visible keys                            |
| Enter on a key                    | Inspect the binding or advance the current guide                         |
| Escape                            | Dismiss search, a dialog or the current selection                        |
| Large legend / smaller legend     | Tap action / hold action                                                 |
| Purple / mint during a guide      | Current action / key still held                                          |
| Dot                               | Inherited binding, or a difference marker in Compare                     |
| `×`                               | Blocked position (`&none`)                                               |
| `LH C1R4`                         | Left hand, column 1 counting from the split, row 4 counting from the top |
| `RH T5`                           | Right hand, thumb position 5                                             |

Physical positions use the firmware’s zero-based order, 0 to 79. **Key positions** switches between legends and physical IDs. A key’s ID stays fixed when its binding changes.

## Bundled layer numbers

> [!NOTE]
> The [bundled snapshot](../src/firmware.json) comes from [frangonf/zmk at `e6f483a9`](https://github.com/frangonf/zmk/tree/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80). It contains 5,120 bindings, 20 distinct combos and 25 lighting maps. The [character index](../src/glyphs.json) contains 214 recipes. Some characters have more than one recipe.

| macOS | Linux | Layers in numeric order                                        |
| ----- | ----- | -------------------------------------------------------------- |
| 0–6   | 32–38 | QWERTY, Enthium, Engrammer, Engram, Dvorak, Colemak, ColemakDH |
| 7     | 39    | Typing                                                         |
| 8–11  | 40–43 | LeftPinky, LeftRingy, LeftMiddy, LeftIndex                     |
| 12–15 | 44–47 | RightPinky, RightRingy, RightMiddy, RightIndex                 |
| 16–18 | 48–50 | Cursor, Number, Function                                       |
| 19–22 | 51–54 | Emoji, World, Symbol, System                                   |
| 23–27 | 55–59 | Mouse, MouseFine, MouseSlow, MouseFast, MouseWarp              |
| 28–31 | 60–63 | Gaming, Factory, Lower, Magic                                  |

MouseFine, MouseSlow, MouseFast and MouseWarp preview speeds of 1/16×, 1/4×, 4× and 12× respectively. RGB maps exist for layer 0 and layers 7 through 30. The Explorer shows a message when the selected layer has no map.

## Import formats and limits

| Input             | Reader behavior                                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MoErgo JSON       | Reads the layers array, nested parameters, layer names, editor combos, labels, descriptions and RGB background colors. The optional keyboard field must identify Glove80.                                     |
| ZMK source        | Accepts `.keymap`, `.dtsi`, `.dts`, `.overlay` and `.h` files. Resolves local includes and a subset of preprocessor directives. Recognizes common helpers such as `ZMK_LAYER`, `GLV80_LAYER` and `ZMK_COMBO`. |
| Compiled firmware | `.uf2` files cannot be imported.                                                                                                                                                                              |

- A layout must have 1 to 64 layers of exactly 80 bindings each. The readers accept up to 1,024 combos.
- File selection accepts up to 150 source files totaling 8 MiB. The [worker](../src/import.worker.ts) has a ten-second parsing deadline.
- Hold previews on imported keys use 200 ms. Custom bindings can appear as source labels. The reader does not evaluate arbitrary behavior code, fetch build dependencies or run Zephyr.
- The [JSON reader](../src/parseMoergo.ts) ignores embedded device-tree definitions. The [ZMK reader](../src/parseZmk.ts) can skip unresolved combos. Check the import notes for omissions.

## Links and storage

Append one of these query strings to the site’s base URL. Layer and base numbers in URLs are relative to the selected OS. For Linux, add 32 to the URL layer number to get the firmware layer.

| Query                              | Initial view                                |
| ---------------------------------- | ------------------------------------------- |
| `?action=previous-tab`             | Ctrl+Shift+Tab guide                        |
| `?view=combos&combo=12`            | Left thumb Caps Word combo in this snapshot |
| `?os=linux&layer=31`               | Linux Magic, firmware layer 63              |
| `?view=compare&layer=16&key=39`    | Copy on Cursor at `LH C1R4`                 |
| `?model=3d&camera=profile&rests=1` | Side profile with palm rests                |
| `?model=3d&explode=1`              | Exploded keyboard                           |

The browser stores theme, hold-label preference and built-in pin IDs in local storage when available. Imported file contents stay in memory and disappear on close or reload. The clipboard receives the current URL when you choose **Copy link**. Source and help links open external sites.

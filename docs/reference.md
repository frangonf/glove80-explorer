# Explorer reference

[Glove80 Explorer](../README.md) / Reference

## Layouts and views

| Feature                                             | Bundled layout                                            | Imported layout                                                                                                                          |
| --------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 2D and 3D views, key positions, tap and hold labels | Yes                                                       | Yes                                                                                                                                      |
| Search                                              | Bindings, layers, combos, guided shortcuts and characters | Layer names, bindings, position labels and parsed combos                                                                                 |
| Colors                                              | Five LED modes, lock states and Magic status              | Editor colors for JSON, global effects and a sample status display. Only the two pinned Sunaku maps add layer indicators in the gallery. |
| Combos                                              | Chord positions, layer scope and timing slider            | Parsed positions, layer scope and timeout                                                                                                |
| Operating systems                                   | macOS and Linux, including Compare                        | Layers in the file’s own order                                                                                                           |
| Printing                                            | Layer, active combos and pinned guides                    | Current layer diagram                                                                                                                    |
| Live keys                                           | Matches events to visible bindings, with base fallback    | Same, using parsed outputs behind editor labels                                                                                          |
| Practice, simulation and text playback              | Yes                                                       | Available on the bundled layout only                                                                                                     |
| Revisions                                           | Current snapshot and a verified historical example        | Compare two source files, snapshots or gallery entries                                                                                   |
| Source                                              | Revision-specific firmware links                          | Binding text in the inspector                                                                                                            |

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

## Live keys and playback

Live keys start enabled on the standalone keyboard. They ignore editable fields, open dialogs, composition events and background tabs. **Test keys** captures ordinary keys while its button has focus. Tab moves focus out and Escape ends the test. System and browser shortcuts can still run.

| Display                | Interpretation                                                               |
| ---------------------- | ---------------------------------------------------------------------------- |
| Purple                 | A direct match on the visible layout, or the next guided action              |
| Amber and **possible** | Multiple candidates, an inferred hold, a tentative output or a base fallback |
| **No matching key**    | The event reached this page and no supported binding matched                 |
| No change              | The event might have been consumed before it reached the browser             |

Most highlights remain for 145 ms after release. Releasing Meta (Command on macOS) or switching away from the window clears all highlights immediately. A 15-second timeout clears keys whose release event never arrived. Only unique direct matches count during practice. The simulator replays on-screen presses and releases independently of live input.

- **Write** accepts 100,000 UTF-16 code units. A missing character gets a skipped step. Playback speeds range from 0.25× to 4×.
- **Analyze** accepts a UTF-8 sample file up to 1 MiB. Travel is measured in key pitches on the flat plan. Presses include modifiers and layer holds.
- **Practice** groups results by OS and base. It shows the last 35 days and schedules reviews at intervals up to 60 days.
- **3D settings** offers up to 20° of tenting and 160 mm of extra split. **Layer stack** shows up to three layers at a time. Hands and finger assignments are illustrative.
- **Revisions** matches layers by index and combos by name. It compares binding strings and combo timeouts. Its historical example is available only while the bundled revision matches the verified changes.

## LED modes and timing

The [Glove80 configuration](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80/glove80_lh_defconfig#L67-L93) starts with LEDs off. Fresh settings are Swirl, hue 285°, saturation 75%, brightness 16% and speed 3. The [firmware effect code](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/src/rgb_underglow.c#L169-L229) determines which controls affect the visible light.

| Effect   | Controls used                     | Color source                                     |
| -------- | --------------------------------- | ------------------------------------------------ |
| Solid    | Hue, saturation, brightness       | One color for both halves                        |
| Breathe  | Hue, saturation, speed            | The animation sets brightness                    |
| Spectrum | Saturation, brightness, speed     | Hue advances across the whole board              |
| Swirl    | Saturation, brightness, speed     | Each 40-pixel strip follows its own wiring order |
| Layer    | Brightness, simulated lock states | Fixed colors from the selected layer’s LED map   |

The [RGB keys](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80/includes/layers/function-layers.dtsi#L71-L73) change hue by 10° with wraparound, saturation by 10 points, brightness by 4 points and speed by 1 from 1 to 5. The sliders allow finer adjustments. Solid, Spectrum and Swirl map 0–100% brightness to 4–80% output. **Off** cuts the underglow. Layer multiplies each 8-bit channel by the brightness setting and divides by 255, rounding down.

The animation uses 25 ms ticks, as when turning on lighting in this fork. Your browser can display fewer frames. Screen brightness, keycap translucency and the light cast across the plate are visual approximations. The simulation assumes normal battery power. It does not read hardware, saved firmware settings, Bluetooth connections or live lock states.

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
- File selection accepts up to 150 source files totaling 8 MiB. The [import dialog](../src/ImportDialog.tsx) stops the [parser worker](../src/import.worker.ts) after ten seconds.
- Hold previews on imported keys use 200 ms. Custom bindings can appear as source labels. The reader does not evaluate arbitrary behavior code, fetch build dependencies or run Zephyr.
- The [JSON reader](../src/parseMoergo.ts) ignores embedded device-tree definitions. The [ZMK reader](../src/parseZmk.ts) can skip unresolved combos. Check the import notes for omissions.

## Links and storage

Append one of these query strings to the [public Explorer URL](https://glove80.frangonf.com/) or your own site’s base URL. For the bundled layout, layer and base numbers in URLs are relative to the selected OS. For Linux, add 32 to the URL layer number to get the firmware layer.

| Query                                              | Initial view                                          |
| -------------------------------------------------- | ----------------------------------------------------- |
| `?action=previous-tab`                             | Ctrl+Shift+Tab guide                                  |
| `?view=combos&combo=12`                            | Left thumb Caps Word combo in this snapshot           |
| `?os=linux&layer=31`                               | Linux Magic, firmware layer 63                        |
| `?view=compare&layer=16&key=39`                    | Copy on Cursor at `LH C1R4`                           |
| `?model=2d`                                        | Flat keyboard instead of the default 3D view          |
| `?body=black`                                      | Black body in either 2D or 3D                         |
| `?model=3d&camera=profile&rests=1`                 | Side profile with palm rests                          |
| `?model=3d&rgb=swirl&brightness=84&saturation=100` | Animated LEDs at 84% brightness                       |
| `?model=3d&rgb=layer&caps=1`                       | Base indicator map with Caps Lock on                  |
| `?model=3d&explode=1`                              | Exploded keyboard                                     |
| `?model=3d&hands=1&follow=1&action=previous-tab`   | Follow the active positions in 3D                     |
| `?tool=write`, `?tool=practice`, `?tool=analyze`   | Text playback, daily drills or effort comparison      |
| `?tool=simulate`, `?tool=graph`, `?tool=history`   | Gesture timeline, layer graph or revision comparison  |
| `?tool=gallery`                                    | Four bundled example layouts                          |
| `?embed=1&action=previous-tab`                     | Compact board with a guide and a link to the full app |

The header theme toggle offers **System**, **Light** and **Dark**. System follows changes to your device appearance. The keyboard body and keycap colors are independent of the page theme.

The browser stores theme, hold-label preference, built-in pin IDs and practice results locally when available. Practice saves gesture IDs, due dates, intervals, counts and timing totals. Live input has no keystroke history. Imported files, text samples and simulation traces stay in memory. Ordinary links contain view settings and built-in selections. Opening a local file does not add its contents to the address.

**Share layout** creates a [snapshot](how-to.md#share-a-layout-snapshot) in the URL fragment (`#layout=v1.…`). The fragment contains raw DEFLATE-compressed UTF-8 JSON encoded as base64url. The browser excludes it from HTTP requests, but it can appear in history, copied links and published HTML. Snapshot links use absolute layer numbers from 0 to 63. The optional `path` lists lower layers used for transparent keys.

Explorer accepts at most 64 KiB of encoded payload and 2 MiB of expanded JSON, with 1–64 layers of 80 bindings and up to 1,024 combos. Downloaded JSON uses the same schema with `glove80Snapshot` set to 1. Both formats are validated in the import worker. **Copy link**, **Copy share link** and **Copy HTML** write to the clipboard. Source links open external sites.

The production service worker caches a versioned list of published files under the site path. It excludes user files and query strings from the cache. Installation requires a secure context and browser support. An embedded board skips registration and live input.

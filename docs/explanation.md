# How the layout and model work

[Glove80 Explorer](../README.md) / Explanation

## Where the layout came from

[Sunaku’s Glorious Engrammer](https://github.com/sunaku/glove80-keymaps) is the base and inspiration for Fran’s Glove80 setup. The name can be misleading if you first see QWERTY on the board. Glorious Engrammer supplies a whole keymap, including the thumb clusters, tap and hold behaviors, home-row modifiers and combo patterns. QWERTY is one choice for the letter positions.

The [original import](https://github.com/frangonf/zmk/commit/1e3b77c4c2b512618dd847bcfd0974039c5c17e3) identifies [v42-rc6](https://github.com/sunaku/glove80-keymaps/tree/v42-rc6) as the starting point. The fork still [credits Sunaku in its definitions](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80/includes/behaviors/definitions.dtsi#L116-L117). Sunaku’s design also draws on [urob’s ZMK helpers](https://github.com/urob/zmk-helpers).

Fran split the keymap into [layer and behavior files](https://github.com/frangonf/zmk/tree/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80/includes) and added a second set of layers for Linux. [Building a 64-Layer ZMK Glove80 Layout](https://frangonf.com/blog/building-a-64-layer-zmk-glove80-layout/) describes those decisions. The Explorer follows the fork’s own snapshot, so changes in later Glorious Engrammer releases won’t automatically appear here.

## How the fork crossed the 32-layer limit

A layer mask records which layers are active. Each layer needs one bit. A 32-bit mask has room for layer 0 through layer 31. The second QWERTY base occupies layer 32, so activating it already requires a 33rd bit.

| Change                                                                                                                                                                 | What it contributed                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Upstream ZMK PR #2846](https://github.com/zmkfirmware/zmk/pull/2846)                                                                                                  | Proposed a 64-bit layer mask and updates to the operations that set individual bits. This draft closed without merging.                                                                                       |
| [Initial adaptation](https://github.com/frangonf/zmk/commit/655e4aa37c975c2452e55c172ce8574920343851) and [frangonf/zmk PR #1](https://github.com/frangonf/zmk/pull/1) | Brought the approach to the Glove80 fork and fixed remaining 32-bit operations, including [combo masks and input overrides](https://github.com/frangonf/zmk/commit/f917673784dc41470040a4fcabaa983fb42021b4). |
| [frangonf/zmk PR #5](https://github.com/frangonf/zmk/pull/5)                                                                                                           | Filled layers 32 through 63 with the Linux layouts and their own home-row modifiers.                                                                                                                          |
| [PR #6](https://github.com/frangonf/zmk/pull/6) and [PR #7](https://github.com/frangonf/zmk/pull/7)                                                                    | Refined Linux mouse speeds and shortcuts, then corrected which finger layers activate during two-handed modifier combinations.                                                                                |

In the bundled revision, [the layer-state type](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/include/zmk/keymap.h#L38) is `uint64_t`. [The update code](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/src/keymap.c#L142-L180) selects the 32-bit half containing the bit it needs to change. Updating one half this way does not make an arbitrary 64-bit write atomic.

The Explorer keeps an ordered list of layer numbers. This avoids JavaScript’s 32-bit integer bitwise operations. Selecting Linux Magic therefore preserves layer 63 as a distinct layer from macOS Magic at 31.

## Why one position can show several actions

Consider the **G** position, `LH C1R4`. On QWERTY a tap produces G. Hold Backspace and the board switches to Cursor. That same position now sends Copy, which the two OS stacks bind to different shortcuts. Compare lines up the two bindings by physical position, even when the displayed text differs.

The [layer model](../src/model.ts) checks active layers from the highest number down. A transparent binding (`&trans`) continues the search. A blocked binding (`&none`) stops it. MouseFine illustrates why the distinction matters. It changes speed while inheriting pointer directions from Mouse.

A combo has its own layer list and time window. The [combo definitions](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/boards/arm/glove80/includes/combos.dtsi) live outside the layer files. The Explorer reads both sources so the Caps Word chord is discoverable even though neither participating thumb key says “Caps Word”. The [timing check](https://github.com/frangonf/zmk/blob/e6f483a94a8122d47837ab9bb0f6c63d72e62731/app/src/combo.c#L237) excludes the exact timeout.

## Why a character can depend on the host

The [character indexer](../scripts/glyphs.py) follows World and Emoji modifier choices, decodes the Unicode sequences and checks the result against the firmware annotations. This lets a search for `€` find the specific modifier and physical key required.

Both OS stacks in this snapshot use Option plus hexadecimal digits for those sequences. A compatible input method, such as Unicode Hex Input on macOS, turns them into characters. Switching to the Linux preview changes the layer selection. It cannot change how the computer interprets the sequence.

## What Live keys can observe

A Glove80 decides which binding to send before the browser sees an event. In **Previous tab**, the keyboard can send Ctrl, Shift and Tab while keeping the Backspace hold and the Cursor layer change internal. A conventional keyboard can send the same three key events through a different gesture. The browser has no reliable way to recover that physical sequence.

[KeyboardEvent.code](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code) describes the key reported to the computer. [KeyboardEvent.key](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key) reflects the host layout and modifiers. The [matcher](../src/live/match.ts) checks these against the displayed bindings, including modifier shortcuts. It keeps tied positions visible in amber. For example, Shift+9 and a key programmed to send a left parenthesis can look identical. When a label in a MoErgo export says “Work”, the matcher still uses its underlying binding.

**Simulate** starts with known positions on the on-screen board. That makes a timeline possible. The [simulator](../src/sim/engine.ts) estimates layer holds, opposite-hand decisions, tap dances and sticky modifiers. It cannot run arbitrary custom behavior code. **Layer graph** follows recognized transitions without evaluating timing, so a displayed path can depend on additional conditions in the firmware.

## Why the LEDs are simulated

When you press a brightness key on the Glove80, the firmware updates the LED strips itself. The browser receives no keystroke that tells it the new brightness. You can press the same key on the on-screen board to see its effect. [Live keys](how-to.md) and the [LED simulator](how-to.md#simulate-the-leds) work independently.

Each half has its own strip of 40 LEDs. The [lighting engine](../src/lighting/engine.ts) follows their wiring order, which is why Swirl begins at the thumbs on both halves. It calculates RGB values before the renderer brightens dim colors for the screen and simulates light spilling across the case. The visible glow depends on your display.

In Layer mode, colors come from the firmware’s per-key tables. Sunaku’s [v42-rc6](https://github.com/sunaku/glove80-keymaps/blob/22489db99bcb5d643519402caeeff3d8db767a72/device.dtsi) and [v52](https://github.com/sunaku/glove80-keymaps/blob/7d8c0076308c5649614317fd8c6b53b800c46719/device.dtsi) gallery layouts include their own tables. A background color in a MoErgo JSON export describes how a key looks in the editor. It doesn’t tell the Explorer what the physical LED does.

## How close the 3D model is to the keyboard

The [2D board](../src/Board.tsx) starts with the firmware’s key positions and rotation pivots, with extra space between the halves. Both views use the same [case outline and column stagger](../src/casePlan.ts). The SVG keeps the rows evenly spaced for readability. The [3D model](../src/replica/geometry.ts) keeps those physical IDs and fits the finger rows and thumb keys to reconstructed surfaces. That shared identity lets a guide highlight the same switch in both views.

![The exploded view separates white keycaps, red switch stems and the two case halves.](exploded.jpg)

[MoErgo’s specifications](https://www.moergo.com/pages/glove80-technical-specification) give the assembled size. The [geometry tests](../src/replica/geometry.test.ts) measure the case and keycap meshes in their resting positions. Rounded to the nearest millimeter, the model spans 372 mm, stands 60 mm tall and measures 168 mm deep without palm rests or 206 mm with them. The lowest key surface is 20 mm above the desk.

The [mounting drawing](https://docs.moergo.com/glove80-user-guide/appendix-custom-mounting/#leg-stud-positions) gives three stud pairs per half. The pairs span 101, 140 and 101 mm at offsets of 0, 89 and 164.75 mm. The tests check these offsets separately from the overall dimensions.

The [published STEP template](https://docs.moergo.com/glove80-user-guide/appendix-more-customizations/) covers an accessory sidecar. The model uses an estimated 19.1 mm key pitch and [product photos](https://docs.moergo.com/glove80-user-guide/whats-in-the-box/) for the keywell curves, shell, switches and hardware details. Use the manufacturer’s drawings for fabrication. The Explorer is a visual guide and has not been validated against a physical keyboard.

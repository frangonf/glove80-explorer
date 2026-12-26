# Glove80 Explorer

Find a shortcut in a Glove80 keymap and see which keys to hold, tap and release.

[Open Glove80 Explorer](https://frangonf.github.io/glove80-explorer/) · [Try a shortcut](https://frangonf.github.io/glove80-explorer/?action=previous-tab) · [See the LEDs in 3D](https://frangonf.github.io/glove80-explorer/?model=3d&rgb=swirl&brightness=84&saturation=100)

## Overview

Search for `€`, `Ctrl+Shift+Tab` or `Caps Word`. Follow the highlighted keys on the [2D board](docs/euro.jpg) or rotate the [3D model](docs/glove80.jpg). Pin the gestures you want to remember and print them alongside a layer diagram.

The bundled layout is [Fran’s 64-layer ZMK setup](https://frangonf.com/blog/building-a-64-layer-zmk-glove80-layout/). [Sunaku’s Glorious Engrammer](https://github.com/sunaku/glove80-keymaps) is its base and inspiration. The [firmware fork](https://github.com/frangonf/zmk) has 32 layers for macOS and 32 for Linux. The [firmware history](docs/explanation.md#how-the-fork-crossed-the-32-layer-limit) traces the design from [upstream ZMK PR #2846](https://github.com/zmkfirmware/zmk/pull/2846) through [64-layer support in the fork](https://github.com/frangonf/zmk/pull/1) and [the Linux layers](https://github.com/frangonf/zmk/pull/5).

You can also open your own [MoErgo Layout Editor export](https://docs.moergo.com/layout-editor-guide/advanced-usage-export-import/) or ZMK source. The browser reads the files locally. You can explore either layout without connecting a keyboard or signing in.

Type with **Live keys** on to see the positions that match the browser’s key events. Amber means the match is uncertain. Open **Tools** to play a sentence, practice gestures, compare layouts or replay a layer change. A [production build](docs/maintaining.md#serve-a-static-build) can work offline after the first visit.

![A translucent left thumb holds Backspace in the Previous tab guide, revealing the Cursor layer on the 3D board](docs/hands.png)

## Contents

[Overview](#overview) · [Install](#install) · [Try a shortcut](#try-a-shortcut) · [Documentation](#documentation) · [Feedback](#feedback) · [License and credits](#license-and-credits)

## Install

To use the [hosted Explorer](https://frangonf.github.io/glove80-explorer/), open it in your browser and [try a shortcut](#try-a-shortcut).

To run a local copy, install [mise](https://mise.jdx.dev/), open the project directory and review [mise.toml](mise.toml). The first two commands trust the project configuration and install the pinned [Node.js](https://nodejs.org/), [pnpm](https://pnpm.io/) and workflow tools. Setup installs dependencies in `node_modules/`.

```sh
mise trust
mise install --locked
mise run setup
mise run dev
```

Open the local URL printed by [Vite](https://vite.dev/). Keep the terminal open while you explore. Press Ctrl+C to stop the server.

> [!NOTE]
> Tested with Node.js 26.15.1 and pnpm 12.30.1. You only need the firmware checkout to [refresh the bundled layout](docs/maintaining.md#refresh-the-bundled-layout).

## Try a shortcut

1. In the [Explorer](https://frangonf.github.io/glove80-explorer/), press `/`, type `Ctrl+Shift+Tab` and press Enter.
2. Select **Play** in **Previous tab**. Watch Backspace open Cursor, then watch the A and U positions change to Ctrl and Shift+Tab.
3. Select **Replay** or click a numbered step to inspect it. Use **Pin to cheat sheet** to keep the instructions.

For a second example, choose **Tools** → **Write**. Paste `¡Hola Fran! ¿Cuánto cuesta? 42€ 🚀` and select **Play**. Choose **3D settings** → **Show hands** in the 3D view to follow each reach.

Return to **Explore** with tools and guides closed. In **3D**, select **LEDs** to [simulate the keyboard lighting](docs/how-to.md#simulate-the-leds). Try **Solid** to adjust the hue or **Layer** to see how the colors change when you hold Backspace.

Choose **Tools** → **Gallery** for MoErgo’s default layout, two Glorious Engrammer releases and a QWERTY combo example. To try the file reader, choose **Import** → **Try example**. The four-layer sample opens in the same tab.

## Documentation

| If you want to…                                           | Start here                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| Learn how to read a gesture                               | [Tutorial · Find the euro sign](docs/tutorial.md)                  |
| Open your own keymap, compare shortcuts or print a guide  | [How-to guides · Use the Explorer](docs/how-to.md)                 |
| Run tests, refresh the snapshot or serve the static build | [How-to guides · Maintain the project](docs/maintaining.md)        |
| Deploy to Pages and review automated firmware updates     | [How-to guides · Publish and refresh](docs/automation.md)          |
| Look up layer numbers, controls, links and import limits  | [Reference · Explorer behavior](docs/reference.md)                 |
| Understand the two OS stacks and the 3D reconstruction    | [Explanation · How the layout and model work](docs/explanation.md) |

## Feedback

[Open an issue](https://github.com/frangonf/glove80-explorer/issues) for a bug or feature request. Include the layout, layer and steps to reproduce it. Remove personal data and private macros from any examples. Only collaborators can open pull requests.

For security problems, [send a private report](SECURITY.md).

## License and credits

Glove80 Explorer is released under the [MIT License](LICENSE). The [third-party notices](public/THIRD_PARTY_NOTICES.txt) cover the bundled keymap material, fonts, icons and runtime libraries. The gallery includes [MoErgo’s MIT notice](public/layouts/MIT.txt) and [Sunaku’s ISC notice](public/layouts/ISC.txt). Glove80 Explorer is an independent project.

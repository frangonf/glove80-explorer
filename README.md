# Glove80 Explorer

Find a shortcut in a Glove80 keymap and see which keys to hold, tap and release.

## Overview

Search for `€`, `Ctrl+Shift+Tab` or `Caps Word`. Follow the highlighted keys on the [2D board](docs/euro.jpg) or rotate the [3D model](docs/glove80.jpg). Pin the gestures you want to remember and print them alongside a layer diagram.

The bundled layout is [Fran’s 64-layer ZMK setup](https://frangonf.com/blog/building-a-64-layer-zmk-glove80-layout/). [Sunaku’s Glorious Engrammer](https://github.com/sunaku/glove80-keymaps) is its base and inspiration. The [firmware fork](https://github.com/frangonf/zmk) has 32 layers for macOS and 32 for Linux. The [firmware history](docs/explanation.md#how-the-fork-crossed-the-32-layer-limit) traces the design from [upstream ZMK PR #2846](https://github.com/zmkfirmware/zmk/pull/2846) through [64-layer support in the fork](https://github.com/frangonf/zmk/pull/1) and [the Linux layers](https://github.com/frangonf/zmk/pull/5).

You can also open your own [MoErgo Layout Editor export](https://docs.moergo.com/layout-editor-guide/advanced-usage-export-import/) or ZMK source. The browser reads the files locally. You can explore either layout without connecting a keyboard or signing in.

![The Glove80 in profile with the palm rests attached, showing the curved keywells and angled thumb clusters](docs/profile.jpg)

## Install

Install [mise](https://mise.jdx.dev/), open the project directory and review [mise.toml](mise.toml). The first two commands trust the project configuration and install the pinned [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/) versions. Setup installs dependencies in `node_modules/`.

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

1. Press `/`, type `Ctrl+Shift+Tab` and press Enter.
2. Select **Play** in **Previous tab**. Watch Backspace open Cursor, then watch the A and U positions change to Ctrl and Shift+Tab.
3. Select **Replay** or click a numbered step to inspect it. Use **Pin to cheat sheet** to keep the instructions.

To try a different keyboard layout, choose **Import** and **Try example**. You should see a four-layer keymap. Choose **Close** to return to Fran’s layout.

## Documentation

| If you want to…                                           | Start here                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| Learn how to read a gesture                               | [Tutorial · Find the euro sign](docs/tutorial.md)                  |
| Open your own keymap, compare shortcuts or print a guide  | [How-to guides · Use the Explorer](docs/how-to.md)                 |
| Run tests, refresh the snapshot or serve the static build | [How-to guides · Maintain the project](docs/maintaining.md)        |
| Look up layer numbers, controls, links and import limits  | [Reference · Explorer behavior](docs/reference.md)                 |
| Understand the two OS stacks and the 3D reconstruction    | [Explanation · How the layout and model work](docs/explanation.md) |

## License and credits

Glove80 Explorer is released under the [MIT License](LICENSE). The [third-party notices](public/THIRD_PARTY_NOTICES.txt) cover the bundled keymap material, fonts, icons and runtime libraries. Glove80 Explorer is an independent project.

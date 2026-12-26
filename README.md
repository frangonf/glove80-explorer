# Glove80 Explorer

Find a shortcut in a Glove80 keymap and see which keys to hold, tap and release.

**[Open Explorer](https://frangonf.github.io/glove80-explorer/)** · [Play Ctrl+Shift+Tab](https://frangonf.github.io/glove80-explorer/?action=previous-tab) · [Browse layouts](https://frangonf.github.io/glove80-explorer/?tool=gallery)

<a href="https://frangonf.github.io/glove80-explorer/?model=3d&amp;rgb=swirl&amp;brightness=84&amp;saturation=100">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/explorer-dark.png">
    <img src="docs/explorer-light.png" alt="Glove80 Explorer showing both halves of the 3D QWERTY keyboard with the Swirl lighting controls open">
  </picture>
</a>

_Select the screenshot to try Swirl on the [3D keyboard](https://frangonf.github.io/glove80-explorer/?model=3d&rgb=swirl&brightness=84&saturation=100)._

## Overview

To switch to the previous tab on the bundled QWERTY layout, hold **Backspace**, hold **A** and tap **U**. Backspace opens the Cursor layer, where A becomes Ctrl and U becomes Shift+Tab. The [four-step guide](docs/previous-tab.jpg) shows when to release each key.

Explore [Fran’s 64-layer layout](https://frangonf.com/blog/building-a-64-layer-zmk-glove80-layout/) in your browser. Switch between macOS and Linux, search for `€` or `Caps Word`, and pin gestures to a printable cheat sheet. You can try it without a Glove80 or an account.

To see your own layout, choose **Import** and open a [MoErgo Layout Editor export](https://docs.moergo.com/layout-editor-guide/advanced-usage-export-import/) or [ZMK source files](docs/how-to.md#open-a-keymap-with-local-includes). Your files stay in the browser. The [import reference](docs/reference.md#import-formats-and-limits) covers custom behaviors, local includes and file limits.

## Contents

[Overview](#overview) · [Install](#install) · [Try a shortcut](#try-a-shortcut) · [Examples](#examples) · [Documentation](#documentation) · [Feedback](#feedback) · [License and credits](#license-and-credits)

## Install

You can [use Explorer online](https://frangonf.github.io/glove80-explorer/) or [install it for offline use](docs/how-to.md#use-the-explorer-offline).

To run a local copy, install [Git](https://git-scm.com/) and [mise](https://mise.jdx.dev/). Review [mise.toml](mise.toml) before trusting it. These commands install the pinned [Node.js](https://nodejs.org/), [pnpm](https://pnpm.io/) and workflow tools, install dependencies in `node_modules/` and start [Vite](https://vite.dev/).

```sh
git clone https://github.com/frangonf/glove80-explorer.git
cd glove80-explorer
mise trust
mise install --locked
mise run setup
mise run dev
```

Open the URL Vite prints. Press Ctrl+C in the terminal to stop the server.

> [!NOTE]
> Tested with Node.js 26.15.1 and pnpm 12.30.1. You only need the firmware checkout to [refresh the bundled layout](docs/maintaining.md#refresh-the-bundled-layout).

## Try a shortcut

1. [Open Explorer](https://frangonf.github.io/glove80-explorer/), press `/`, type `Ctrl+Shift+Tab` and press Enter.
2. Select **Play** in **Previous tab**. Purple shows the current action. Mint marks keys that stay down.
3. Select step 3. Backspace and A should still be held while the U position sends Shift+Tab. [Show hands](https://frangonf.github.io/glove80-explorer/?model=3d&hands=1&follow=1&action=previous-tab) to see the reach in 3D.
4. Choose **Pin to cheat sheet**, open **Cheat sheet** and select **Print / Save PDF**.

## Examples

| Open in Explorer                                                                                | What to try                                                                                   |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [Caps Word](https://frangonf.github.io/glove80-explorer/?view=combos&combo=12)                  | Move the timing slider from 49 to 50 ms. Watch the two-thumb combo cross its deadline.        |
| [Compare shortcuts](https://frangonf.github.io/glove80-explorer/?view=compare&layer=16&key=39)  | Switch from macOS to Linux. The same key sends ⌘C or Ctrl+C.                                  |
| [Write a sentence](https://frangonf.github.io/glove80-explorer/?tool=write)                     | Paste `¡Hola Fran! ¿Cuánto cuesta? 42€ 🚀` and play the gestures at quarter speed.            |
| [Layer lighting](https://frangonf.github.io/glove80-explorer/?model=3d&rgb=layer&brightness=72) | Hold the on-screen Backspace key to see Cursor’s LED map. Choose **Solid** to adjust the hue. |
| [Layout gallery](https://frangonf.github.io/glove80-explorer/?tool=gallery)                     | Open MoErgo’s default layout or compare two releases of Sunaku’s Glorious Engrammer.          |

Turn on **Live keys** to highlight the bindings that match what your browser receives. Amber marks an uncertain match. The keyboard handles some layer changes and LED commands internally. Use the on-screen keys to [simulate those gestures](docs/how-to.md#trace-or-replay-a-layer-change).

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

[Sunaku’s Glorious Engrammer](https://github.com/sunaku/glove80-keymaps) is the base and inspiration for Fran’s Glove80 keymap. The [firmware fork](https://github.com/frangonf/zmk) has 32 layers for macOS and 32 for Linux. The [firmware history](docs/explanation.md#how-the-fork-crossed-the-32-layer-limit) traces the design from [upstream ZMK PR #2846](https://github.com/zmkfirmware/zmk/pull/2846) through [64-layer support in the fork](https://github.com/frangonf/zmk/pull/1) and [the Linux layers](https://github.com/frangonf/zmk/pull/5).

Glove80 Explorer is released under the [MIT License](LICENSE). The [third-party notices](public/THIRD_PARTY_NOTICES.txt) cover the bundled keymap material, fonts, icons and runtime libraries. The gallery includes [MoErgo’s MIT notice](public/layouts/MIT.txt) and [Sunaku’s ISC notice](public/layouts/ISC.txt). Glove80 Explorer is an independent project.

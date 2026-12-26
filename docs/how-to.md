# Use the Explorer

[Glove80 Explorer](../README.md) / How-to guides

## Open a MoErgo layout

1. In the [MoErgo Layout Editor](https://docs.moergo.com/layout-editor-guide/advanced-usage-export-import/), export the keymap as DTSI. For the editor’s labels, descriptions and background colors, enable **Settings** → **Local Backup and Restore** and export JSON instead.
2. In the Explorer, select **Import** → **Choose or drop files**. Select the exported file. To use text from the clipboard, select **Paste source**, paste it and choose **Open layout**.
3. Check the title, layer count and combo count. Expand any **import notes** before relying on the result.
4. Choose a layer. Select a key to inspect the source binding. Expand **Across layers** to find that same position elsewhere.
5. Choose **Close** to return to the bundled layout. Reloading also discards the imported layout.

For a practice file, select **Import** → **Try example**. It loads the [four-layer example](../public/sample.keymap) bundled with the site.

## Open a keymap with local includes

Select **Import** → **Choose folder** and choose the smallest folder containing your keymap and its local headers. Folder selection preserves paths such as `#include "layers/nav.dtsi"`. When **Main file** appears, choose the entry point, usually `glove80.keymap`, and select **Open layout**.

For a set of files in one directory, you can drop them together. For JSON, select the file directly. Folder imports filter for ZMK source.

| Symptom                                                | What to try                                                                                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| A layer has fewer or more than 80 bindings             | Check the main file and include paths. If a build step generates the bindings, open the expanded source.                                         |
| A combo is missing                                     | Check the import notes. For combos defined inside custom device-tree text in a JSON backup, try the exported keymap instead.                     |
| A layer shows letters where you expected mouse actions | Start on the Mouse layer. Inspect the speed key and choose **Open** for its target. That path preserves Mouse under the transparent speed layer. |
| You only have a `.uf2` file                            | Export source from the editor or retrieve the keymap used to build the firmware.                                                                 |

See the [reader limits](reference.md#import-formats-and-limits) for supported formats and behaviors.

## Trace a shortcut

In the bundled layout, select **macOS** and **00 QWERTY**. Search for `Ctrl+Shift+Tab` and open **Previous tab**. Select step 3 to see the keys held at the moment the shortcut fires.

![The Previous tab guide shows Backspace and A held while the U position sends Shift+Tab.](previous-tab.jpg)

The physical sequence on QWERTY is to hold **Backspace**, hold **A**, tap **U**, then release **A** and **Backspace**. Cursor assigns Ctrl to the A position and Shift+Tab to the U position. Use **View firmware** in the guide to inspect the source.

## Compare a binding across operating systems

1. Open **16 Cursor** on macOS and choose **Compare**.
2. Select `LH C1R4` in the list of differences. The inspector shows `&kp _COPY` on macOS and `&kp _LINUX_COPY` on Linux.
3. Switch to **Linux**. The same position stays selected on **48 Cursor**, where the legend reads **Ctrl+C**.

## Check why a combo is inactive

Open **Combos** on macOS QWERTY and select the **Caps Word** row for `LH T4` and `LH T5`. The highlighted thumb keys are Backspace and Delete.

Move **First to last key** to 49 ms, then 50 ms. The result changes from **Inside** to **Too late**. Switch to **Linux**. The same chord is inactive at either delay because its definition only lists layers 0 through 6. The slider models the interval between presses. It does not measure your typing.

## Inspect the keyboard in 3D

Select **3D** and drag the board to orbit. Hold Shift while dragging or use the **Orbit** button to switch to pan. Use the zoom buttons for a closer view. On a small screen, select **Left** or **Right**.

- Use **Profile** with **Palm rests** to see how the finger rows curve.
- Use **Rear** to see the ports or **Underside** to see the mounting points.
- Choose **Explode** to [separate the caps, switches and chassis](exploded.jpg). Choose it again to reassemble them.
- Use **Reset camera** to return to **Perspective**. Reset magnification separately with the percentage button.

## Share a guide or camera preset

Open a built-in guide and select **Copy link**. For a camera preset, select the angle and copy the browser address. The link opens the guide at step one. Free rotation, pan and zoom are local to the current view.

A localhost link only works on a machine serving the app at that address. To share with someone else, use a [hosted static build](maintaining.md#serve-a-static-build). Imported layouts stay in the tab and are absent from share links.

## Print a cheat sheet

1. Select **Pin to cheat sheet** on each guide you want to keep.
2. Open **Cheat sheet** and choose the layer to print. Choose which sections to include. **Combos** depends on the selected layer and **Pinned guides** depends on your saved guides.
3. Choose **A4** or **Letter**, then **Print / Save PDF**. Pick a printer or the PDF destination in your browser.

For an imported layout, choose the layer and use **Print layer** in the header. Printing uses a 2D diagram even if you were inspecting the 3D model.

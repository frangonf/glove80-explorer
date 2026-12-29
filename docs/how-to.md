# Use the Explorer

[Glove80 Explorer](../README.md) / How-to guides

[Open the Explorer](https://glove80.frangonf.com/) to follow these steps. You can try the [gallery](https://glove80.frangonf.com/?tool=gallery) or use your own files in **Import**.

## See what the computer receives

1. Choose your OS, base and active layer. Click **Test keys** and type `a/s`. Each press lights the matching positions without opening search. Try holding two letters together.
2. On QWERTY, press Shift+9. Look for amber keys and **possible** in the readout. A dedicated parenthesis binding can produce the same result.
3. Press Escape to leave the test. Toggle **Live keys** to pause highlighting. Click outside editable fields to resume normal use.

If a hold changes the keyboard’s layer without sending an event to the computer, choose that layer manually. [Why some keys are invisible](explanation.md#what-live-keys-can-observe) explains what the browser receives.

## Practice a sentence

1. Choose **Tools** → **Write**. Enter `¡Hola Fran! ¿Cuánto cuesta? 42€ 🚀`. Use **Insert gesture** to add a shortcut or combo.
2. Choose **0.25×** and press **Play**. Pause and move the slider to inspect a hold or release. Check the warning for any characters missing from the selected base.
3. Choose **Tools** → **Practice**. Pick a deck and select **Start practice**. Click the physical keys in order. Use either order for the keys of a chord. Unambiguous live key matches also count.
4. Choose **Show keys** for a hint. At the end, use **Review misses** to retry. **Reset progress** → **Clear this layout** clears practice records for this OS and base.

For a workload comparison, choose **Tools** → **Analyze** and paste a passage. Choose **Compare layouts** or use **Load text** to read a UTF-8 sample. Select a layout name to inspect its finger load. Open **How estimates work** for the distance assumptions.

## Trace or replay a layer change

- In **Tools** → **Layer graph**, start from macOS QWERTY. Inspect **Mouse** to see its thumb binding. Choose **Open Mouse** to explore the speed layers. A missing path means the graph found no route through recognized bindings.
- In **Tools** → **Simulate**, open **Caps Word**, then **Late chord** on macOS QWERTY. Scrub the event timeline to compare the results. To build your own trace, choose **Reset**, then **Hold next key** and click Backspace. Wait for Cursor, tap the G position and release the held key. The simulator uses the on-screen board.

## Compare two revisions

Open **Tools** → **Revisions**. Select Sunaku’s v42-rc6 for **Before** and v52 for **After**, or use each side’s import button to open two local layouts. Choose a change to preview it on the board. Select **Before** or **After** to switch sides. Filter by layer, binding, combo or timeout and choose **Play changes** to step through the results.

Use **Tools** → **Gallery** to inspect one of the bundled layouts on its own. The layer selector changes the card preview. **Open** starts the full viewer on that layout’s first layer. **Close** brings you back to the gallery.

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

Explorer opens in **3D** with a white body. Choose **3D settings** → **Body color** → **Black** to change the case and palm rests independently of the keycaps. In **2D**, use **Body color** below the keyboard. Both views share your choice.

Drag the 3D board to orbit. Hold Shift while dragging or use the **Orbit** button to switch to pan. Use the zoom buttons for a closer view. On a small screen, select **Left** or **Right**.

- Use **Profile** with **Palm rests** to see how the finger rows curve.
- Use **Rear** to see the ports or **Underside** to see the mounting points.
- Choose **Explode** to [separate the caps, switches and chassis](exploded.jpg). Choose it again to reassemble them.
- In **3D settings**, enable **Show hands** and **Follow active keys**, then play a guide to [see each reach](hands.png). Choose **Close guide** and return to **Explore**. Enable **X-ray on hold** in **3D settings**, then hold a layer key to see the layer beneath it.
- Try **Tenting**, **Extra split**, **Switch color**, **Keycaps** and **RGB glow**. Choose **Layer stack** to page through up to three layers at a time. Select a sheet to open its layer.
- Use **Reset camera** to return to **Perspective**. Reset magnification separately with the percentage button.

## Simulate the LEDs

[Try Swirl at 84% brightness](https://glove80.frangonf.com/?model=3d&rgb=swirl&brightness=84&saturation=100) or [start on QWERTY](https://glove80.frangonf.com/) to use the firmware defaults. For manual key presses, use **Explore** with guides and tools closed.

1. Open **3D** and choose **LEDs** beside the lightbulb or **3D settings** → **Simulate LEDs**. On a phone, use the lightbulb. The first activation starts **Swirl** at 16% brightness. If you prefer reduced motion, press **Play LED animation** to start it.
2. Select **Solid** to change the hue, then move **Saturation** and **Brightness**. Use the minus and plus buttons for the same increments as the keyboard. Use the power button to turn the light off and back on without losing your settings.
3. Choose **Layer** on macOS QWERTY. Toggle **Caps** to see the left thumb indicator change. Hold Backspace to see Cursor’s LED map. Linux layers in this snapshot have no dedicated maps. Use **Swirl** or **Solid** to preview lighting there.
4. Open [22 System](https://glove80.frangonf.com/?model=3d&layer=22&rgb=solid&brightness=70) or **31 Magic**. On Linux, use **54 System** or **63 Magic**. Press the virtual **RGB**, **Bri+**, **Hue+** and **FX →** keys to drive the same controls. **Tools** → **Simulate** lets you replay those commands and rewind their settings.
5. Return to QWERTY. Tap either on-screen **RGB / Magic** key to show the left half’s status display for ten seconds, even with LEDs off. Tapping the key again extends the display. Select **Magic status** in the LED panel to dismiss it. The example uses 80% and 60% charge with USB active. Hold the key for 200 ms to open the Magic layer.

![A simulated rainbow lights the Glove80 keycaps and switch housings in the 3D view.](leds.png)

Try **Tools** → **Gallery** and open either of Sunaku’s layouts. Choose **LEDs** → **Layer** to see the LED definitions from that release. Exit the simulation to restore any editor background colors. The **RGB glow** presets in 3D settings are visual effects and pause while the simulation is open.

Each setting affects this browser view. The app has no connection to the physical LEDs. See [LED modes and timing](reference.md#led-modes-and-timing) for the controls each effect uses.

## Share a guide or camera preset

Open a built-in guide and select **Copy link**. For a camera preset, select the angle and copy the browser address. The link opens the guide at step one. Free rotation, pan and zoom are local to the current view.

A localhost link only works on a machine serving the app at that address. To share with someone else, copy the link from the [public Explorer](https://glove80.frangonf.com/) or [host your own build](maintaining.md#serve-a-static-build).

## Share a layout snapshot

1. Open a file or gallery layout, choose a layer and select **Share layout**. For the bundled keyboard, choose **Embed** and enable **Include full layout snapshot**. Leave it off to share a guided walkthrough.
2. Review every layer for private text. Anyone who can read the link, HTML or file can recover the layout name, bindings, combos, labels, descriptions and colors. Check any import notes for skipped items.
3. Choose **Copy HTML** for an iframe or **Copy share link** for the full viewer. In the iframe, **Open Explorer** keeps the snapshot and current selection. Live input stays off inside the frame.
4. If a chat app trims the link, choose **Download layout snapshot**. The recipient can reopen the JSON through **Import**. The file contains the layout only. Links also carry the current view.

A snapshot captures the parsed layout at sharing time. Keep the original files for editing and firmware builds. The viewer omits custom behavior definitions, firmware LED maps and guided lessons.

## Embed or download a guide

1. Open a built-in guide from **Explore** on your hosted site. Choose **Embed** → **Copy HTML** and paste the markup into an article that accepts iframes. Test the guide on the article page. **Open Explorer** opens the full app. Embeds leave live input off.
2. Expand **Export guide** beneath the walkthrough. Select **Download SVG poster** to print all steps on one sheet.
3. To record a silent 1920 × 1080 walkthrough, choose **Export video** and keep the tab visible until the download starts. The browser selects WebM or MP4. Use the poster if recording is unavailable.

## Use the Explorer offline

Open the [public Explorer](https://glove80.frangonf.com/) or serve a production build over HTTPS or localhost. Allow the first load to finish, then reload once without a connection. Use your browser’s install or **Add to Home Screen** command if available. To pick up a new version, revisit online, close all Explorer tabs and the installed app, then reopen. Source links to GitHub require a connection.

## Print a cheat sheet

1. Select **Pin to cheat sheet** on each guide you want to keep.
2. Open **Cheat sheet** and choose the layer to print. Choose which sections to include. **Combos** depends on the selected layer and **Pinned guides** depends on your saved guides.
3. Choose **A4** or **Letter**, then **Print / Save PDF**. Pick a printer or the PDF destination in your browser.

For an imported layout, choose the layer and use **Print layer** in the header. Printing uses a 2D diagram even if you were inspecting the 3D model.

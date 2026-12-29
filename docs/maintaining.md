# Maintain the project

[Glove80 Explorer](../README.md) / How-to guides

Start in the Explorer directory after [installing the project](../README.md#install). The normal development and production builds use the two JSON files already in the repository. The firmware checkout is only needed to regenerate or verify those files.

## Check a change

```sh
mise run check
```

This runs Prettier, Oxlint, Vitest, TypeScript and the production build. Use `mise run test` for the unit suite alone.

For changes to GitHub Actions or Dependabot, run the same checks as the [workflow policy job](../.github/workflows/site.yml).

```sh
mise run actions:lint
mise run actions:audit
```

The first command runs actionlint with ShellCheck. The second runs zizmor in pedantic mode with strict file collection and no ignored findings. To include authenticated GitHub checks locally, use `ZIZMOR_GITHUB_TOKEN="$(gh auth token)" mise run actions:audit` from a trusted checkout.

For browser tests, install the Chromium headless shell once, then run [Playwright](https://playwright.dev/).

```sh
mise exec -- pnpm exec playwright install chromium --only-shell
mise run e2e
```

If Chromium is already installed, you can supply its executable path in `CHROMIUM_PATH`. The [Playwright configuration](../playwright.config.ts) starts a separate production preview on port 5187. Set `EXPLORER_TEST_PORT` to choose another free port. The suite exercises both themes, keyboard and touch navigation, imports, WebGL interaction, fallback and print layout. It uses software rendering for 3D checks.

## Dependency updates

[Dependabot](../.github/dependabot.yml) opens weekly grouped pull requests for npm and GitHub Actions. [dependabot-automerge.yml](../.github/workflows/dependabot-automerge.yml) squash-merges them once the required checks pass when every bump is a patch or minor update (patch only below 1.0). Review and merge the rest by hand.

An hourly job merges `main` into auto-merge pull requests that fell behind. It uses a token from the `frangonf-dependency-bot` GitHub App, whose credentials are in the `dependency-automation` environment. The App needs read and write access to **Contents**, **Pull requests** and **Workflows** on this repository.

These merges do not publish the site. The next push to `main` does, or you can run the [site workflow](../.github/workflows/site.yml) by hand.

## Refresh the bundled layout

Use this procedure for Fran’s modular fork. To inspect someone else’s layout, [import it in the browser](how-to.md#open-a-moergo-layout).

1. Install [Git](https://git-scm.com/) and [Python](https://www.python.org/) 3.10 or later. Place [frangonf/zmk](https://github.com/frangonf/zmk) next to the Explorer directory under the name `zmk`.
2. Check which firmware revision the exporter will read.

   ```sh
   git -C ../zmk rev-parse refs/heads/main
   python3 scripts/sync.py --check
   ```

   The second command compares the keymap snapshot with local `main`. A stale snapshot produces a nonzero exit status. This check covers `firmware.json` only.

3. When you want to replace the snapshot, run the following commands. Preserve any manual edits to the generated files first.

   ```sh
   mise run sync
   python3 scripts/sync.py --check
   mise run check
   ```

4. Review [firmware.json](../src/firmware.json) and [glyphs.json](../src/glyphs.json) together. Check the revision, layer names, combos, lighting maps and changed Unicode recipes. Try the euro sign guide and a Linux layer in the browser before sharing the build.

The [keymap exporter](../scripts/sync.py) and [glyph indexer](../scripts/glyphs.py) read committed files with `git show`. Switching the firmware checkout to a feature branch or editing uncommitted files leaves the export source at local `main`. A change to the fork’s layer structure can require corresponding changes to the exporter, [layer model](../src/model.ts) and tests.

## Serve a static build

```sh
mise run build
mise run preview
```

Open the preview URL and try **Import** → **Try example** and **3D**. The example exercises the local worker and bundled keymap. The 3D view loads its own JavaScript chunks.

Deploy the contents of `dist/` together to a static HTTP server. Keep the `assets/` directory, `sample.keymap` and `THIRD_PARTY_NOTICES.txt` alongside `index.html`. The [Vite configuration](../vite.config.ts) uses relative asset paths for subdirectory hosting. Serve JavaScript with a JavaScript MIME type so browsers can load the modules and import worker.

The build generates [a service worker](../scripts/offline.mjs) in `dist/sw.js`. Serve that file from the same directory as the page and keep the manifest, app icons and `layouts/` notices in place. Test a deep link while offline after the first production visit. Development mode skips worker registration.

To publish with GitHub Actions and propose daily snapshot updates, follow [Publish Explorer and refresh its firmware](automation.md).

Before publishing a refreshed snapshot, review its contents. The deployed files include the bindings, combos, character recipes and source revision. Separately imported user layouts stay in the visitor’s tab.

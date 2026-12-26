# Publish Explorer and refresh its firmware

[Glove80 Explorer](../README.md) / [Maintenance](maintaining.md)

## Set up the Explorer repository

1. Use `main` as the default branch. Under **Settings → Actions → General**, allow GitHub’s official actions and `pnpm/action-setup`. Keep the default token permissions read-only. Each workflow requests the permissions its jobs need.
2. For automatic updates, enable [Allow GitHub Actions to create and approve pull requests](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#preventing-github-actions-from-creating-or-approving-pull-requests) under **Workflow permissions**. The refresh job only opens pull requests. Allow it to push branches matching `automation/firmware-*`.
3. Set **Settings → Pages → Build and deployment → Source** to [GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Restrict the `github-pages` environment to `main`.
4. Run **Actions → Check and publish Explorer → Run workflow** on `main`. Open the URL in the deployment summary.

[Vite](../vite.config.ts) uses relative asset paths, so the same build works under a repository path, at a user site root or on a [custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). Configure a custom domain and HTTPS in Pages settings. The workflow needs no `CNAME` file or personal token.

## Publish an update

The [site workflow](../.github/workflows/site.yml) runs `pnpm check` and the Chromium tests against the production preview. Pull requests get read-only checks without repository secrets. A successful push to `main` publishes that run’s tested `dist/` directory. Only the deployment job has Pages and OIDC write permissions.

## Review a firmware update

The [refresh workflow](../.github/workflows/firmware.yml) reads [frangonf/zmk on main](https://github.com/frangonf/zmk/tree/main/app/boards/arm/glove80) daily at 05:23 UTC. For an immediate check, run **Actions → Refresh Glove80 firmware → Run workflow** on `main`.

When the generated data changes, the bot proposes `src/firmware.json` and `src/glyphs.json` on a branch named for the source revision. It leaves existing branches and reviewed proposals intact.

- Review the linked firmware commit and JSON changes. If GitHub prompts for [approval of the bot’s checks](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow), choose **Approve workflows to run**.
- Merge the latest passing update to publish it. Close superseded proposals. For a previously closed revision, reopen its original pull request.
- If an exporter rejects a layout change, follow the [local refresh procedure](maintaining.md#refresh-the-bundled-layout). GitHub can [disable schedules after 60 days of inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) in public repositories. Re-enable the refresh under **Actions** if needed.

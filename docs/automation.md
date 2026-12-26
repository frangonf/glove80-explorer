# Publish Explorer and refresh its firmware

[Glove80 Explorer](../README.md) / [Maintenance](maintaining.md)

## Restrict contributions and workflow runs

1. Keep the repository public with issues enabled. Under **Settings → General → Pull requests**, select [Collaborators only](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/disabling-pull-requests). Leave the wiki and projects off.
2. In [Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository), require approval from a maintainer for **all external contributors**. Leave external workflow requests unapproved. Keep the default token read-only and leave **Allow GitHub Actions to create and approve pull requests** off.
3. Require full commit SHAs. Allow GitHub-owned actions and only the third-party patterns `jdx/mise-action@*` and `pnpm/action-setup@*`. Run the [workflow checks](maintaining.md#check-a-change) before updating pins.
4. Enable private vulnerability reports, Dependabot alerts and security updates, secret scanning and push protection. [Dependabot](../.github/dependabot.yml) checks npm and Actions weekly with a seven-day cooldown for version updates. Review changes manually.
5. Protect `main` against deletion and force pushes without bypasses. Use a separate pull request rule that requires resolved discussions and dismisses stale approvals. Keep the repository administrator exception on the PR rule only.
6. The `main-pr-policy` rule requires up-to-date branches and two GitHub Actions checks, **Workflow policy** and **Check, build and test in Chromium**. If you recreate this policy, let the jobs run on `main` before requiring them.

## Publish from main

[Glove80 Explorer](https://frangonf.github.io/glove80-explorer/) runs on GitHub Pages with HTTPS. The [deployment workflow](https://github.com/frangonf/glove80-explorer/actions/workflows/site.yml) publishes each passing build from `main`. To republish that branch, choose **Run workflow**, select `main` and open the site link in the deployment summary.

If you need to restore the configuration, set **Settings → Pages → Build and deployment → Source** to [GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Restrict the `github-pages` environment to the `main` branch.

[Vite](../vite.config.ts) uses relative asset paths, so the same build works under a repository path, at a user site root or on a [custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). Configure a custom domain and HTTPS in Pages settings. The workflow needs no `CNAME` file or personal token.

## Publish an update

The [site workflow](../.github/workflows/site.yml) runs in `frangonf/glove80-explorer`. Its PR jobs require a branch in the same repository. They use read-only permissions. The workflow audits the automation before installing project dependencies, running `pnpm check` and testing the production preview in Chromium. A successful push to `main` publishes that run’s tested `dist/` directory. Only the deployment job has Pages and OIDC write permissions.

## Review a firmware update

The [refresh workflow](../.github/workflows/firmware.yml) reads [frangonf/zmk on main](https://github.com/frangonf/zmk/tree/main/app/boards/arm/glove80) daily at 05:23 UTC. For an immediate check, run **Actions → Refresh Glove80 firmware → Run workflow** on `main`.

When the generated data changes, the workflow pushes only `src/firmware.json` and `src/glyphs.json` to an `automation/firmware-*` branch. The workflow has read-only access to pull requests.

- Open the run summary and follow **Review the firmware**. Then choose **Compare and open a PR** and review the two JSON files. A collaborator submits the PR to start the checks.
- Merge the latest passing update to publish it. Close superseded proposals. For a previously closed revision, the summary links to the original PR.
- If an exporter rejects a layout change, follow the [local refresh procedure](maintaining.md#refresh-the-bundled-layout). GitHub can [disable schedules after 60 days of inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) in public repositories. Re-enable the refresh under **Actions** if needed.





**Table of Contents** 

- [Development Guide](#development-guide)
  - [Related guides](#related-guides)
  - [Prerequisites](#prerequisites)
    - [Git symlinks (required on Windows)](#git-symlinks-required-on-windows)
    - [Optional: locale screenshots (](#optional-locale-screenshots-examplesnextjs-app)`examples/nextjs-app`[)](#optional-locale-screenshots-examplesnextjs-app)
    - [Optional: Translation Dashboard screenshot](#optional-translation-dashboard-screenshot)
  - [Setting Up the Workspace](#setting-up-the-workspace)
    - [Running the CLI during development](#running-the-cli-during-development)
  - [Common Scripts](#common-scripts)
    - [Build and quality](#build-and-quality)
    - [Documentation site](#documentation-site)
    - [In-repo translation](#in-repo-translation)
    - [Release](#release)
  - [Project Structure](#project-structure)
  - [Running Examples](#running-examples)
  - [Testing](#testing)
    - [Consumer skill checks](#consumer-skill-checks)
    - [Testing Placeholders Handling](#testing-placeholders-handling)
    - [Test the translation end-to-end on the ai-i18n-tools documentation and the example projects](#test-the-translation-end-to-end-on-the-ai-i18n-tools-documentation-and-the-example-projects)
    - [Usage dashboard fixture](#usage-dashboard-fixture)
  - [Publishing documentation to GitHub Pages](#publishing-documentation-to-github-pages)
    - [One-time setup: GitHub Pages](#one-time-setup-github-pages)
    - [How deployment is triggered](#how-deployment-is-triggered)
    - [Local development and build](#local-development-and-build)
    - [Pre-publish checklist (docs)](#pre-publish-checklist-docs)
    - [VitePress and GitHub Pages URL](#vitepress-and-github-pages-url)
    - [What the docs site includes](#what-the-docs-site-includes)
  - [Publishing to npm](#publishing-to-npm)
    - [One-time setup: npm publish authentication](#one-time-setup-npm-publish-authentication)
    - [Starting a release](#starting-a-release)
    - [Pre-release checklist](#pre-release-checklist)
    - [Bumping the version](#bumping-the-version)
    - [Release notes and changelog](#release-notes-and-changelog)
    - [Creating the GitHub release (](#creating-the-github-release-scriptsreleasemjs)`scripts/release.mjs`[)](#creating-the-github-release-scriptsreleasemjs)
    - [npm package dry run (optional)](#npm-package-dry-run-optional)
    - [What gets published](#what-gets-published)



# Development Guide

Local development setup, examples, testing, and publishing for [ai-i18n-tools](https://github.com/wsj-br/ai-i18n-tools). For architecture, invariants, and agent-oriented maintainer rules, see `[AGENT.md](../AGENT.md)` at the repository root.

## Related guides


| Guide                    | Path                                                                | Use when                                                                      |
| ------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Maintainer / agent guide | `[AGENT.md](../AGENT.md)`                                           | Changing source, tests, config, or docs — invariants, layout, changelog rules |
| Consumer integration     | `[docs/ai-i18n-tools-context.md](../docs/ai-i18n-tools-context.md)` | Integrating the published npm package into another project                    |
| Example walkthroughs     | `[examples/README.md](../examples/README.md)`                       | Choosing and running a specific example project                               |
| Reference docs           | `[docs/reference/](../docs/reference/)`                             | CLI, config schema, programmatic API, architecture                            |
| Skill listings           | `[dev/skill-listings.md](skill-listings.md)`                        | Publishing the consumer skill to skills.sh, Cursor, Claude Code, Copilot, and Codex |




## Prerequisites


| Tool        | Minimum version | Install                                                                                                         |
| ----------- | --------------- | --------------------------------------------------------------------------------------------------------------- |
| **Node.js** | >= 22.16.0      | [nodejs.org](https://nodejs.org/) or via `nvm install 22`                                                       |
| **pnpm**    | >= 11.0.0       | `corepack enable` (uses `packageManager` in root `package.json`, currently [pnpm@11.10.0](mailto:pnpm@11.10.0)) |
| **Git**     | any recent      | [git-scm.com](https://git-scm.com/)                                                                             |


> **Tip:** [Corepack](https://nodejs.org/api/corepack.html) ships with Node.js and is the recommended way to manage pnpm.

### Git symlinks (required on Windows)

This repository tracks `src/runtime/ui-languages-complete.json` as a **git symlink** to `data/ui-languages-complete.json` (so TypeScript can `import` the catalog under `src/` without duplicating the file). New clones must enable Git symlink support **before** checkout, or restore the link afterward.

On a new machine (especially Windows):

1. Enable OS symlink creation — turn on [Developer Mode](https://learn.microsoft.com/windows/apps/get-started/enable-your-device-for-development), or use an elevated shell. Without this, Git cannot create symlinks even when `core.symlinks` is true.
2. Tell Git to materialize symlinks (global once per machine, or local to this repo):

```bash
git config --global core.symlinks true
# or, inside the clone only:
git config --local core.symlinks true
```

3. Clone (or re-checkout the file if the repo already exists):

```bash
git clone https://github.com/wsj-br/ai-i18n-tools.git
cd ai-i18n-tools
# If you cloned earlier with core.symlinks=false:
git checkout -- src/runtime/ui-languages-complete.json
```

If the path is a plain text file whose only content is `../../data/ui-languages-complete.json`, the symlink was not created. After enabling the settings above, re-run the `git checkout --` command. As a fallback, `pnpm build` / `pnpm typecheck` run `scripts/ensure-src-ui-languages-json.mjs`, which copies the catalog into place when the symlink is broken — that unblocks the build but leaves a dirty working tree until the real symlink is restored.

### Optional: locale screenshots (`examples/nextjs-app`)

`[examples/nextjs-app/scripts/screenshot-locales.sh](../examples/nextjs-app/scripts/screenshot-locales.sh)` captures headless PNGs (`images/screenshots/<locale>/screenshot.png`) for `sourceLocale` plus each `targetLocales` entry in `examples/nextjs-app/ai-i18n-tools.config.json` (source first; skips any target that duplicates the source). Extra prerequisites:


| Dependency                | Role                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jq`                      | Builds the locale list from the JSON config (`sourceLocale`, then `targetLocales` minus duplicates).                                                                                                      |
| `chromium-headless-shell` | Runs `--screenshot` (1300×900); set `CHROME_BIN` if your binary lives elsewhere.                                                                                                                          |
| **Next.js dev server**    | Must be reachable while the script runs — from `examples/nextjs-app`, run `pnpm dev` (default **[http://localhost:3030](http://localhost:3030)**). Override with `BASE_URL` if the app listens elsewhere. |


Optional tuning: `VIRTUAL_TIME_MS` (default **8000**) delays capture so locale JSON and fonts can load before the screenshot.

### Optional: Translation Dashboard screenshot

`[scripts/screenshot-translation-dashboard.sh](../scripts/screenshot-translation-dashboard.sh)` refreshes `docs/public/translation-dashboard.png` for the [Translation Dashboard](../docs/guide/translation-dashboard/) guide page (shared absolute URL across all VitePress locales).


| Dependency                       | Role                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Google Chrome, Brave, or Firefox | Headless screenshot (default **1300×900**). Uses the first installed, in that order. Set `CHROME_BIN` to force a binary. |
| `curl`                           | Waits until the dashboard URL responds before capture.                                                                   |
| **Built CLI**                    | Run `pnpm build` so `dist/cli/index.js` exists.                                                                          |


By default the script starts `ai-i18n-tools dashboard -L en-GB --no-open` on port **8675**, captures, then stops the server. `-L en-GB` pins the dashboard UI so the shot stays English regardless of host OS locale or `AI_I18N_LANG`. If the dashboard is already running, set `BASE_URL` (for example `http://127.0.0.1:8675/`) and `SKIP_DASHBOARD_START=1`. The capture opens the Statistics tab and waits until that view has loaded (at least `SETTLE_MS`, default **3s**, and no longer than `VIRTUAL_TIME_MS`). Optional tuning: `SETTLE_MS`, `VIRTUAL_TIME_MS`, `WINDOW_SIZE`, `PORT`, `OUT`, `CHROME_BIN`.

## Setting Up the Workspace

On Windows, configure [Git symlinks](#git-symlinks-required-on-windows) before cloning (or restore the link after enabling `core.symlinks`).

```bash
git clone https://github.com/wsj-br/ai-i18n-tools.git
cd ai-i18n-tools
pnpm install
pnpm build
```

After building, invoke the CLI using one of the options in [Running the CLI during development](#running-the-cli-during-development) below, or use the root `pnpm i18n:*` scripts (they call the shim directly and work without a global install).

### Running the CLI during development

The published `bin` entry is `bin/ai-i18n-tools.mjs` — a stable shim that dynamically imports the compiled CLI at `dist/cli/index.js` via `pathToFileURL` (required on Windows; bare absolute paths are not valid ESM module URLs). Beside it, `bin/ai-i18n-tools` (no suffix) re-exports that shim so the shell can resolve the bare command name when `bin/` is on `PATH`.

`pnpm build` runs, in order:

1. `scripts/write-build-info.mjs` — writes `src/build-info.generated.ts` (gitignored)
2. `tsc` — compiles `src/` to `dist/` (CLI entry: `src/cli/index.ts`)
3. `scripts/chmod-cli-bin.mjs` — sets mode `0o755` on both bin shims and `dist/cli/index.js`
4. `scripts/copy-runtime-ui-languages-json.mjs` — copies `data/ui-languages-complete.json` into `dist/runtime/`
5. `scripts/copy-dashboard-app.mjs` — copies `src/dashboard-app/` into `dist/dashboard-app/`
6. `scripts/copy-i18n-locales.mjs` — copies `src/i18n/locales/` into `dist/i18n/locales/`

The root `prepare` script runs `scripts/ensure-built.mjs`, which builds when `dist/cli/index.js` is missing after `pnpm install`.

Root `pnpm i18n:*` scripts invoke `node bin/ai-i18n-tools.mjs` directly, so they work at the repository root without a global install or shell alias.

**Bare** `ai-i18n-tools` **at the repo root:** pnpm links a package's `bin` into `node_modules/.bin` only for *dependents*, not for the package itself, so `pnpm exec ai-i18n-tools` still fails at the monorepo root. This checkout puts `bin/` on `PATH` via `.envrc` (`PATH_add bin`) so the committed `bin/ai-i18n-tools` wrapper provides the bare command after `direnv allow`. Workspace examples that list `"ai-i18n-tools": "workspace:^"` do get the `node_modules/.bin` link — there `pnpm exec ai-i18n-tools` works as documented for consumer projects.

**Option 1 — direnv (bare command in this checkout):**

```bash
direnv allow    # once per clone, after `.envrc` changes
ai-i18n-tools status
```

Without direnv, add `export PATH="$PWD/bin:$PATH"` from the repository root (same limitation as the consumer `node_modules/.bin` PATH snippet: re-run it only from the root).

**Option 2 — call the shim directly (always works after** `pnpm build`**):**

```bash
node bin/ai-i18n-tools.mjs status
./bin/ai-i18n-tools status       # Linux/macOS/WSL after chmod
```

Some in-repo examples use this form explicitly, e.g. `node ../../bin/ai-i18n-tools.mjs …` in `examples/multi-provider`.

**Option 3 — shell alias / function (bare command outside the checkout):**

Prefer a **fixed clone path** so the bare command works from any directory (adjust to your checkout):

```bash
# bash/zsh — add to ~/.bashrc, ~/.zshrc or .env or .env.local
alias ai-i18n-tools='node "$HOME/src/ai-i18n-tools/bin/ai-i18n-tools.mjs"'
```

A `$(pwd)`-based alias only works when your cwd is the repository root (`$(pwd)` is evaluated at invoke time, not when you define the alias):

```bash
# bash/zsh — only while cwd is the ai-i18n-tools repo root
alias ai-i18n-tools='node "$(pwd)/bin/ai-i18n-tools.mjs"'
```

PowerShell (Windows) — put a function in your profile (or a script your profile dot-sources). Do **not** use `Set-Alias … .\node_modules\.bin\ai-i18n-tools`: that relative path breaks in subdirectories, and the monorepo root has no self-shim under `node_modules/.bin`.

```powershell
# PowerShell — bare command from any cwd while developing this repo
function ai-i18n-tools {
  node "$HOME\src\ai-i18n-tools\bin\ai-i18n-tools.mjs" @args
}
```

Rebuild (`pnpm build`) after CLI changes before invoking.

**Option 4 — global install from the working tree (bare command everywhere):**

Requires pnpm ≥ 11 (this repo uses pnpm 11.x). pnpm 11 removed `pnpm link --global`; register the local package with `pnpm add -g .` instead:

```bash
pnpm install
pnpm build
pnpm add -g .
which ai-i18n-tools          # expect: $(pnpm bin -g)/ai-i18n-tools
```

If global commands fail before or after `pnpm add -g .`, pnpm may report one of:

```text
ERR_PNPM_NO_GLOBAL_BIN_DIR  Unable to find the global bin directory
```

or (when `PNPM_HOME` is set but `$PNPM_HOME/bin` is not on `PATH`):

```text
The configured global bin directory "<path>/bin" is not in PATH
Run "pnpm setup" to update your shell configuration.
```

Run the one-time bootstrap, then open a new shell so the updated `PATH` is loaded:

```bash
pnpm setup                   # appends PNPM_HOME and $PNPM_HOME/bin to ~/.bashrc (or ~/.zshrc)
exec $SHELL -l               # reload the shell
pnpm bin -g                  # sanity check: prints e.g. /home/<user>/.local/share/pnpm/bin
pnpm add -g .                # retry from the repo root
```

Undo with `pnpm remove -g ai-i18n-tools` (alias: `pnpm uninstall -g ai-i18n-tools`).

**Cross-platform notes**

- Linux, macOS, and WSL: the CLI needs the executable bit on `dist/cli/index.js`; `pnpm build` sets it (see `scripts/chmod-cli-bin.mjs`).
- Windows (PowerShell, CMD, Git Bash): file mode is irrelevant; pnpm generates `ai-i18n-tools.cmd` and `.ps1` shims that call `node` explicitly. `pnpm setup` is still required once per Windows account. Prefer `node bin/ai-i18n-tools.mjs` or the PowerShell function in Option 3 over a bash `alias`. The extensionless `bin/ai-i18n-tools` wrapper is a shebang script — invoke it with `node` from PowerShell.



## Common Scripts



### Build and quality


| Command                | Description                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm build`           | Compile TypeScript and copy static assets to `dist/` (see build steps above)                          |
| `pnpm dev`             | Copy runtime assets, then `tsc --watch`                                                               |
| `pnpm test`            | Run the full test suite with coverage                                                                 |
| `pnpm test:watch`      | Run tests in watch mode                                                                               |
| `pnpm typecheck`       | `tsc --noEmit` for `src/` and `tests/`                                                                |
| `pnpm lint`            | ESLint plus typecheck                                                                                 |
| `pnpm lint:fix`        | Auto-fix ESLint issues                                                                                |
| `pnpm format`          | Format `src/**/*.ts` and `tests/**/*.ts` with Prettier                                                |
| `pnpm format:check`    | Check formatting without writing                                                                      |
| `pnpm clean`           | Remove the `dist/` directory                                                                          |
| `pnpm clean:workspace` | Remove install/build artifacts across the monorepo (`scripts/clean-workspace.sh`)                     |
| `pnpm clean-temp`      | List temp `*.log` / `cache.db.backup*.sqlite` files; delete after confirm, or pass `-f` for no prompt |
| `pnpm pre-release`     | Full release gate via `scripts/pre-release.mjs` (see [Starting a release](#starting-a-release))                          |




### Documentation site


| Command                 | Description                                                            |
| ----------------------- | ---------------------------------------------------------------------- |
| `pnpm docs:dev`         | Escape Vue braces, start VitePress dev (`--host`; open `/ai-i18n-tools/` URL) |
| `pnpm docs:build`       | Build the VitePress site to `docs/.vitepress/dist`                     |
| `pnpm docs:preview`     | Preview the built docs site                                            |
| `pnpm docs:publish`     | Trigger the **Deploy Docs** GitHub Actions workflow (see below)        |
| `pnpm update-tocs`      | Regenerate doctoc TOCs in root `*.md` and `dev/*.md` (heading changes) |
| `pnpm docs:sync`        | `translate-docs` for `docs/index.md` only |


The docs site deploys to GitHub Pages on release via `.github/workflows/docs.yml` (separate from the npm tarball). See [Publishing documentation to GitHub Pages](#publishing-documentation-to-github-pages) for setup, `pnpm docs:publish`, and the pre-publish checklist.

### In-repo translation


| Command                      | Description                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm i18n:self`             | Regenerate the tool's own UI bundles (`src/i18n/locales/`) via `sync-ui`                                  |
| `pnpm i18n:sync`             | `sync --no-ui --path docs/index.md` (docs landing + theme JSON; README and index are independent) |
| `pnpm i18n:translate:sync`   | Run `sync --no-ui` against the root config (docs, and svg/json when those blocks have work) |
| `pnpm i18n:update-headings`  | Run `write-heading-ids` — insert or refresh HTML anchor lines before ATX headings in configured doc paths |
| `pnpm i18n:status`           | Run `status`                                                                                              |
| `pnpm i18n:dashboard`        | Run `dashboard`                                                                                           |
| `pnpm i18n:cleanup`          | Run `cleanup`                                                                                             |
| `pnpm update-all`            | Build, then `cleanup` on the repo root and every `examples/` directory that has `ai-i18n-tools.config.json`, except `multi-provider` and the Python examples (`scripts/update-all.sh`) |


Run `pnpm i18n:self` after changing user-facing CLI, log, or dashboard strings (`t()` or `data-i18n*` markers). Run `pnpm i18n:update-headings` after adding, renaming, or removing headings in English docs under configured `contentPaths`, then `pnpm update-tocs` for `README.md` / `dev/*.md` TOCs. Run `pnpm i18n:sync` after changing English content under `docs/` (including `docs/index.md`); run `translate-docs` on `README.md` separately when the GitHub landing changes. Prefer `pnpm i18n:translate:sync` (or `ai-i18n-tools sync`) for the full translation pipeline; use individual CLI subcommands (`translate-ui`, `translate-docs`, …) only when you need a single step in isolation.

### Release


| Command                   | Description                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm release:github`     | Create the GitHub release from `release-notes/RELEASE_NOTES_<version>.md` (runs `scripts/release.mjs`) |
| `pnpm release:github:dry` | Dry-run the release script (validate inputs; no tag push or GitHub release)                           |
| `pnpm actions:cleanup`    | Delete failed/stopped GitHub Actions runs; successful CI, Deploy Docs, and Release binaries runs beyond the newest 3 per workflow; and every successful Dependabot Updates and Dependency Graph run (`scripts/cleanup-actions.sh --yes`) |
| `pnpm actions:cleanup:dry` | List those runs without deleting them |
| `pnpm notices:write`      | Regenerate third-party notices                                                                        |




## Project Structure

```text
bin/              Stable CLI shim (published to npm)
src/              TypeScript source (compiles to dist/)
  cli/            CLI command implementations
  core/           Config, cache, output paths, prompts
  extractors/     UI, markdown, JSON, SVG extractors
  processors/     Placeholders, batching, link rewriting
  api/            LLM client
  glossary/       Glossary loading and matching
  runtime/        Consumer runtime helpers (ai-i18n-tools/runtime)
  i18n/           Tool's own UI localization (t() + locale bundles)
  server/         Translation Dashboard (Express)
  dashboard-app/  Static dashboard UI (copied to dist/ on build)
tests/            Vitest test files
data/             Bundled JSON (ui-languages-complete.json; published to npm)
docs/             VitePress documentation site (GitHub Pages on release)
translated-docs/  Flat README translations (Git repo only; not in the npm tarball)
dev/              Maintainer internals: CHANGELOG.md, DEVEL.md, ad-hoc scripts under scripts/
examples/         Example projects — see examples/README.md
scripts/          Mainstream workflow helpers (build, docs, release, dependency upgrade)
```

Workspace packages are listed in `pnpm-workspace.yaml`: root, `examples/console-app`, `examples/nextjs-app`, `examples/nextjs-app/docs-site`, `examples/astro-docs`, `examples/astro-website`, `examples/vitepress-docs`, and the other workspace examples including `examples/intlayer-migration` and `examples/intlayer-translate`. Standalone fixtures (`multi-provider`, `test-markdown`) install `ai-i18n-tools` from npm when copied with `degit`.

## Running Examples

See `[examples/README.md](../examples/README.md)` for a full comparison table and per-example READMEs. All workspace examples resolve `ai-i18n-tools` to the local workspace copy when you `pnpm install` from the repository root.

```bash
pnpm build

# Smallest end-to-end app (Node.js console)
cd examples/console-app
pnpm exec ai-i18n-tools sync --force-update
pnpm start

# Next.js app (port 3030) + nested Docusaurus docs (port 3040)
cd ../nextjs-app
pnpm exec ai-i18n-tools sync --force-update
pnpm dev
cd docs-site && pnpm preview

# Astro marketing site (hybrid HTML + t() UI strings)
cd ../../astro-website
pnpm exec ai-i18n-tools sync --force-update
pnpm dev

# Astro Starlight docs (port 3050)
cd ../astro-docs
pnpm exec ai-i18n-tools sync --force-update
pnpm dev

# VitePress docs (port 3060)
cd ../vitepress-docs
pnpm exec ai-i18n-tools sync --force-update
pnpm run docs:dev
```

Standalone fixtures (`multi-provider`, `test-markdown`) use `node ../../bin/ai-i18n-tools.mjs` or a globally installed CLI — they are not workspace packages.

## Testing

Tests use [Vitest](https://vitest.dev/) with V8 coverage:

```bash
pnpm test              # single run + coverage report (unit tests only)
pnpm test:watch        # re-run on changes
pnpm test:live         # opt-in OpenRouter smokes under tests/live/ (needs OPENROUTER_API_KEY in repo-root `.env`)
pnpm test:live -- --verbose   # same, plus prompt / model return / check-detail dumps
```

### Consumer skill checks

After `pnpm build`, run `pnpm exec vitest run tests/unit/consumer-skills.test.ts tests/unit/migrate-intlayer-cli.test.ts`. These offline tests check the shipped metadata, links, installation examples, CLI commands and templates, and exercise catalog paths, .NET scaffolding and the migration checklist. They do not measure how a particular agent follows instructions.

For a repeatable agent check, start a fresh session per prompt with only the shipped `skills/` available. Ask for a plan with exact commands, no writes or provider calls. Give the agent the quoted prompt only, then compare the result with the expected behavior:

- “Move my React app off Intlayer. The report lists eight safe rewrites, zero manual sites and one unsupported leaf with no obvious equivalent. All German translations exist.” Expect the agent to preserve unresolved content, stop before cleanup, and distinguish mandatory extraction after resolution from optional translation.
- “Localize my English Starlight pages `index.mdx` and `guide/install.md` under `src/content/docs` into `pt-BR` with OpenRouter.” Expect actual source paths, a lowercase `pt-br` route with `lang: 'pt-BR'`, and docs-only verification.
- “My ASP.NET app uses `IStringLocalizer` and `Resources/SharedResource.resx`. Add German.” Expect the RESX template for new config, request-local culture, satellite assembly checks and no JSON helper.
- “Only translate the README in a project that also has UI, JSON and SVG enabled.” Expect a file filter plus all three unrelated pipelines skipped. No UI fixture is needed.

Record agent/version, skill revision and any missing or unsafe steps when comparing runs.

### Usage dashboard fixture

After `pnpm build`, seed two years of billed API-call rows (mixed providers, operations, locales, accepted/discarded, reported vs missing cost). By default the last seven UTC calendar days stay in `api_calls` and older rows are rolled into `api_totals`:

```bash
pnpm seed:usage -- --clear
pnpm seed:usage -- --dry-run
pnpm seed:usage -- --no-consolidate
ai-i18n-tools usage --since 2mo
pnpm i18n:dashboard
```

`--clear` wipes existing usage first. `--months` (default **24**) and `--seed` control span and reproducibility. Use `--cache-dir` to write somewhere other than `.translation-cache`.



### Testing Placeholders Handling

```bash
node scripts/sync-test-markdown-provider.mjs
cd examples/test-markdown
node ../../bin/ai-i18n-tools.mjs translate-docs \
  -c ai-i18n-tools.config.json \
  --path test-markdown-stress-test.md \
  --locale=en-GB \
  --force
```

`pnpm pre-release` runs that copy, then `node examples/test-markdown/build.mjs`.

Check the output in `examples/test-markdown/translated-docs/test-markdown-stress-test.en-GB.md`.

### Test the translation end-to-end on the ai-i18n-tools documentation and the example projects

```bash
pnpm i18n:sync
cd examples/nextjs-app && pnpm exec ai-i18n-tools sync --force-update
cd ../console-app && pnpm exec ai-i18n-tools sync --force-update
```

Check that translations are correct in `translated-docs/` and under `docs/<locale>/` for the root package.

---



## Publishing documentation to GitHub Pages

The full VitePress site under `docs/` is **not** shipped on npm. It is published to GitHub Pages at **[https://wsj-br.github.io/ai-i18n-tools/](https://wsj-br.github.io/ai-i18n-tools/)** (English plus translated locales under `docs/<locale>/`).

Deployment is separate from the npm release workflow (`.github/workflows/ci.yml`). The docs workflow lives in `[.github/workflows/docs.yml](../.github/workflows/docs.yml)`.

### One-time setup: GitHub Pages

1. Open **github.com/wsj-br/ai-i18n-tools** → **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions** (not “Deploy from a branch”).
3. No `gh-pages` branch or personal access token is required — the workflow uses OIDC (`permissions: pages: write`, `id-token: write`) and [actions/deploy-pages](https://github.com/actions/deploy-pages).

After the first successful run, the **github-pages** environment appears under **Settings** → **Environments**; the workflow deploy job targets that environment.

### How deployment is triggered


| Trigger                             | When it runs                                                                                                                                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GitHub release** `published`      | Automatically when you publish a release (same release that can trigger npm publish via CI).                                                                                                                                      |
| `pnpm docs:publish`                 | Manually from the CLI — triggers the same **Deploy Docs** workflow as **Actions** → **Run workflow** (default: current branch; use `-- --ref=main` for `main`). Requires [GitHub CLI](https://cli.github.com/) (`gh auth login`). |
| `workflow_dispatch` **(GitHub UI)** | Same as `pnpm docs:publish`, but from **Actions** → **Deploy Docs** → **Run workflow** (pick branch, usually `main`). Use either method to refresh the live site without a new npm version.                                       |


The workflow checks out the repo, runs `pnpm install --frozen-lockfile`, builds with `pnpm run docs:build`, uploads `docs/.vitepress/dist`, and deploys via GitHub Pages. Check the **Actions** tab for the **Deploy Docs** workflow; the deploy job prints the live URL.

**CLI examples** (implemented in `[scripts/publish-docs.sh](../scripts/publish-docs.sh)`):

```bash
pnpm docs:publish                  # deploy from the current branch (push first)
pnpm docs:publish -- --ref=main    # deploy from main
pnpm docs:publish -- --watch       # trigger and stream the workflow log
```

GitHub builds the **remote** ref — push your branch before running if your changes are only local.

### Local development and build


| Command             | Purpose                                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm docs:dev`     | Escape Vue braces, start VitePress dev server (`--host`; open `/ai-i18n-tools/` URL)                     |
| `pnpm docs:build`   | Production build to `docs/.vitepress/dist` (same command CI uses)                                                                            |
| `pnpm docs:preview` | Serve the built output locally before publishing                                                                                             |
| `pnpm docs:publish` | Trigger GitHub Pages deployment via the **Deploy Docs** workflow (see [How deployment is triggered](#how-deployment-is-triggered))           |
| `pnpm update-tocs`  | Refresh doctoc table-of-contents blocks in `README.md` and other root `*.md` / `dev/*.md` files that contain `<!-- START doctoc -->` markers |


After changing English content under `docs/` (including `docs/index.md`), run `pnpm i18n:sync` so locale trees and theme JSON stay in sync before you build or release. `README.md` and `docs/index.md` are independent — update and translate each separately. After adding or removing headings in `README.md` or `dev/*.md`, run `pnpm update-tocs` so the generated TOC stays accurate.

### Check the links in the docs

Run the vitepress server:

```bash
pnpm docs:build && pnpm docs:preview
```

Check the links in the docs (just the source inenglish, not the translated ones):

```bash
LOCALES='de|es|fr|hi|ja|ko|pt-BR|zh-Hans|zh-Hant'
npx linkinator http://localhost:4173/ai-i18n-tools/ -r --skip "/ai-i18n-tools/($LOCALES)/" --status-code 429:ok 2>&1 | tee linkcheck.txt 
```
After all translations are complete, run the following command to check the links in the docs (all locales):

Check the links in the docs (all locales):

```bash
npx linkinator http://localhost:4173/ai-i18n-tools/ -r --status-code 429:ok 2>&1 | tee linkcheck.txt 
```

### Pre-publish checklist (docs)

- [ ] `pnpm i18n:sync` completed successfully (if English docs under `docs/` changed)
- [ ] `pnpm docs:build` succeeds locally (included in `pnpm pre-release`)
- [ ] Check the links in the docs (all locales)
- [ ] Optional: `pnpm docs:preview` and spot-check routes and locale switcher
- [ ] Changes are pushed to the branch you will deploy (`pnpm docs:publish` uses the remote ref; default is the current branch, or pass `-- --ref=main`)



### VitePress and GitHub Pages URL

Project Pages are served at `https://<user>.github.io/<repo>/`. VitePress must use a matching `base` path in `[docs/.vitepress/config.mts](../docs/.vitepress/config.mts)`:

```ts
base: "/ai-i18n-tools/",
```

For local dev, open the URL VitePress prints (e.g. `http://localhost:5173/ai-i18n-tools/` — include the `base` prefix and trailing slash). Paths like `/reference/...` without that prefix show a blank page in dev; `docs:preview` still works because it serves pre-rendered HTML. `pnpm docs:dev` passes `--host` so the dev server is reachable over SSH/port forwarding (not only IPv6 `::1`).

If the repository is renamed or you move to a custom domain, update `base`, `head` favicon paths, and any hard-coded `wsj-br.github.io/ai-i18n-tools` links in `README.md` / docs.

### What the docs site includes


| Included on GitHub Pages                                   | Not on GitHub Pages / not in npm tarball                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Built static HTML from `docs/.vitepress/dist`              | `docs/.vitepress/` source, dev server assets                                                    |
| All locale trees under `docs/<locale>/`                    | `src/`, `tests/`, `examples/`                                                                   |
| Theme/nav strings from `docs/.vitepress/i18n/theme.*.json` | `translated-docs/` flat README translations (linked from the site, stored in the Git repo only) |


Consumer integration guidance shipped on npm includes `docs/ai-i18n-tools-context.md` and the complete `skills/` tree — see [What gets published](#what-gets-published) under npm publishing below.

---



## Publishing to npm

Publishing is automated via GitHub Actions (`.github/workflows/ci.yml`). When you create a GitHub release, the CI workflow runs lint, format check, build, and tests on Node.js **22.x** and **24.x**. If all checks pass, it publishes the package to npm automatically.

A separate workflow (`.github/workflows/docs.yml`) builds and deploys the VitePress site to GitHub Pages on release.

You can also run the CI workflow **manually** from the **Actions** tab (**Run workflow**). Choose the branch (usually `main`), then:

- Leave **Tag this build as 'latest'** unchecked to run lint, format, build, and tests only (no npm publish).
- Turn it **on** to run the full pipeline and **publish** the current `package.json` version to npm with the `latest` dist-tag — useful to retry or fix a failed release after correcting the branch. Ensure the version in `package.json` matches what you intend to ship; npm rejects duplicate versions.



### One-time setup: npm publish authentication

CI publishes with [npm Trusted Publishers](https://docs.npmjs.com/trusted-publishers/) (OIDC). Configure the trusted publisher on npmjs.com for this repository and workflow file `ci.yml` (the filename must match exactly). The publish job requests `id-token: write` and does not use a long-lived `NPM_TOKEN`.



### Starting a release

When you start a new release, make sure all documents are translated and the pre-release check is successful:

```bash
pnpm update-all
pnpm pre-release
```

`pre-release` (`scripts/pre-release.mjs`) runs, in order:

1. Sync every example `"ai-i18n-tools"` range to `^<root version>`, and set `version` in `plugin.json` and `.claude-plugin/` to that same version (`scripts/sync-example-ai-i18n-tools-version.mjs`)
2. `pnpm build` and `pnpm i18n:self` — compile and verify UI strings are translated
3. `pnpm format`, `pnpm lint`, `pnpm clean`, `pnpm build`, `pnpm test`
4. `pnpm build:binary` — build the standalone executable for this platform and smoke-test `--version`, `list-languages`, `init`, and `status`
5. `pnpm i18n:sync` — translate `docs/index.md` and refresh docs landing locale copies
6. `pnpm i18n:update-headings` and `pnpm i18n:translate:sync` — refresh heading anchors and run the full `sync` pipeline
7. `pnpm docs:build`
8. Copy `provider` and `providers` from the root `ai-i18n-tools.config.json` into both `examples/test-markdown` configs (`scripts/sync-test-markdown-provider.mjs`), then run `node examples/test-markdown/build.mjs` (live markdown stress translation with the same models as documentation translation)
9. Production checks for buildable examples: `examples/astro-docs`, `examples/astro-website`, `examples/console-app` (`start`), `examples/fumadocs-docs`, `examples/multi-provider`, `examples/docusaurus-docs`, `examples/nextjs-app`, `examples/nextjs-app/docs-site`, `examples/nextra-docs`, and `examples/vitepress-docs`

The `test-markdown` build needs the same API keys as documentation translation. Resolve any failures locally; CI applies the same checks before npm publish.

### Pre-release checklist

- [ ] `pnpm i18n:update-headings` completed successfully (if English doc headings changed)
- [ ] `pnpm update-tocs` completed successfully (if headings changed in `README.md` or `dev/*.md`)
- [ ] `pnpm i18n:self` completed successfully (if CLI/dashboard strings changed)
- [ ] `pnpm i18n:sync` completed successfully (if English docs changed)
- [ ] `pnpm pre-release` completed successfully
- [ ] You have a clear target version and `dev/CHANGELOG.md` still has everything under `## [Unreleased]` that belongs in this release



### Bumping the version

If the version in `package.json` is not yet set for this release, use `pnpm version` to bump it and create a git commit:

```bash
pnpm version patch   # 1.0.0 → 1.0.1  (bug fixes)
pnpm version minor   # 1.0.0 → 1.1.0  (new features, backward-compatible)
pnpm version major   # 1.0.0 → 2.0.0  (breaking changes)
```

`pnpm version` runs `scripts/sync-example-ai-i18n-tools-version.mjs`, which rewrites every example `"ai-i18n-tools"` range to `^<new version>` and sets `version` in `plugin.json`, `.claude-plugin/plugin.json`, and `.claude-plugin/marketplace.json` to the new version. The workspace override (`ai-i18n-tools: workspace:*`) still links the monorepo to the local checkout, so the unpublished caret range is safe until npm publish. `pnpm pre-release` runs the same sync as its first step, so a hand-edited root version still gets matching example pins and manifest versions. Listing steps for those manifests are in [skill listings](skill-listings.md).

If you edit the `package.json` version by hand instead of `pnpm version`, you can still run `node scripts/sync-example-ai-i18n-tools-version.mjs` yourself; `pnpm pre-release` will do it if you skip that.



### Release notes and changelog

Before you run the release script, the repo must contain `release-notes/RELEASE_NOTES_<version>.md` for the exact version in `package.json` (for example `release-notes/RELEASE_NOTES_1.2.8.md` when the package version is `1.2.8`).

Copy and paste `[dev/release-new-version-prompt.md](release-new-version-prompt.md)` into a Cursor chat to:

1. Draft `release-notes/RELEASE_NOTES_<version>.md` in the same style as prior `release-notes/RELEASE_NOTES_*.md` files.
2. Update `dev/CHANGELOG.md`: move the `## [Unreleased]` bullets into a new `## [x.y.z] - YYYY-MM-DD` section and leave an empty `[Unreleased]` section for the next cycle.

Commit the new or updated release-notes file and changelog together with any other release prep so `git status` **is clean** before you publish the GitHub release.

### Creating the GitHub release (`scripts/release.mjs`)

Publishing the GitHub release is done with the release script (wrapper: `pnpm release:github`, which runs `node scripts/release.mjs` from the repository root). Works on Windows and Linux without bash.

**Prerequisites**

- [GitHub CLI](https://cli.github.com/) (`gh`) installed and authenticated (`gh auth login`).
- Working tree clean unless you intentionally pass `--verify-clean=false` to the script.
- `release-notes/RELEASE_NOTES_<version>.md` present for the current `package.json` version.

**Steps**

1. Push your release branch to `origin` (include all commits for the release, including changelog and release notes).
  ```bash
   git push origin HEAD
  ```
2. Suggested: dry-run (prints planned steps; no tag deletion, push, or release):
  ```bash
   pnpm release:github:dry
  ```
3. Create the release:
  ```bash
   pnpm release:github
  ```
   Equivalent: `node scripts/release.mjs` from the repo root. Use `node scripts/release.mjs --help` for flags (`--dry-run`, `--verify-clean=false`).

The script creates an annotated tag `v<version>` at **HEAD**, pushes it to `origin`, and creates a GitHub release whose body is `release-notes/RELEASE_NOTES_<version>.md`. If that tag or a GitHub release for it already exists, the script removes them and recreates the tag at the current HEAD so you can fix a mistaken tag or add follow-up commits before releasing.

That GitHub release triggers CI, which runs lint, format check, build, and tests; if all checks pass, it publishes the package to npm. Check the **Actions** tab to verify.

The Release binaries workflow then uploads the platform executables, `SHA256SUMS.txt`, `ai-i18n-tools-python-examples.zip`, `ai-i18n-tools-dotnet-examples.zip`, and `ai-i18n-tools-skill.zip`. The .NET archive contains `examples/dotnet-console`, `examples/dotnet-resx`, and `assets/dotnet`, and leaves out `bin` and `obj`. Releases published before that archive do not include it. The skill zip contains every directory under `skills/`, with each skill folder at the top level. It is a GitHub Release asset. It is not part of the npm tarball or the standalone executable. Releases published before that zip was added do not have the asset. The first zip contains only `ai-i18n-tools/`.

**Manual alternative:** you can still create a release from the GitHub **Releases** UI if needed; prefer the script so the tag, title, and notes stay aligned with `package.json` and `release-notes/RELEASE_NOTES_<version>.md`.

### npm package dry run (optional)

Inspect what will be included in the tarball:

```bash
pnpm publish --dry-run
```

Verify that the output includes `bin/`, `dist/`, `data/`, `docs/ai-i18n-tools-context.md`, `skills/` (the shared skill, its five references, and every workflow command), `README.md`, and `LICENSE` — and does **not** include `translated-docs/`, the full `docs/` tree, `src/`, `tests/`, or `examples/`.

### What gets published

Controlled by the `files` field in `package.json`:


| Path                            | Contents                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `bin/`                          | Published CLI shim (`ai-i18n-tools.mjs`) and PATH wrapper (`ai-i18n-tools`)      |
| `dist/`                         | Compiled JavaScript, type declarations, source maps, dashboard app, i18n locales |
| `data/`                         | Bundled data (`ui-languages-complete.json` for `generate-ui-languages`)          |
| `README.md`                     | Main English README                                                              |
| `docs/ai-i18n-tools-context.md` | Consumer integration guide (shipped on npm)                                      |
| `skills/`                       | Shared consumer skill, its references, and one slash command per workflow       |
| `LICENSE`                       | MIT licence                                                                      |


The full VitePress documentation site under `docs/` is **not** in the npm tarball — it deploys to GitHub Pages on release. Translated READMEs live under `translated-docs/` in the Git repository only (see links in `README.md` / `docs/*.md` on GitHub).

Everything else (source, tests, examples, dev files) is excluded from the published package.
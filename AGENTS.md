# Purpose

This repository contains a Node/TypeScript CLI, an injected Electron host and game adapter, and a Shadow DOM companion overlay. Read [README.md](README.md) for player installation and operations, [CONTRIBUTING.md](CONTRIBUTING.md) for the data commands and the data sheet, [PRODUCT.md](PRODUCT.md) for product intent, and [DESIGN.md](DESIGN.md) for UI rules. `.impeccable/design.json` carries the active overlay constraints (WCAG 2.2 AA, Shadow DOM, zero dependencies, no gradients, no glass, no custom scrollbars, no decorative motion, no native queued-action integration); it is tracked, so read it before changing the overlay.

This repository has no `docs/plans/` directory and no plan lifecycle of its own.

After a game update, follow the [game-update skill](.agents/skills/game-update/SKILL.md).

## Commands

Use Node 24 for development, matching CI, and start with `npm ci`.

- Scoped loop: `node scripts/embed-runtime.mjs && node --test tests/<area>/<file>.test.ts`
- CI source gates: `npm test` and `npx tsc --noEmit`, as separate commands.
- Package build: `npm run build`
- Run `npm run build` before using `node dist/cli.js`. The build writes the ignored `dist/` directory. `npm ci` and `npm test` do not.

There is no lint or format script and no ESLint, Prettier, or Biome config. Do not invent one or treat one as a gate.

Runtime npm dependencies are intentionally absent. Bun is required for the standalone release build and is also one of the two supported SQLite drivers: `src/lib/sqlite.ts` loads `bun:sqlite` under Bun and `node:sqlite` otherwise. `npm test` and `npm run build` embed runtime assets as a side effect.

Playwright is a devDependency, but `npm ci` does not install its browser. The live wrappers require `npx playwright install chromium` once.

## Architecture

- `src/` contains the CLI, extraction, platform discovery, and patch/state orchestration. `src/model/compile.ts` owns the model schema and its integrity checks, `src/model/sqlite.ts` owns the derived projection, and `src/lib/asar.ts` owns archive reads and packing.
- `runtime/*.cjs` contains the in-game Electron host and adapter.
- `overlay/*.js` contains the UI and direct-action executor. `overlay/engine/*.js` contains model indexing, formulas, planning, simulation, and queue resolution.
- `tests/` mirrors these areas. `scripts/embed-runtime.mjs` embeds runtime and overlay sources into the ignored `src/generated/embedded.ts`.
- Edit `runtime/` and `overlay/` source files, never the generated copy. Treat `dist/` and `runtime/fractured-companion-host-*/` as generated or temporary. `tests/fixtures/fractured-realms/electron/` is the opposite: a hand-maintained patch fixture that `tests/patch/fractured-adapter.test.ts` copies, so editing it changes what the adapter tests prove.
- `package.json` publishes only `dist`, `runtime`, and `overlay`. A refreshed companion pack has `pack.json`, `overlay.js`, `executor.js`, `engine/*.js`, and `data/model.json`.
- Two schema numbers exist and are not interchangeable: `pack.json` is schema version 2, and the model inside it (`data/model.json`) is schema version 1.
- The patched game entry point loads `steamworks.js` from the installed game's own `node_modules`, caching a few files under the game's userData directory. Never add `steamworks.js` to this project's dependencies.

## Game data inspection

Use the running game or a recording of the same build for claims about game behavior. Use the compiled model or pristine renderer bundle to answer read-only questions about game data.

1. If the install, Steam build, archive, or pack is unknown, run `node dist/cli.js doctor --json` after building. See [Find the Steam installation](CONTRIBUTING.md#find-the-steam-installation) for default roots. `src/platform/steam.ts` and `src/platform/state.ts` own discovery. The archive is `<installDir>/resources/app.asar`.
2. Read `<stateDir>/pack/data/model.json` or its SQLite projection at `<stateDir>/model.db`. Use `node dist/cli.js model info` or `node dist/cli.js model sql "SELECT ..."` for read-only queries. A running companion already serves the model without a token at <http://127.0.0.1:48766/companion/data/model.json>.
3. If the model lacks the data, follow `refreshCompanion` in `src/refresh.ts` to select the pristine archive or verified immutable backup. Find the sole `dist/assets/index-*.js` bundle with `listFiles` and read it with `extractFile` from `src/lib/asar.ts`. Use the extraction anchors in `src/extract/registries.ts` and normalization in `src/model/compile.ts`.

Check `model.extraction` before trusting a registry: `unavailable` lists registries this build did not yield, and `integrity` lists failed cross-registry checks. `model info` prints both on an `extraction:` line. A registry can be legitimately empty, and `prestige` is `null` rather than empty when it is unavailable.

Say whether a data claim comes from the model or the renderer bundle. IDs and tier names are not evidence of an unmodeled requirement.

## Tests

- Overlay changes map to `tests/overlay/*.test.ts`. Engine changes also map to `tests/overlay/engine/engine.test.ts`, which that glob does not cover.
- CLI, patch, and platform changes map to the corresponding mirrored test file under `tests/`.
- The real-bundle extraction census is opt-in and is skipped by plain `npm test`. Run it against a pristine archive or its verified immutable backup: `FR_BUNDLE_ASAR=<path to app.asar> node --test tests/extract/registries.test.ts`. It asserts floors and completeness, not exact content counts, so legitimate new game content does not fail it.
- For release binary changes, run `node scripts/smoke-binary.mjs PATH_TO_BINARY` after the exact Bun compile performed by `.github/workflows/release.yml`.
- The [release workflow](.github/workflows/release.yml) checks standalone binaries for Windows x64, Linux x64, macOS arm64, and macOS x64. A local Bun build checks only its target.

## Safety boundaries

Run local builds, source tests, and read-only inspections without asking. A data-only question does not authorize launching or patching the game.

- Use `refresh --no-patch` to regenerate the pack and, with SQLite available, `model.db` from the pristine archive or its verified immutable backup. It writes only the state directory and does not require save backup or live validation.
- `export-sheets --dry-run` needs `model.db` and a SQLite driver. Ask before publishing with `npm run export-sheets`, because it rewrites the canonical shared spreadsheet and prunes obsolete model tabs. See [Publish the data sheet](CONTRIBUTING.md#publish-the-data-sheet). A successful publish from environment variables also records the spreadsheet ID under `~/.config/fractured-realms-companion/`. Publishing does not patch the archive or require save backup or live validation.
- Run patching `refresh`, `restore`, `launch`, and `relaunch` only when explicitly authorized. They mutate the installed archive or drive the live game.
- Ask before `npm run validate:live` or `npm run screenshots` because they drive the live game. Live validation patches unless given `--no-refresh` and also accepts `--keep-open`, `--skip-backup-check`, and `--fresh`. Run `npm run backup-saves` first. The validator checks for a backup manifest newer than 24 hours but does not take a backup. Screenshots require an already refreshed game and replace `docs/screenshots/*.webp`. The `--export-save` mode replaces `docs/screenshots/fixture-save.json`.

Preserve fail-closed fingerprint, metadata, backup, foreign-marker, and source-anchor checks. Never hand-edit or unpack and repack a game archive in this workflow. Never bypass native-game refusal checks or read, write, or depend on the game's native `actionQueue`. Report the exact anchor named in a refusal rather than loosening the check.

Extraction is the one deliberate exception to fail-closed, and it has its own rules:

- Anchors in `src/extract/registries.ts` must key on game content (ids, object keys, player-visible strings) or literal structure, never on a minifier-assigned identifier such as `cb=` or `eM=`: the mangler reassigns those on every game rebuild. `anchor()` enforces this and throws `AnchorHygieneError`.
- Missing `items`, `actions`, `actionGates`, `skills`, or `xp` aborts refresh. Every other missing registry degrades to an empty value, or `null` for `prestige`, and is recorded in `model.extraction.unavailable`. Any `AnchorHygieneError` aborts refresh because it is a bug in the companion rather than a game change.
- `compileModel` additionally reports cross-registry findings under exactly four names: `item-refs`, `skill-refs`, `shop-prices`, and `xp-curve`.
- Refresh reports `Incomplete game data for this build:` and exits 0 when optional data is missing. `doctor` reports `WARN` in its `model` row. Only `FAIL`, not `PASS` or `WARN`, blocks `doctor` and `launch`.
- Patching stays strictly fail-closed.

## Commits and releases

Commits follow [commit-policy](skill://commit-policy). `commitlint.config.cjs` defines the local policy. No hook or CI job runs commitlint, so check the commits with `npx commitlint --from <base> --to HEAD`.

Ask before pushing or publishing. A `v*` tag push publishes the standalone binaries to GitHub Releases and publishes to npm when `NPM_TOKEN` is configured. Follow the [release workflow](.github/workflows/release.yml). [CI](.github/workflows/ci.yml) runs the source gates on Node 24 across Ubuntu, macOS, and Windows for pushes and pull requests.

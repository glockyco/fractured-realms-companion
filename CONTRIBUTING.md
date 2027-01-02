# Contributing

You need Node 24. The tests don't need the game.

```sh
npm ci
npm test
npx tsc --noEmit
npm run build
```

GitHub runs the tests and the type check on Windows, Linux and macOS. After `npm run build`, you can run the companion with `node dist/cli.js` instead of `fractured-companion`.

[`AGENTS.md`](AGENTS.md) describes the parts of the code and the rules for changes. [`PRODUCT.md`](PRODUCT.md) says what the companion is for, and [`DESIGN.md`](DESIGN.md) has the rules for its look.

## Read the game's data

This reads the data without changing the game:

```sh
node dist/cli.js refresh --no-patch
node dist/cli.js model info
node dist/cli.js model sql "SELECT id, level_req FROM actions WHERE skill_id='woodcutting' ORDER BY level_req LIMIT 3"
```

`model info` shows where the data is and what is missing in it. The data is a JSON file and a SQLite database made from it.

## Find the Steam installation

The companion looks for Steam in the usual places and in all its library folders. [`steam.ts`](src/platform/steam.ts) lists them. On a Mac, it looks in the CrossOver bottle `Steam`. Use `--steam-root` or `--bottle` if your game is somewhere else.

## Test with the real game

`npm run validate:live` and `npm run screenshots` start the real game. The first one also changes its files. They don't work with version 0.4.0 of the game yet.

Read the [safety rules](AGENTS.md#safety-boundaries) first. Run `npx playwright install chromium` once, and `npm run backup-saves` each time before you use them. The backup only works on a Mac with the CrossOver bottle `Steam`. `npm run screenshots` needs a game that `refresh` has changed, and it replaces the pictures in `docs/screenshots`.

## Publish the data sheet

Only the maintainer publishes the sheet for players. Run `node dist/cli.js refresh --no-patch` first, because the sheet is made from that data. Then you can see what would be written, without a Google account:

```sh
npm run export-sheets -- --dry-run
```

To publish your own sheet:

1. Enable the Google Sheets API and create a service account with a JSON key.
2. Create a spreadsheet and share it with this account as Editor.
3. Set `FRACTURED_SHEETS_CREDENTIALS` to the path of the key and `FRACTURED_SHEETS_SPREADSHEET_ID` to the ID of the spreadsheet.
4. Run `npm run export-sheets`. It remembers the ID for the next time.

> [!CAUTION]
> This overwrites the tabs with the game's data and deletes every other tab. Keep your own notes in another spreadsheet.

The [text of the Steam guide](docs/steam-guide/README.md) about the sheet is in this repository too.

## Release

Ask the maintainer first. Pushing a tag such as `v0.3.0` starts the [release workflow](.github/workflows/release.yml), which builds the files for all systems and publishes them on GitHub. If the repository has the secret `NPM_TOKEN`, it also publishes the package on npm.

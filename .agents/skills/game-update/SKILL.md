---
name: game-update
description: Bring the companion to a new version of Fractured Realms, from saving the old data through extraction, comparison, fixes and checks to the patch, the data sheet, the Steam guide and a release. Use when Steam has updated the game or refresh reports incomplete game data.
---

# Update the companion to a new version of Fractured Realms

Read the common rules first: `skill://game-update-steps`. If your agent can't open that address, read [the same file on GitHub](https://github.com/glockyco/omp-agent-setup/blob/main/plugin/skills/game-update-steps/SKILL.md). If you can read neither, the steps below are enough. Ask the maintainer before you publish anything.

Run the commands from the repository root with Node 24. Run `npm ci` and `npm run build` first, and build again after each change of the code. [AGENTS.md](../../../AGENTS.md) explains the model, the tests and what needs permission. The [README](../../../README.md) explains the commands for players.

`refresh` without `--no-patch` changes the installed game, and so does `relaunch`. Use them only when the maintainer has said yes to patching the game. `refresh --no-patch` needs no permission.

## 1. Keep the old version and install the new one

Every `refresh` overwrites the data of the version before, so save that data first.

1. Run `node dist/cli.js model info`. It prints the build number of the extracted data.
2. Look for that number in `~/Documents/game-data/fractured-realms/`, the maintainer's folder for old data. If it is missing, run `npm run save-game-data`. The command copies `model.json` and `model.db` and changes nothing in the state directory.
3. Look at `version.json` in the saved folder. If Steam has already installed another build, `version` is `null`. Enter the old game version by hand.
4. Close the game and update it in Steam. Compare `buildid` in `appmanifest_3789070.acf` with the public build. Save the patch notes.

## 2. List what changed

Read the patch notes and write down what each line can mean for the data, the planner and the overlay. The game's code is one minified file, and the project has no command that compares two versions of it. AGENTS.md describes how to read that file. The data is compared in step 3.

## 3. Read the game's data again

1. Run `node dist/cli.js refresh --no-patch`. If it stops with an error, repair the extraction as step 4 describes.
2. Read the whole output. An incomplete result also exits with 0. The output then has the line `Incomplete game data for this build:` with the names of what is missing. If that line appears, repair the extraction as step 4 describes, build, and run the command again.
3. Commit the repairs, then run `npm run save-game-data`. Use the same checkout as for the refresh, because `version.json` names its last commit that changed `src/`. A name that ends in `-dirty` means that `src/` had changes without a commit.
4. Compare the two saved versions. Replace `<old>` and `<new>` with the build numbers.

   ```sh
   cd ~/Documents/game-data/fractured-realms
   diff <(sqlite3 <old>/export/model.db .dump | sort) <(sqlite3 <new>/export/model.db .dump | sort)
   ```

   Each line is one row of a table and begins with the table's name. A line with `<` is only in the old version and a line with `>` only in the new one. A changed row appears in both.
5. Explain every row that is gone and every table that is suddenly empty. If `commit` differs in the two `version.json` files, a change can also come from our extraction.

## 4. Fix what is affected and look for new things

### Repair the extraction

The anchors in `src/extract/registries.ts` find the data in the game's code. They use its IDs, object keys and texts, never the short names that its build tool makes. AGENTS.md has [the rules for them](../../../AGENTS.md#safety-boundaries).

- Find out whether the game removed the data or only moved it. Read the place in the new code before you change an anchor.
- If an anchor matches several places, make it more exact. Don't take the first match, and don't remove a check so that the command passes.
- Add a test with the new form of the code to `tests/extract/registries.test.ts`.
- If a part can't be repaired, tell the maintainer which data is missing and what players lose.

If patching refuses the new build, repair the anchor that the error names in `src/patch/fracturedAdapter.ts`. Never go around a refusal.

Before you repair an anchor of the entry file, find out how the game stores its saves. The companion runs the game in the browser, so the saves have to work there too. Since version 0.4.0 the game keeps them in files and reads them through `electronAPI.saves`. The companion doesn't offer that yet, so patching refuses this version at the anchor `save-game`. A patch that only skips the anchor would start the game without the player's saves.

### Look for new things

- `refresh` reports only missing data that it already knows. Look in the patch notes and in the game's code for new skills, currencies, shops and kinds of items. Version 0.4.0 added Necromancy and Expeditions, and both needed new tables.
- Compare changed game rules with the formulas in `overlay/engine/formulas.js` and the rest of `overlay/engine/`. These are written by hand, so no command finds an old rule there.
- Give a new table a description in `TABLE_DESCRIPTIONS` in `scripts/export-sheets.mjs`.

## 5. Check the result

1. Run `npm test` and `npx tsc --noEmit`.
2. Run the extraction test against the new archive, as [AGENTS.md](../../../AGENTS.md#tests) describes. `npm test` skips it.
3. Run `node dist/cli.js doctor`. The row `model` has to say `PASS`. `WARN` means that data is missing, although `doctor` doesn't count it as a failure. The row `archive` says `FAIL` until the game is patched.
4. When the maintainer has said yes to patching, close the game and run `node dist/cli.js refresh`. Read its output for missing data again. After that, no row of `doctor` may say `FAIL`.
5. Ask before you start the game. Then look up a changed item in the companion and plan an action that uses it.

## 6. Show one card

An update of the maintainer's own game needs no card beyond the yes to patching. Show one card before you publish the sheet, the guide or a release. Put these things on it:

- the changed data and the result of `npm run export-sheets -- --dry-run`
- the old and the new numbers in the Steam guide
- the version number of a release and what it changes for players
- what is missing in the data and what you couldn't test

## 7. Publish and say that it is up to date

| What | When it has to follow | How |
| --- | --- | --- |
| Data sheet | After every new build, because its Overview tab names the build | `npm run export-sheets`, see [CONTRIBUTING.md](../../../CONTRIBUTING.md#publish-the-data-sheet) |
| Steam guide | When a number in its text changed, such as the items, tabs or rows | Correct [the source](../../../docs/steam-guide/README.md) and the guide on Steam together, after the sheet |
| Release | When `src/`, `runtime/` or `overlay/` changed, because players need the new program to get the repair | A `v*` tag, see [Commits and releases](../../../AGENTS.md#commits-and-releases) |

If the old release reads and patches the new build without missing data, players only run `refresh` again and no release is needed.

Open the sheet after publishing and check the build number on the Overview tab. Read the numbers in the guide on Steam once more.

Keep the data of the build that the published sheet uses and of the one before it. Delete an older folder in `~/Documents/game-data/fractured-realms/` only when everything is published and checked, and show the maintainer first what you will delete.

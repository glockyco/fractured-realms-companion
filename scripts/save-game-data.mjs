#!/usr/bin/env node
// Copy the extracted game data out of the state directory into the maintainer's
// folder ~/Documents/game-data/fractured-realms/<Steam build>/, because the next
// refresh overwrites it. Players never run this: it is not part of the package.
import { execFileSync } from 'node:child_process';
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readSteamManifest } from '../src/lib/acf.ts';
import { extractFile } from '../src/lib/asar.ts';
import { discoverInstall } from '../src/platform/steam.ts';
import { stateDir } from '../src/platform/state.ts';

/** The last commit that changed the extraction, with `-dirty` when src/ has uncommitted changes. */
function exporterCommit() {
  const git = (...args) => execFileSync('git', args, { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' }).trim();
  return git('log', '-1', '--format=%H', '--', 'src') + (git('status', '--porcelain', '--', 'src') ? '-dirty' : '');
}

/** The version the installed game gives itself, or null when Steam has already installed another build. */
function installedVersion(build) {
  const install = discoverInstall();
  if (readSteamManifest(install.manifestPath).buildid !== build) return null;
  return JSON.parse(extractFile(join(install.installDir, 'resources', 'app.asar'), 'package.json').toString('utf8')).version;
}

/** Save the model in `state` as `<root>/<build>/`, replacing an earlier copy of the same build. */
export function saveGameData({
  state = stateDir(),
  root = join(homedir(), 'Documents', 'game-data', 'fractured-realms'),
  gameVersion = installedVersion,
  commit = exporterCommit,
} = {}) {
  const modelPath = join(state, 'pack', 'data', 'model.json');
  const pack = JSON.parse(readFileSync(join(state, 'pack', 'pack.json'), 'utf8'));
  const build = pack.build_id;
  if (!/^\d+$/.test(build)) throw new Error(`pack.json has no Steam build number: ${build}`);
  const modelBuild = JSON.parse(readFileSync(modelPath, 'utf8')).build_id;
  if (modelBuild !== build) throw new Error(`pack.json is from build ${build}, but model.json is from build ${modelBuild}`);

  const version = {
    game: 'Fractured Realms',
    app: '3789070',
    build,
    version: gameVersion(build),
    exported: pack.generated_at,
    commit: commit(),
  };

  mkdirSync(root, { recursive: true });
  const stage = mkdtempSync(join(root, `.${build}-`));
  try {
    const database = join(state, 'model.db');
    mkdirSync(join(stage, 'export'));
    copyFileSync(modelPath, join(stage, 'export', 'model.json'), constants.COPYFILE_FICLONE);
    // refresh writes no model.db where Node has no SQLite driver.
    if (existsSync(database)) copyFileSync(database, join(stage, 'export', 'model.db'), constants.COPYFILE_FICLONE);
    writeFileSync(join(stage, 'version.json'), `${JSON.stringify(version, null, 2)}\n`);
    const target = join(root, build);
    rmSync(target, { recursive: true, force: true });
    renameSync(stage, target);
    return { target, version };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { target, version } = saveGameData();
  console.log(`Saved the data of build ${version.build} in ${target}`);
  if (version.version === null) console.log('Steam has already installed another build. Add the game version to version.json by hand.');
}

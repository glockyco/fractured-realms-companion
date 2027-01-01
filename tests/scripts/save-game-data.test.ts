import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveGameData } from '../../scripts/save-game-data.mjs';

function fixture(t: test.TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'frc-save-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const state = join(dir, 'state');
  const root = join(dir, 'game-data', 'fractured-realms');
  mkdirSync(join(state, 'pack', 'data'), { recursive: true });
  const refresh = (packBuild: unknown, modelBuild: unknown, item: string) => {
    writeFileSync(join(state, 'pack', 'pack.json'), JSON.stringify({ schema_version: 2, build_id: packBuild, generated_at: '2026-12-31T10:02:10.121Z' }));
    writeFileSync(join(state, 'pack', 'data', 'model.json'), JSON.stringify({ build_id: modelBuild, item }));
    writeFileSync(join(state, 'model.db'), item);
  };
  const save = () => saveGameData({ state, root, gameVersion: () => '0.4.0', commit: () => 'abc' });
  return { state, root, refresh, save };
}

test('each build gets its own folder and a second save replaces only its own build', (t) => {
  const { state, root, refresh, save } = fixture(t);
  refresh('100', '100', 'twig');
  save();
  refresh('200', '200', 'log');
  save();
  refresh('200', '200', 'plank');
  rmSync(join(state, 'model.db'));
  save();

  assert.deepEqual(readdirSync(root).sort(), ['100', '200']);
  assert.equal(readFileSync(join(root, '100', 'export', 'model.db'), 'utf8'), 'twig');
  assert.equal(JSON.parse(readFileSync(join(root, '200', 'export', 'model.json'), 'utf8')).item, 'plank');
  assert.equal(existsSync(join(root, '200', 'export', 'model.db')), false, 'a database of the replaced export must not stay');
  assert.deepEqual(JSON.parse(readFileSync(join(root, '200', 'version.json'), 'utf8')), {
    game: 'Fractured Realms',
    app: '3789070',
    build: '200',
    version: '0.4.0',
    exported: '2026-12-31T10:02:10.121Z',
    commit: 'abc',
  });
});

test('data without one clear build number is refused and nothing is written', (t) => {
  const { root, refresh, save } = fixture(t);
  for (const build of [undefined, '', '../100']) {
    refresh(build, build, 'twig');
    assert.throws(save, /no Steam build number/);
  }
  refresh('100', '200', 'twig');
  assert.throws(save, /model\.json is from build 200/);
  assert.equal(existsSync(root), false);
});

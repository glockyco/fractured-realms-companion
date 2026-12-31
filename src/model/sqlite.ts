import { unlinkSync } from 'node:fs';
import { openDatabase } from '../lib/sqlite.ts';
import type { GameModel } from './compile.ts';

// This database is an introspection projection. Nested values not represented
// by a child table are retained as JSON so no model information is lost.
function q(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}
function scalar(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'bigint') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return JSON.stringify(value);
}
function json(value: unknown): string {
  return JSON.stringify(value === undefined ? null : value);
}
function objectEntries(value: unknown): Array<[string, unknown]> {
  return value && typeof value === 'object' ? Object.entries(value as Record<string, unknown>) : [];
}
function insert(db: ReturnType<typeof openDatabase>, table: string, columns: string[], values: unknown[]): void {
  if (!db) throw new Error('database unavailable');
  db.run(`INSERT INTO ${q(table)} (${columns.map(q).join(',')}) VALUES (${columns.map(() => '?').join(',')})`, ...values);
}

function schema(db: NonNullable<ReturnType<typeof openDatabase>>): void {
  db.exec(`
    CREATE TABLE skills (id TEXT PRIMARY KEY, name TEXT, category TEXT, data_json TEXT NOT NULL);
    CREATE TABLE items (id TEXT PRIMARY KEY, label TEXT, icon TEXT, type TEXT, subtype TEXT, desc TEXT, value REAL, art INTEGER, data_json TEXT NOT NULL);
    CREATE TABLE equipment (item_id TEXT PRIMARY KEY, kind TEXT NOT NULL, slot TEXT, style TEXT, def REAL, attack REAL, strength REAL, speed_ms REAL, req_skill TEXT, req_level INTEGER, secret INTEGER, data_json TEXT NOT NULL);
    CREATE TABLE food (item_id TEXT PRIMARY KEY, heal REAL);
    CREATE TABLE enemy_attacks (enemy_id TEXT, name TEXT, weight REAL, mult REAL, msg TEXT, icon TEXT, data_json TEXT NOT NULL);
    CREATE TABLE potions (item_id TEXT PRIMARY KEY, slot TEXT, mult REAL, dur_ms REAL, cd_ms REAL, family TEXT, data_json TEXT NOT NULL);
    CREATE TABLE minions (id TEXT PRIMARY KEY, name TEXT, unlock_level INTEGER, soul_cost REAL, dmg_mult REAL, toughness REAL, role TEXT, flavour TEXT, data_json TEXT NOT NULL);
    CREATE TABLE expedition_routes (id TEXT PRIMARY KEY, name TEXT, level_req INTEGER, crew_req INTEGER, hull_tier_req INTEGER, cost REAL, duration_ms REAL, points REAL, xp REAL, secret INTEGER, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE expedition_crew (name TEXT PRIMARY KEY, role TEXT, level_req INTEGER, cost REAL, effect TEXT, value REAL, data_json TEXT NOT NULL);
    CREATE TABLE expedition_upgrades (part TEXT, tier INTEGER, name TEXT, level_req INTEGER, cost REAL, effect TEXT, value REAL, perk TEXT, data_json TEXT NOT NULL, PRIMARY KEY(part,tier));
    CREATE TABLE expedition_shop (id TEXT PRIMARY KEY, name TEXT, kind TEXT, armour_set TEXT, skill TEXT, level_req INTEGER, points_cost REAL, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE shop (item_id TEXT PRIMARY KEY, price REAL);
    CREATE TABLE actions (id TEXT PRIMARY KEY, skill_id TEXT NOT NULL, name TEXT, level_req INTEGER, xp REAL, interval INTEGER, tool_req TEXT, pattern_req TEXT, prayer_req INTEGER, recipe_scroll TEXT, category TEXT, spot TEXT, metal TEXT, hide TEXT, rune_type TEXT, tier TEXT, target_id TEXT, kill_count INTEGER, combat_req INTEGER, gate_map_id TEXT, gate_skill_level INTEGER, automation TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE action_inputs (action_id TEXT, item_id TEXT, qty REAL);
    CREATE TABLE action_outputs (action_id TEXT, item_id TEXT, qty REAL);
    CREATE TABLE action_rares (action_id TEXT, item_id TEXT, qty REAL, chance REAL);
    CREATE TABLE tools (skill_id TEXT, id TEXT, name TEXT, icon TEXT, cost REAL, level_req INTEGER, xp_bonus REAL, speed_bonus REAL, data_json TEXT NOT NULL, PRIMARY KEY(skill_id,id));
    CREATE TABLE maps (id TEXT PRIMARY KEY, name TEXT, tier TEXT, level_req INTEGER, xp REAL, interval INTEGER, actions_to_chart INTEGER, "group" TEXT, data_json TEXT NOT NULL);
    CREATE TABLE chart_supply_tiers (tier TEXT PRIMARY KEY, label TEXT, color TEXT, supplies_json TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE agility_courses (id TEXT PRIMARY KEY, name TEXT, art TEXT, level_req INTEGER, lap_xp REAL, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE obstacles (course_id TEXT, obstacle_id TEXT, name TEXT, xp REAL, interval INTEGER, data_json TEXT NOT NULL);
    CREATE TABLE bags (id TEXT PRIMARY KEY, size INTEGER, name TEXT, name_key TEXT, cost REAL, agility_req INTEGER, desc_key TEXT, data_json TEXT NOT NULL);
    CREATE TABLE machines (id TEXT PRIMARY KEY, name TEXT, icon TEXT, tinkering_level_req INTEGER, buff_json TEXT NOT NULL, cost_json TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE machine_costs (machine_id TEXT, item_id TEXT, qty REAL);
    CREATE TABLE boons (id TEXT PRIMARY KEY, name TEXT, icon TEXT, input TEXT, level_req INTEGER, xp REAL, grant_pattern TEXT, boon_json TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE restorations (id TEXT PRIMARY KEY, name TEXT, input TEXT, input_qty REAL, output TEXT, level_req INTEGER, xp REAL, materials_json TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE recipe_meals (id TEXT PRIMARY KEY, name TEXT, icon TEXT, recipe_scroll TEXT, scroll_name TEXT, level_req INTEGER, xp REAL, interval INTEGER, output TEXT, heal_amount REAL, inputs_json TEXT NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE seals (id TEXT PRIMARY KEY, skill_id TEXT, name TEXT, data_json TEXT NOT NULL);
    CREATE TABLE seal_buffs (seal_id TEXT, type TEXT, skill_id TEXT, value REAL);
    CREATE TABLE patterns (id TEXT PRIMARY KEY, name TEXT, desc TEXT, from_id TEXT, data_json TEXT NOT NULL);
    CREATE TABLE grand_reward (id INTEGER PRIMARY KEY, name TEXT, icon TEXT, item_id TEXT, gold_qty REAL, all_xp_bonus REAL, data_json TEXT NOT NULL);
    CREATE TABLE buildings (id TEXT PRIMARY KEY, name TEXT, icon TEXT, skill TEXT, col INTEGER, row INTEGER, reveal_level INTEGER, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE building_upgrades (building_id TEXT, level INTEGER, label TEXT, costs_json TEXT NOT NULL, unlocks_json TEXT, data_json TEXT NOT NULL, PRIMARY KEY(building_id,level));
    CREATE TABLE building_upgrade_costs (building_id TEXT, level INTEGER, item_id TEXT, qty REAL);
    CREATE TABLE outpost_xp (outpost_id TEXT, level INTEGER, skill_id TEXT, bonus REAL);
    CREATE TABLE zones (id TEXT PRIMARY KEY, name TEXT, icon TEXT, art TEXT, level_req INTEGER, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE enemies (zone_id TEXT, id TEXT, name TEXT, icon TEXT, level INTEGER, hp REAL, attack_speed REAL, max_hit REAL, defence_level INTEGER, xp REAL, tags_json TEXT, attack_style TEXT, weakness TEXT, element TEXT, special_json TEXT, data_json TEXT NOT NULL, PRIMARY KEY(zone_id,id));
    CREATE TABLE enemy_drops (zone_id TEXT, enemy_id TEXT, item_id TEXT, chance REAL, qty REAL);
    CREATE TABLE digsites (id TEXT PRIMARY KEY, name TEXT, level_req INTEGER, data_json TEXT NOT NULL);
    CREATE TABLE achievements (id TEXT PRIMARY KEY, name TEXT, icon TEXT, category TEXT, secret INTEGER, desc TEXT, data_json TEXT NOT NULL);
    CREATE TABLE offline_gold (level TEXT PRIMARY KEY, gold_per_min REAL);
    CREATE TABLE titles (id TEXT PRIMARY KEY, name TEXT, source TEXT, category TEXT, icon TEXT, skill_id TEXT, color TEXT, data_json TEXT NOT NULL);
    CREATE TABLE prestige_config (id INTEGER PRIMARY KEY, max_rank INTEGER, xp_bonus_per_rank REAL, speed_bonus_per_rank REAL, data_json TEXT NOT NULL);
    CREATE TABLE prestige_tracks (skill_id TEXT PRIMARY KEY, category TEXT, max_xp REAL, data_json TEXT NOT NULL);
    CREATE TABLE prestige_thresholds (skill_id TEXT, rank INTEGER, cum_xp REAL, PRIMARY KEY(skill_id, rank));
    CREATE TABLE prestige_bonuses (skill_id TEXT, kind TEXT, rank INTEGER, description TEXT);
    CREATE TABLE strings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE xp_table (level INTEGER PRIMARY KEY, xp REAL);
  `);
}

function writeRows(db: NonNullable<ReturnType<typeof openDatabase>>, model: GameModel): void {
  for (const [id, value] of Object.entries(model.items)) {
    const item = asRecord(value);
    insert(db, 'items', ['id', 'label', 'icon', 'type', 'subtype', 'desc', 'value', 'art', 'data_json'], [id, scalar(item.label), scalar(item.icon), scalar(item.type), scalar(item.subtype), scalar(item.desc), scalar(item.value), item.art ? 1 : 0, json(item)]);
  }
  for (const [itemId, price] of Object.entries(model.shop)) insert(db, 'shop', ['item_id', 'price'], [itemId, price]);
  const writeGear = (itemId: string, row: Record<string, unknown>, kind: 'armour' | 'weapon'): void => {
    insert(db, 'equipment',
      ['item_id', 'kind', 'slot', 'style', 'def', 'attack', 'strength', 'speed_ms', 'req_skill', 'req_level', 'secret', 'data_json'],
      [itemId, kind, scalar(row.slot), scalar(row.style ?? row.type), scalar(row.def ?? row.defence), scalar(row.attack), scalar(row.strength), scalar(row.speed), scalar(row.reqSkill), scalar(row.reqLevel), row.secret ? 1 : 0, json(row)]);
  };
  for (const [itemId, value] of Object.entries(model.equipment ?? {})) writeGear(itemId, asRecord(value), 'armour');
  for (const [itemId, value] of Object.entries(model.weapons ?? {})) writeGear(itemId, asRecord(value), 'weapon');
  for (const [itemId, heal] of Object.entries(model.foodHeal ?? {})) insert(db, 'food', ['item_id', 'heal'], [itemId, heal]);
  for (const [enemyId, moves] of Object.entries(model.enemyAttacks)) for (const move of moves) {
    const row = asRecord(move);
    insert(db, 'enemy_attacks', ['enemy_id', 'name', 'weight', 'mult', 'msg', 'icon', 'data_json'], [enemyId, scalar(row.name), scalar(row.weight), scalar(row.mult), scalar(row.msg), scalar(row.icon), json(row)]);
  }
  for (const [itemId, value] of Object.entries(model.potions)) {
    const row = asRecord(value);
    insert(db, 'potions', ['item_id', 'slot', 'mult', 'dur_ms', 'cd_ms', 'family', 'data_json'], [itemId, scalar(row.slot), scalar(row.mult), scalar(row.durMs), scalar(row.cdMs), scalar(row.family), json(row)]);
  }
  for (const skill of model.skills) {
    const row = asRecord(skill);
    insert(db, 'skills', ['id', 'name', 'category', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.category), json(row)]);
  }
  for (const action of model.actions) {
    const row = asRecord(action);
    const gate = asRecord(row.gate);
    insert(db, 'actions', ['id', 'skill_id', 'name', 'level_req', 'xp', 'interval', 'tool_req', 'pattern_req', 'prayer_req', 'recipe_scroll', 'category', 'spot', 'metal', 'hide', 'rune_type', 'tier', 'target_id', 'kill_count', 'combat_req', 'gate_map_id', 'gate_skill_level', 'automation', 'data_json'], [
      scalar(row.id), scalar(row.skillId), scalar(row.name), scalar(row.levelReq), scalar(row.xp), scalar(row.interval), scalar(row.toolReq), scalar(row.patternReq), scalar(row.prayerReq), scalar(row.recipeScroll), scalar(row.category), scalar(row.spot), scalar(row.metal), scalar(row.hide), scalar(row.runeType), scalar(row.tier), scalar(row.targetId), scalar(row.killCount), scalar(row.combatReq), row.gate === null ? null : scalar(gate.mapId), row.gate === null ? null : scalar(gate.skillLevel), scalar(row.automation), json(row),
    ]);
    for (const [itemId, qty] of objectEntries(row.inputs)) insert(db, 'action_inputs', ['action_id', 'item_id', 'qty'], [row.id, itemId, qty]);
    for (const [itemId, qty] of objectEntries(row.outputs)) insert(db, 'action_outputs', ['action_id', 'item_id', 'qty'], [row.id, itemId, qty]);
    if (Array.isArray(row.rareOutputs)) for (const rare of row.rareOutputs) {
      const r = asRecord(rare);
      insert(db, 'action_rares', ['action_id', 'item_id', 'qty', 'chance'], [row.id, scalar(r.item), scalar(r.qty), scalar(r.chance)]);
    }
  }
  for (const [skillId, tools] of Object.entries(model.tools)) for (const tool of tools) {
    const row = asRecord(tool);
    insert(db, 'tools', ['skill_id', 'id', 'name', 'icon', 'cost', 'level_req', 'xp_bonus', 'speed_bonus', 'data_json'], [skillId, scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.cost), scalar(row.levelReq), scalar(row.xpBonus), scalar(row.speedBonus), json(row)]);
  }
  for (const map of model.maps) {
    const row = asRecord(map);
    insert(db, 'maps', ['id', 'name', 'tier', 'level_req', 'xp', 'interval', 'actions_to_chart', 'group', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.tier), scalar(row.levelReq), scalar(row.xp), scalar(row.interval), scalar(row.actionsToChart), scalar(row.group), json(row)]);
  }
  for (const [tier, value] of Object.entries(model.chartSupplyTiers)) {
    const row = asRecord(value);
    insert(db, 'chart_supply_tiers', ['tier', 'label', 'color', 'supplies_json', 'data_json'], [tier, scalar(row.label), scalar(row.color), json(row.supplies), json(row)]);
  }
  for (const course of model.agilityCourses) {
    const row = asRecord(course);
    insert(db, 'agility_courses', ['id', 'name', 'art', 'level_req', 'lap_xp', 'desc', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.art), scalar(row.levelReq), scalar(row.lapXp), scalar(row.desc), json(row)]);
    if (Array.isArray(row.obstacles)) for (const obstacle of row.obstacles) {
      const o = asRecord(obstacle);
      insert(db, 'obstacles', ['course_id', 'obstacle_id', 'name', 'xp', 'interval', 'data_json'], [row.id, scalar(o.id), scalar(o.name), scalar(o.xp), scalar(o.interval), json(o)]);
    }
  }
  for (const bag of model.bags) { const row = asRecord(bag); insert(db, 'bags', ['id', 'size', 'name', 'name_key', 'cost', 'agility_req', 'desc_key', 'data_json'], [scalar(row.id), scalar(row.size), scalar(row.name), scalar(row.nameKey), scalar(row.cost), scalar(row.agilityReq), scalar(row.descKey), json(row)]); }
  for (const machine of model.machines) {
    const row = asRecord(machine); const cost = asRecord(row.cost);
    insert(db, 'machines', ['id', 'name', 'icon', 'tinkering_level_req', 'buff_json', 'cost_json', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.tinkeringLevelReq), json(row.buff), json(cost), json(row)]);
    for (const [itemId, qty] of Object.entries(cost)) insert(db, 'machine_costs', ['machine_id', 'item_id', 'qty'], [row.id, itemId, qty]);
  }
  for (const boon of model.boons) { const row = asRecord(boon); const nested = asRecord(row.boon); insert(db, 'boons', ['id', 'name', 'icon', 'input', 'level_req', 'xp', 'grant_pattern', 'boon_json', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.input), scalar(row.levelReq), scalar(row.xp), scalar(row.grantPattern), json(nested), json(row)]); }
  for (const restoration of model.restorations) { const row = asRecord(restoration); insert(db, 'restorations', ['id', 'name', 'input', 'input_qty', 'output', 'level_req', 'xp', 'materials_json', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.input), scalar(row.inputQty), scalar(row.output), scalar(row.levelReq), scalar(row.xp), json(row.materials), json(row)]); }
  for (const meal of model.recipeMeals) { const row = asRecord(meal); insert(db, 'recipe_meals', ['id', 'name', 'icon', 'recipe_scroll', 'scroll_name', 'level_req', 'xp', 'interval', 'output', 'heal_amount', 'inputs_json', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.recipeScroll), scalar(row.scrollName), scalar(row.levelReq), scalar(row.xp), scalar(row.interval), scalar(row.output), scalar(row.healAmount), json(row.inputs), json(row)]); }
  for (const seal of model.seals) {
    const row = asRecord(seal); insert(db, 'seals', ['id', 'skill_id', 'name', 'data_json'], [scalar(row.id), scalar(row.skillId), scalar(row.name), json(row)]);
    if (Array.isArray(row.buffs)) for (const buff of row.buffs) { const b = asRecord(buff); insert(db, 'seal_buffs', ['seal_id', 'type', 'skill_id', 'value'], [row.id, scalar(b.type), scalar(b.skill ?? row.skillId), scalar(b.value)]); }
  }
  for (const route of model.expeditions.routes) insert(db, 'expedition_routes', ['id', 'name', 'level_req', 'crew_req', 'hull_tier_req', 'cost', 'duration_ms', 'points', 'xp', 'secret', 'desc', 'data_json'], [scalar(route.id), scalar(route.name), scalar(route.req), scalar(route.crew), scalar(route.ship), scalar(route.cost), scalar(route.ms), scalar(route.pts), scalar(route.xp), route.secret === true ? 1 : 0, scalar(route.desc), json(route)]);
  for (const member of model.expeditions.crew) { const effect = asRecord(member.fx); insert(db, 'expedition_crew', ['name', 'role', 'level_req', 'cost', 'effect', 'value', 'data_json'], [scalar(member.name), scalar(member.role), scalar(member.req), scalar(member.cost), scalar(effect.k), scalar(effect.v), json(member)]); }
  for (const part of model.expeditions.upgrades) for (const [index, value] of (Array.isArray(part.tiers) ? part.tiers : []).entries()) { const tier = asRecord(value); insert(db, 'expedition_upgrades', ['part', 'tier', 'name', 'level_req', 'cost', 'effect', 'value', 'perk', 'data_json'], [scalar(part.label), index + 1, scalar(tier.name), scalar(tier.req), scalar(tier.cost), scalar(part.fxk), scalar(tier.v), scalar(tier.perk), json(tier)]); }
  const shopColumns = ['id', 'name', 'kind', 'armour_set', 'skill', 'level_req', 'points_cost', 'desc', 'data_json'];
  for (const gear of model.expeditions.gear) insert(db, 'expedition_shop', shopColumns, [scalar(gear.id), scalar(gear.name), 'gear', null, scalar(gear.skill), scalar(gear.req), scalar(gear.cost), scalar(gear.desc), json(gear)]);
  for (const set of model.expeditions.armourSets) for (const value of Array.isArray(set.pieces) ? set.pieces : []) { const piece = asRecord(value); insert(db, 'expedition_shop', shopColumns, [scalar(piece.item), scalar(model.items[String(piece.item)]?.label), 'armour', scalar(set.name), null, scalar(set.req), scalar(piece.cost), null, json(piece)]); }
  for (const minion of model.minions) { const row = asRecord(minion); insert(db, 'minions', ['id', 'name', 'unlock_level', 'soul_cost', 'dmg_mult', 'toughness', 'role', 'flavour', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.unlock), scalar(row.soulCost), scalar(row.dmgMult), scalar(row.toughness), scalar(row.role), scalar(row.flavour), json(row)]); }
  for (const [id, value] of Object.entries(model.patterns)) { const row = asRecord(value); insert(db, 'patterns', ['id', 'name', 'desc', 'from_id', 'data_json'], [id, scalar(row.name), scalar(row.desc), scalar(row.from), json(row)]); }
  const reward = model.grandReward;
  insert(db, 'grand_reward', ['id', 'name', 'icon', 'item_id', 'gold_qty', 'all_xp_bonus', 'data_json'], [1, scalar(reward.name), scalar(reward.icon), scalar(reward.itemId), scalar(reward.goldQty), scalar(reward.allXpBonus), json(reward)]);
  for (const building of model.buildings) {
    const row = asRecord(building); insert(db, 'buildings', ['id', 'name', 'icon', 'skill', 'col', 'row', 'reveal_level', 'desc', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.skill), scalar(row.col), scalar(row.row), scalar(row.revealLevel), scalar(row.desc), json(row)]);
    if (Array.isArray(row.upgrades)) for (const upgrade of row.upgrades) { const u = asRecord(upgrade); insert(db, 'building_upgrades', ['building_id', 'level', 'label', 'costs_json', 'unlocks_json', 'data_json'], [row.id, scalar(u.level), scalar(u.label), json(u.cost), json(u.unlocks), json(u)]); for (const [itemId, qty] of objectEntries(u.cost)) if (itemId !== 'gold') insert(db, 'building_upgrade_costs', ['building_id', 'level', 'item_id', 'qty'], [row.id, u.level, itemId, qty]); }
  }
  for (const [buildingId, levels] of Object.entries(model.buildingXp)) for (const [level, skills] of Object.entries(levels)) for (const [skillId, bonus] of Object.entries(skills)) insert(db, 'outpost_xp', ['outpost_id', 'level', 'skill_id', 'bonus'], [buildingId, Number(level), skillId, bonus]);
  for (const zone of model.zones) {
    const row = asRecord(zone); insert(db, 'zones', ['id', 'name', 'icon', 'art', 'level_req', 'desc', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.art), scalar(row.levelReq), scalar(row.desc), json(row)]);
    if (Array.isArray(row.enemies)) for (const enemy of row.enemies) {
      const e = asRecord(enemy); insert(db, 'enemies', ['zone_id', 'id', 'name', 'icon', 'level', 'hp', 'attack_speed', 'max_hit', 'defence_level', 'xp', 'tags_json', 'attack_style', 'weakness', 'element', 'special_json', 'data_json'], [row.id, scalar(e.id), scalar(e.name), scalar(e.icon), scalar(e.level), scalar(e.hp), scalar(e.attackSpeed), scalar(e.maxHit), scalar(e.defenceLevel), scalar(e.xp), json(e.tags), scalar(e.attackStyle), scalar(e.weakness), scalar(e.element), json(e.special), json(e)]);
      if (Array.isArray(e.drops)) for (const drop of e.drops) { const d = asRecord(drop); insert(db, 'enemy_drops', ['zone_id', 'enemy_id', 'item_id', 'chance', 'qty'], [row.id, e.id, scalar(d.id), scalar(d.chance), scalar(d.qty)]); }
    }
  }
  for (const digsite of model.digsites) { const row = asRecord(digsite); insert(db, 'digsites', ['id', 'name', 'level_req', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.levelReq), json(row)]); }
  for (const achievement of model.achievements) { const row = asRecord(achievement); insert(db, 'achievements', ['id', 'name', 'icon', 'category', 'secret', 'desc', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.icon), scalar(row.category), row.secret ? 1 : 0, scalar(row.desc), json(row)]); }
  for (const [level, amount] of Object.entries(model.offlineGold)) insert(db, 'offline_gold', ['level', 'gold_per_min'], [level, amount]);
  for (const title of model.titles) { const row = asRecord(title); insert(db, 'titles', ['id', 'name', 'source', 'category', 'icon', 'skill_id', 'color', 'data_json'], [scalar(row.id), scalar(row.name), scalar(row.source), scalar(row.category), scalar(row.icon), scalar(row.skillId), scalar(row.color), json(row)]); }
  // A degraded prestige registry must not cost the whole projection: writeModelDb
  // reports any throw as a total failure and drops model.db entirely.
  const prestige = model.prestige;
  if (prestige) {
    insert(db, 'prestige_config', ['id', 'max_rank', 'xp_bonus_per_rank', 'speed_bonus_per_rank', 'data_json'], [1, scalar(prestige.maxRank), scalar(prestige.xpBonusPerRank), scalar(prestige.speedBonusPerRank), json(prestige)]);
    for (const [skillId, track] of Object.entries(prestige.skills)) {
      insert(db, 'prestige_tracks', ['skill_id', 'category', 'max_xp', 'data_json'], [skillId, scalar(track.category), scalar(track.maxXp), json(track)]);
      track.thresholds.forEach((cumXp, rank) => insert(db, 'prestige_thresholds', ['skill_id', 'rank', 'cum_xp'], [skillId, rank + 1, cumXp]));
      for (const [rank, description] of track.native) insert(db, 'prestige_bonuses', ['skill_id', 'kind', 'rank', 'description'], [skillId, 'native', rank, description]);
      for (const [rank, description] of track.cross) insert(db, 'prestige_bonuses', ['skill_id', 'kind', 'rank', 'description'], [skillId, 'cross', rank, description]);
    }
  }
  for (const [key, value] of Object.entries(model.stringsEn)) insert(db, 'strings', ['key', 'value'], [key, value]);
  model.xpTable.forEach((xp, level) => insert(db, 'xp_table', ['level', 'xp'], [level, xp]));
}

/** Write a derived SQLite projection, returning false when SQLite is unavailable or the write fails. */
export function writeModelDb(model: GameModel, path: string): boolean {
  if (!path.startsWith(':')) {
    try { unlinkSync(path); } catch (error) { const code = (error as NodeJS.ErrnoException).code; if (code !== 'ENOENT') return false; }
  }
  const db = openDatabase(path);
  if (!db) return false;
  try {
    db.exec('BEGIN');
    schema(db);
    writeRows(db, model);
    db.exec('COMMIT');
    return true;
  } catch {
    try { db.exec('ROLLBACK'); } catch { /* best effort */ }
    return false;
  } finally {
    db.close();
  }
}

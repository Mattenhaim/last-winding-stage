import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const read = (name) => fs.readFileSync(path.join(here, name), 'utf8');
const json = (name) => JSON.parse(read(name));

const required = [
  '01_原始需求.md',
  '02_验收映射.md',
  'characters.json',
  'skills.json',
  'acts.json',
  'stage-layout.svg'
];
for (const name of required) {
  const full = path.join(here, name);
  assert.ok(fs.statSync(full).isFile(), 'missing starter file: ' + name);
  assert.ok(fs.statSync(full).size > 0, 'empty starter file: ' + name);
  const bytes = fs.readFileSync(full);
  assert.notEqual(bytes[0], 0xef, 'unexpected UTF-8 BOM: ' + name);
}
const brief = read('01_原始需求.md');
const mapping = read('02_验收映射.md');
const requirementIds = Array.from({ length: 12 }, (_, i) => 'R' + (i + 1));
for (const id of requirementIds) {
  assert.ok(brief.includes('### ' + id + ' '), 'brief is missing ' + id);
  assert.ok(mapping.includes('| ' + id + ' |'), 'mapping is missing ' + id);
}
assert.ok(brief.includes('自拟项目'), 'brief must identify the commission as self-devised');
assert.ok(!/(客户|项目号|E:|C:)/u.test(brief + mapping), 'documents must not name a customer, project number, or machine path');

const rubricNames = [
  '启动和 3D 舞台',
  '操作清晰度',
  '预告与策略反馈',
  '战斗进程与难度',
  '结局与重开',
  '布局与无障碍'
];
const rubricLines = [...brief.matchAll(/^\| (.+?) \| (\d+) \|/gm)];
assert.equal(rubricLines.length, 6, 'brief must contain exactly six scored conditions');
const rubric = new Map(rubricLines.map((m) => [m[1], Number(m[2])]));
assert.deepEqual([...rubric.keys()], rubricNames);
assert.equal([...rubric.values()].reduce((a, b) => a + b, 0), 100, 'rubric must total 100 points');
for (const name of rubricNames) {
  assert.ok(mapping.includes(name), 'acceptance mapping is missing rubric category: ' + name);
}

const characters = json('characters.json');
const skills = json('skills.json');
const acts = json('acts.json');
for (const data of [characters, skills, acts]) {
  assert.equal(data.schemaVersion, 1, 'unsupported starter schema');
  assert.equal(data.project, 'The Last Winding', 'starter assets must describe the commissioned game');
}
assert.equal(characters.displayLanguage, 'en');
assert.deepEqual(characters.openingState, {
  actIndex: 0,
  round: 1,
  beat: 1,
  beatCap: 3,
  initiativeOrder: ['nera', 'rill', 'otti'],
  startingHp: 'each character starts at maxHp',
  startingGuard: 0
});
assert.deepEqual(characters.characters.map((p) => p.id), ['nera', 'rill', 'otti']);
assert.equal(new Set(characters.characters.map((p) => p.id)).size, 3, 'character ids must be unique');
for (const person of characters.characters) {
  assert.ok(person.name && person.role && person.glyph, 'character fields must be complete');
  assert.ok(Number.isInteger(person.maxHp) && person.maxHp > 0, 'character HP must be positive');
  assert.match(person.color, /^#[0-9a-f]{6}$/i, 'character color must be a local hex value');
}

assert.equal(skills.displayLanguage, 'en');
assert.deepEqual(Object.keys(skills.skillLists), ['nera', 'rill', 'otti']);
const expectedSkills = {
  nera: ['lunge', 'brace', 'sweep'],
  rill: ['mark', 'snare', 'patch'],
  otti: ['harmonic', 'stun', 'aria']
};
const expectedSkillUse = {
  lunge: { cost: 0, target: 'enemy' },
  brace: { cost: 0, target: 'ally' },
  sweep: { cost: 0, target: 'none' },
  mark: { cost: 0, target: 'enemy' },
  snare: { cost: 0, target: 'enemy' },
  patch: { cost: 0, target: 'ally' },
  harmonic: { cost: 0, target: 'enemy' },
  stun: { cost: 1, target: 'enemy' },
  aria: { cost: 1, target: 'none' }
};
const allSkillIds = [];
for (const [actorId, list] of Object.entries(skills.skillLists)) {
  assert.equal(list.length, 3, actorId + ' must have exactly three skills');
  assert.deepEqual(list.map((skill) => skill.id), expectedSkills[actorId]);
  for (const skill of list) {
    allSkillIds.push(skill.id);
    assert.ok(skill.name && skill.short && skill.text && skill.hint, 'skill labels must be present');
    assert.ok(Number.isInteger(skill.cost) && skill.cost >= 0 && skill.cost <= characters.openingState.beatCap, 'skill cost is out of range');
    assert.ok(['enemy', 'ally', 'none'].includes(skill.target), 'skill target kind is missing or invalid');
    assert.deepEqual({ cost: skill.cost, target: skill.target }, expectedSkillUse[skill.id], skill.id + ' cost/target is incorrect');
  }
}
assert.equal(new Set(allSkillIds).size, 9, 'skill ids must be unique');

assert.equal(acts.acts.length, 3, 'the commissioned encounter has exactly three acts');
assert.deepEqual(acts.acts.map((act) => act.enemies.length), [3, 2, 3], 'enemy counts must be 3, 2, 3');
assert.deepEqual(acts.acts.map((act) => act.index), [1, 2, 3]);
assert.deepEqual(acts.acts.map((act) => act.title), ['The Backstage Door', 'The Fly Loft', 'The Silent Finale']);
assert.deepEqual(
  acts.acts.map((act) => act.enemies.map(({ id, role, hp, attack, intent }) => [id, role, hp, attack, intent])),
  [
    [['usher', 'duelist', 38, 13, 'jab'], ['skater', 'hunter', 32, 15, 'low'], ['chorus', 'sweeper', 24, 6, 'sweep']],
    [['bellows', 'charger', 48, 16, 'charge'], ['needle', 'duelist', 46, 15, 'jab']],
    [['regent', 'boss', 165, 25, 'boss'], ['leftspring', 'hunter', 34, 12, 'low'], ['rightspring', 'duelist', 30, 12, 'jab']]
  ],
  'enemy identities, roles, stats, and intent labels must match the commission'
);
const enemyIds = [];
for (const act of acts.acts) {
  assert.ok(act.subtitle, 'each act needs an opening subtitle');
  for (const enemy of act.enemies) {
    enemyIds.push(enemy.id);
    assert.ok(enemy.name, 'enemy names must be present');
    assert.ok(Number.isInteger(enemy.hp) && enemy.hp > 0, 'enemy HP must be positive');
    assert.ok(Number.isInteger(enemy.attack) && enemy.attack > 0, 'enemy attack must be positive');
    assert.ok(['duelist', 'hunter', 'sweeper', 'charger', 'boss'].includes(enemy.role), 'enemy role is invalid');
    assert.ok(['jab', 'low', 'sweep', 'charge', 'boss'].includes(enemy.intent), 'enemy intent label is invalid');
    assert.match(enemy.color, /^#[0-9a-f]{6}$/i, 'enemy color must be a local hex value');
  }
}
assert.equal(new Set(enemyIds).size, enemyIds.length, 'enemy ids must be unique across acts');

const svg = read('stage-layout.svg');
assert.match(svg, /^<svg\b/u, 'stage layout must be an SVG document');
for (const id of ['left-wing', 'right-wing', 'stage-floor', 'clock-tower', 'party-start', 'foe-line', 'act-areas']) {
  assert.ok(svg.includes('id="' + id + '"'), 'SVG is missing authored stage area: ' + id);
}
assert.ok(!/\shref\s*=|url\(\s*https?:/iu.test(svg), 'SVG must not load external content');

if (process.argv.includes('--compare-current')) {
  const { ACTIONS, GameState, PARTY, WAVES } = await import(pathToFileURL(path.join(root, 'src', 'game-core.mjs')).href);
  const expectedParty = PARTY.map(({ id, name, role, maxHp, glyph, color }) => ({ id, name, role, maxHp, glyph, color }));
  assert.deepEqual(characters.characters, expectedParty, 'starter characters differ from current game data');
  assert.deepEqual(
    acts.acts.map(({ title, subtitle, enemies }) => ({
      title,
      subtitle,
      enemies: enemies.map(({ id, name, role, hp, attack, intent, color }) => ({ id, name, role, hp, attack, intent, color }))
    })),
    WAVES.map(({ title, subtitle, enemies }) => ({
      title,
      subtitle,
      enemies: enemies.map(({ id, name, role, hp, attack, intent, color }) => ({ id, name, role, hp, attack, intent, color }))
    })),
    'starter acts differ from current game data'
  );
  for (const actorId of Object.keys(ACTIONS)) {
    assert.deepEqual(skills.skillLists[actorId], ACTIONS[actorId].map((skill) => ({
      id: skill.id,
      name: skill.name,
      short: skill.short,
      cost: skill.cost,
      target: ({ lunge: 'enemy', brace: 'ally', sweep: 'none', mark: 'enemy', snare: 'enemy', patch: 'ally', harmonic: 'enemy', stun: 'enemy', aria: 'none' })[skill.id],
      text: skill.text,
      hint: skill.hint
    })), actorId + ' starter skills differ from current game data');
  }
  const state = new GameState();
  assert.equal(state.status, 'playing', 'game does not start in a playable state');
  assert.equal(state.waveIndex, characters.openingState.actIndex);
  assert.equal(state.round, characters.openingState.round);
  assert.equal(state.beat, characters.openingState.beat);
  assert.deepEqual(state.order, characters.openingState.initiativeOrder);
  assert.ok(state.party.every((person) => person.hp === person.maxHp && person.guard === characters.openingState.startingGuard && person.alive));
  console.log('PASS  starter static data matches current game-core.mjs');
}

console.log('PASS  original brief and all R1–R12 mappings are present');
console.log('PASS  six objective rubric categories total 100 points');
console.log('PASS  three-character roster, nine skills, and 3/2/3 act data are complete');
console.log('PASS  original SVG stage layout is self-contained');
console.log('RESULT STARTER MATERIALS VALID');
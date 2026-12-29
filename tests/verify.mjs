import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIONS, GameState, WAVES } from '../src/game-core.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJSON = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const engine = readJSON('vendor/playcanvas-package.json');
const brief = readJSON('SOURCE-BRIEF.json');
assert.equal(brief.project, 'The Last Winding');
assert.equal(brief.engine,'PlayCanvas'); assert.equal(brief.acts,3);
for (const [filename,expected] of Object.entries({
  "vendor/PLAYCANVAS-LICENSE.txt": "42fa51ddd556be151a29f381fb97ee975825dcc454e805ea3ea9c079cca04d34",
  "vendor/playcanvas-package.json": "354b67ec64b8333c24d85a8ee420afd740693ee29ee41e1802f5ddcda5dffc3a",
  "vendor/playcanvas.mjs": "cd9b211c31fad640118ef283e1c77655f3f0a5abddedeeda7ce03c778b153691"
})) {
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,filename))).digest('hex'),expected);
}
assert.equal(engine.name, 'playcanvas', 'runtime must come from the official PlayCanvas package');
assert.equal(engine.version, '2.25.0', 'locked PlayCanvas release changed');
assert.ok(fs.statSync(path.join(root, 'vendor/playcanvas.mjs')).size > 1_000_000, 'browser engine file must be present');
assert.ok(fs.readFileSync(path.join(root, 'vendor/PLAYCANVAS-LICENSE.txt'), 'utf8').includes('MIT License') || fs.readFileSync(path.join(root, 'vendor/PLAYCANVAS-LICENSE.txt'), 'utf8').includes('Permission is hereby granted'), 'full MIT grant must ship');

const s = new GameState();
assert.equal(s.status, 'playing');
assert.equal(s.currentWaveNumber, 1);
assert.equal(s.beat, 1);
assert.equal(s.activeId, 'nera');
assert.match(s.enemies.find(e => e.id === 'usher').intentText, /at Rill Quill/, 'first-round single target tell must be shown');
assert.match(s.enemies.find(e => e.id === 'chorus').intentText, /to all/, 'area attack must be shown before it lands');
assert.ok(s.moveOrder('rill', -1).ok, 'the unstarted order can be changed');
assert.equal(s.activeId, 'rill');
assert.equal(s.moveOrder('rill', -1).ok, false, 'a move past the queue head is rejected');
assert.equal(s.act('nera', 'lunge', 'usher').ok, false, 'actors cannot act out of initiative order');

const play = (actor, action, target = null) => {
  const result = s.act(actor, action, target);
  assert.equal(result.ok, true, `${actor} / ${action}: ${result.reason}`);
};
const round = (...moves) => {
  for (const [action, target] of moves) play(s.activeId, action, target);
};
const waveStart = (number) => assert.equal(s.currentWaveNumber, number, `expected Act ${number}, got Act ${s.currentWaveNumber}`);

// Fixed opening route. It spends tempo to interrupt an Usher and weakens the Skater's return thrust.
round(['mark', 'chorus'], ['lunge', 'chorus'], ['stun', 'usher']);
assert.equal(s.enemies.find(e => e.id === 'usher').stunned, false, 'the cancelled cue is spent during the enemy phase');
assert.equal(s.party.find(p => p.id === 'rill').hp, 43, 'only the Skater hits during this opening phase');
round(['snare', 'skater'], ['lunge', 'usher'], ['harmonic', 'usher']);
assert.equal(s.party.find(p => p.id === 'rill').hp, 36, 'Tripline reduces the Skater hit by eight');
round(['mark', 'skater'], ['lunge', 'skater']);
waveStart(2);
assert.equal(s.party.find(p => p.id === 'rill').hp, 36, 'the crew keeps health between acts');

// Interrupt the Hound's charged drop in the same round it is wound up.
round(['mark', 'needle'], ['lunge', 'needle'], ['harmonic', 'needle']);
assert.equal(s.enemies.find(e => e.id === 'bellows').charging, true, 'the Hound advertises and arms its falling sweep');
assert.match(s.enemies.find(e => e.id === 'bellows').intentText, /DROP/, 'armed sweep is shown before the next player phase');
round(['mark', 'bellows'], ['lunge', 'bellows'], ['stun', 'bellows']);
waveStart(3);
assert.ok(s.party.every(p => p.alive), 'the planned route keeps all three actors on stage');

// Finale: interrupt the Regent while removing the two springs; restore the wounded crew,
// then spend earned Beat to cut each dangerous cue during the long boss duel.
round(['mark', 'leftspring'], ['lunge', 'leftspring'], ['stun', 'regent']);
assert.equal(s.enemies.find(e => e.id === 'regent').stunned, false, 'Regent stun was consumed before its attack');
round(['mark', 'rightspring'], ['lunge', 'rightspring'], ['aria', null]);
assert.equal(s.enemies.filter(e => e.alive).length, 1, 'both springs must be removed before the final duel');
assert.ok(s.party.find(p => p.id === 'rill').hp > 36, 'House Refrain repairs the wounded Needlewright');
assert.match(s.enemies.find(e => e.id === 'regent').intentText, /BELL · 20 to all/, 'the third-round bell sweep is public before the turn begins');
round(['mark', 'regent'], ['lunge', 'regent'], ['stun', 'regent']);
round(['mark', 'regent'], ['lunge', 'regent'], ['stun', 'regent']);
round(['mark', 'regent'], ['lunge', 'regent'], ['stun', 'regent']);
round(['mark', 'regent']);
assert.equal(s.status, 'victory', 'the fixed route should reclaim the finale');
assert.equal(s.waveIndex, WAVES.length - 1);
assert.ok(s.party.some(p => p.alive), 'a victory must leave at least one troupe member standing');

// Regression checks: expensive actions reject insufficient Beat; target validation rejects defeated foes.
const resourceCase = new GameState();
assert.equal(resourceCase.act('nera', 'lunge', 'usher').ok, true);
assert.equal(resourceCase.act('nera', 'lunge', 'usher').ok, false, 'an actor cannot use a second action in the same round');
assert.equal(resourceCase.act('rill', 'mark', 'chorus').ok, true);
assert.equal(resourceCase.act('otti', 'stun', 'usher').ok, true);

const supportCase = new GameState();
supportCase.party.find(p => p.id === 'nera').hp = 42;
assert.equal(supportCase.act('nera', 'brace', 'rill').ok, true, 'Nera can protect herself and one chosen ally');
assert.equal(supportCase.party.find(p => p.id === 'nera').guard, 14);
assert.equal(supportCase.party.find(p => p.id === 'rill').guard, 10);
assert.equal(supportCase.act('rill', 'patch', 'nera').ok, true, 'Rill can repair an injured actor');
assert.equal(supportCase.party.find(p => p.id === 'nera').hp, 58, 'Pocket Mender restores its stated 16 HP');

// Single-target intent locks its previewed target for the round while that target stays alive.
const lockedTarget = new GameState();
lockedTarget.party.find(p=>p.id==='nera').hp=10;
lockedTarget.enemies.filter(e=>e.id!=='skater').forEach(e=>{e.hp=0;e.alive=false;});
lockedTarget.refreshIntents();
assert.match(lockedTarget.enemies.find(e=>e.id==='skater').intentText,/at Nera Vale/);
lockedTarget.party.find(p=>p.id==='nera').hp=74;
lockedTarget.party.find(p=>p.id==='otti').hp=10;
lockedTarget.resolveEnemyPhase();
assert.equal(lockedTarget.party.find(p=>p.id==='nera').hp,59,'a living locked target is not retargeted mid-round');
assert.equal(lockedTarget.party.find(p=>p.id==='otti').hp,10);

// If the locked target falls before the attack, the replacement uses current HP + guard.
const replacement = new GameState();
replacement.waveIndex=2; replacement.round=3; replacement.spawnWave();
replacement.enemies.filter(e=>e.id!=='leftspring').forEach(e=>{e.hp=0;e.alive=false;});
replacement.party.find(p=>p.id==='nera').hp=62;
replacement.party.find(p=>p.id==='rill').hp=1;
replacement.party.find(p=>p.id==='otti').hp=60;
replacement.party.find(p=>p.id==='otti').guard=5;
replacement.refreshIntents();
assert.match(replacement.enemies.find(e=>e.id==='leftspring').intentText,/at Rill Quill/);
replacement.party.find(p=>p.id==='rill').hp=0;
replacement.party.find(p=>p.id==='rill').alive=false;
replacement.resolveEnemyPhase();
assert.equal(replacement.party.find(p=>p.id==='nera').hp,50,'Nera is the lowest living HP+guard at fallback time');
assert.deepEqual([replacement.party.find(p=>p.id==='otti').hp,replacement.party.find(p=>p.id==='otti').guard],[60,5]);

// Tripline weakens one single-target attack by 8, once.
const singleWeak = new GameState();
singleWeak.party.find(p=>p.id==='nera').hp=40;
singleWeak.enemies.filter(e=>e.id!=='skater').forEach(e=>{e.hp=0;e.alive=false;});
singleWeak.refreshIntents();
assert.equal(singleWeak.act('nera','brace','rill').ok,true);
assert.equal(singleWeak.act('rill','snare','skater').ok,true);
assert.equal(singleWeak.act('otti','harmonic','skater').ok,true);
assert.deepEqual([singleWeak.party.find(p=>p.id==='nera').hp,singleWeak.party.find(p=>p.id==='nera').guard],[40,7]);
assert.equal(singleWeak.enemies.find(e=>e.id==='skater').weakened,0);

// Chorus sweep is one weakened attack event shared by all living targets.
const weakenedChorus = new GameState();
assert.equal(weakenedChorus.act('nera','brace','nera').ok,true);
assert.equal(weakenedChorus.act('rill','snare','chorus').ok,true);
assert.equal(weakenedChorus.act('otti','stun','skater').ok,true);
assert.deepEqual(weakenedChorus.party.map(p=>[p.hp,p.guard]),[[74,24],[45,0],[60,0]]);
assert.equal(weakenedChorus.enemies.find(e=>e.id==='chorus').weakened,0);

// A real Tripline on the Hound survives WIND, then a Cut DROP, and is shared on its later DROP.
const weakenedHound = new GameState();
weakenedHound.waveIndex=1; weakenedHound.spawnWave();
weakenedHound.enemies.find(e=>e.id==='needle').alive=false;
weakenedHound.enemies.find(e=>e.id==='needle').hp=0;
const hound = weakenedHound.enemies.find(e=>e.id==='bellows');
assert.match(hound.intentText,/WIND · charge/);
assert.equal(weakenedHound.act('nera','brace','nera').ok,true);
assert.equal(weakenedHound.act('rill','snare','bellows').ok,true);
assert.equal(weakenedHound.act('otti','harmonic','bellows').ok,true);
assert.equal(hound.hp,26);
assert.equal(hound.weakened,8);
assert.equal(hound.charging,true,'WIND arms the attack without consuming Tripline');
assert.match(hound.intentText,/DROP · 16 to all/);
const beforeCut = weakenedHound.party.map(p=>p.hp);
assert.equal(weakenedHound.act('nera','brace','nera').ok,true);
assert.equal(weakenedHound.act('rill','patch','nera').ok,true);
assert.equal(weakenedHound.act('otti','stun','bellows').ok,true);
assert.deepEqual(weakenedHound.party.map(p=>p.hp),beforeCut,'interrupted charged attack does not damage');
assert.deepEqual([hound.charging,hound.stunned,hound.weakened],[true,false,8]);
assert.match(hound.intentText,/DROP · 16 to all/);
weakenedHound.resolveEnemyPhase();
assert.deepEqual(weakenedHound.party.map(p=>p.hp),[74,50,52],'the actual 16-point drop is reduced to 8 for every living party member');
assert.equal(weakenedHound.party[0].guard,40,'guard still absorbs the reduced attack first');
assert.equal(hound.weakened,0,'one resolved group attack consumes weakness once');

// Regent's 20-point third-round BELL is also reduced once for the whole group.
const weakenedRegent = new GameState();
weakenedRegent.waveIndex=2; weakenedRegent.round=3; weakenedRegent.spawnWave();
weakenedRegent.enemies.filter(e=>e.id!=='regent').forEach(e=>{e.hp=0;e.alive=false;});
weakenedRegent.enemies.find(e=>e.id==='regent').weakened=8;
weakenedRegent.refreshIntents();
assert.match(weakenedRegent.enemies[0].intentText,/BELL · 20 to all/);
weakenedRegent.resolveEnemyPhase();
assert.deepEqual(weakenedRegent.party.map(p=>p.hp),[62,46,48],'Regent BELL reduces all three HP values by 12');
assert.equal(weakenedRegent.enemies[0].weakened,0);
console.log('PASS locked target/fallback, one-hit single-target weaken, Chorus/Hound/Regent shared weaken, and wind-up/interruption persistence');
// An interrupted sweep alone cannot prove the damage on an uninterrupted sweep.
const uncut = new GameState();
uncut.waveIndex=2; uncut.round=3; uncut.spawnWave();
uncut.enemies.slice(1).forEach(e=>{e.hp=0;e.alive=false;});
assert.match(uncut.enemies[0].intentText,/BELL · 20 to all/);
uncut.resolveEnemyPhase();
assert.deepEqual(uncut.party.map(p=>p.hp), [54,38,40]);
uncut.party[0].hp=0; uncut.party[0].alive=false;
uncut.refreshIntents();
assert.match(uncut.enemies[0].intentText,/Rill Quill/);
const zeroBeat=new GameState();
zeroBeat.moveOrder('otti',-1); zeroBeat.moveOrder('otti',-1);
zeroBeat.beat=0;
assert.equal(zeroBeat.act('otti','stun','skater').ok,false);
assert.equal(zeroBeat.acted.length,0);
const gone=new GameState();
gone.enemies[0].hp=0; gone.enemies[0].alive=false;
assert.equal(gone.act('nera','lunge','usher').ok,false);
assert.equal(gone.acted.length,0);
assert.deepEqual(s.party.map(p=>p.hp),[51,45,60]);
console.log('PASS  uninterrupted bell 20 to all, fallback target, insufficient Beat and defeated target rejection');
const spamCase = new GameState();
const spamAction = { nera: 'lunge', rill: 'mark', otti: 'harmonic' };
for (let i = 0; i < 70 && spamCase.status === 'playing'; i += 1) {
  const actor = spamCase.activeId;
  if (!actor) break;
  const action = spamAction[actor];
  const foe = spamCase.livingEnemies[0];
  const result = spamCase.act(actor, action, foe?.id ?? null);
  assert.equal(result.ok, true, `damage-only button-repeat path: ${result.reason}`);
}
assert.equal(spamCase.status, 'defeat', 'a damage-only first-skill loop that ignores tells and the crew cannot clear the hard finale');

console.log('PASS  official PlayCanvas 2.25.0 browser runtime and shipped MIT license');
console.log('PASS  honest first-round tells, initiative reorder, order lock, and actor turn validation');
console.log('PASS  mark bonus, Beat gain/spend, brace, repair, weaken, and interrupt');
console.log('PASS  three deterministic acts, charged attack preview, dangerous finale sweep, and fixed winning route');
console.log(`PASS  damage-only first-skill loop loses at Act ${spamCase.currentWaveNumber} · round ${spamCase.round}`);
console.log(`RESULT ${s.status.toUpperCase()} · round ${s.round} · party ${s.party.map(p => `${p.name} ${p.hp}/${p.maxHp}`).join(' | ')}`);




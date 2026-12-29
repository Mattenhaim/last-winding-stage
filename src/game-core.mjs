// Original, deterministic combat rules for The Last Winding.
// This module is browser- and Node-compatible so the encounter can be audited offline.

export const PARTY = [
  { id: 'nera', name: 'Nera Vale', role: 'Counterweight', maxHp: 74, glyph: 'N', color: '#e8a65d' },
  { id: 'rill', name: 'Rill Quill', role: 'Needlewright', maxHp: 58, glyph: 'R', color: '#6bd7d0' },
  { id: 'otti', name: 'Otti Bell', role: 'Cantor', maxHp: 60, glyph: 'O', color: '#c29aff' }
];

export const WAVES = [
  {
    title: 'The Backstage Door', subtitle: 'The pit crew has heard the clock stop.',
    enemies: [
      { id: 'usher', name: 'Gilt Usher', role: 'duelist', hp: 38, attack: 13, intent: 'jab', color: '#e8bc75' },
      { id: 'skater', name: 'Spring Skater', role: 'hunter', hp: 32, attack: 15, intent: 'low', color: '#f0767f' },
      { id: 'chorus', name: 'Ash Chorus', role: 'sweeper', hp: 24, attack: 6, intent: 'sweep', color: '#a9a8bf' }
    ]
  },
  {
    title: 'The Fly Loft', subtitle: 'A counterweight is falling through the rigging.',
    enemies: [
      { id: 'bellows', name: 'Bellows Hound', role: 'charger', hp: 48, attack: 16, intent: 'charge', color: '#fa846d' },
      { id: 'needle', name: 'Needle Usher', role: 'duelist', hp: 46, attack: 15, intent: 'jab', color: '#8fd2c5' }
    ]
  },
  {
    title: 'The Silent Finale', subtitle: 'The Regent winds the last measure by hand.',
    enemies: [
      { id: 'regent', name: 'The Clock Regent', role: 'boss', hp: 165, attack: 25, intent: 'boss', color: '#efcf88' },
      { id: 'leftspring', name: 'Left Main-Spring', role: 'hunter', hp: 34, attack: 12, intent: 'low', color: '#80a8e8' },
      { id: 'rightspring', name: 'Right Main-Spring', role: 'duelist', hp: 30, attack: 12, intent: 'jab', color: '#cf89d0' }
    ]
  }
];

export const ACTIONS = {
  nera: [
    { id: 'lunge', name: 'Counterweight', short: 'LUNGE', cost: 0, text: '18 damage · gain 1 beat', hint: 'A clean hit that builds tempo.' },
    { id: 'brace', name: 'Catch the Fall', short: 'BRACE', cost: 0, text: 'Guard Nera 14 + ally 10', hint: 'Choose an ally; both guards last through the enemy phase.' },
    { id: 'sweep', name: 'Low Arc', short: 'LOW ARC', cost: 0, text: '10 damage to every foe', hint: 'Best when the stage is crowded.' }
  ],
  rill: [
    { id: 'mark', name: 'Pinion Mark', short: 'MARK', cost: 0, text: '11 damage · next hit +8 · gain 1 beat', hint: 'Mark a dangerous target before a heavy strike.' },
    { id: 'snare', name: 'Tripline', short: 'TRIPLINE', cost: 0, text: '7 damage · weaken next hit by 8 · gain 1 beat', hint: 'A safe tempo builder against a looming attack.' },
    { id: 'patch', name: 'Pocket Mender', short: 'MENDER', cost: 0, text: 'Restore 16 HP to one ally', hint: 'Healing cannot exceed an ally’s maximum HP.' }
  ],
  otti: [
    { id: 'harmonic', name: 'Copper Note', short: 'NOTE', cost: 0, text: '15 damage · marked foes take the mark bonus', hint: 'Reliable single-target pressure.' },
    { id: 'stun', name: 'Cut the Measure', short: 'CUT TIME', cost: 1, text: '12 damage · cancel that foe’s intent', hint: 'Spend 1 beat to silence a telegraphed move.' },
    { id: 'aria', name: 'House Refrain', short: 'REFRAIN', cost: 1, text: 'Heal all 9 · guard all 5', hint: 'Spend 1 beat to blunt a sweep and recover.' }
  ]
};

const clone = (v) => JSON.parse(JSON.stringify(v));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export class GameState {
  constructor() { this.reset(); }

  reset() {
    this.party = PARTY.map(p => ({ ...p, hp: p.maxHp, guard: 0, alive: true }));
    this.waveIndex = 0;
    this.round = 1;
    this.beat = 1;
    this.order = ['nera', 'rill', 'otti'];
    this.acted = [];
    this.status = 'playing';
    this.log = [];
    this.lastAction = null;
    this.spawnWave();
    this.note('The curtain lifts. Read the intent rail before you spend a turn.');
  }

  spawnWave() {
    const template = WAVES[this.waveIndex];
    this.enemies = template.enemies.map((e, i) => ({
      ...e, maxHp: e.hp, alive: true, mark: 0, weakened: 0,
      stunned: false, charging: false, slot: i
    }));
    this.waveTitle = template.title;
    this.waveSubtitle = template.subtitle;
    this.refreshIntents();
  }

  note(text) {
    this.log.unshift({ round: this.round, text });
    this.log = this.log.slice(0, 7);
  }

  refreshIntents() {
    const living = this.party.filter(p => p.alive);
    const low = [...living].sort((a, b) => (a.hp + a.guard) - (b.hp + b.guard))[0]?.id ?? 'nera';
    this.enemies.forEach((e, i) => {
      if (!e.alive) return;
      if (e.stunned) { e.intentText = 'CUT · no action'; return; }
      if (e.role === 'charger') {
        if (e.charging) {
          e.intentText = 'DROP · 16 to all';
          e.intentKind = 'slam';
        } else {
          e.intentText = 'WIND · charge';
          e.intentKind = 'wind';
        }
      } else if (e.role === 'sweeper') {
        e.intentText = `FAN · ${e.attack} to all`;
        e.intentKind = 'sweep';
      } else if (e.role === 'boss') {
        const sweep = this.round % 3 === 0;
        e.intentKind = sweep ? 'sweep' : 'jab';
        e.targetId = living.some(p => p.id === 'nera') ? 'nera' : low;
        const who = living.find(p => p.id === e.targetId)?.name || 'the crew';
        e.intentText = sweep ? `BELL · ${e.attack - 5} to all` : `SCEPTER · ${e.attack} at ${who}`;
      } else if (e.intent === 'low') {
        e.intentKind = 'jab'; e.targetId = low;
        const targetName = living.find(p => p.id === low)?.name ?? 'the crew';
        e.intentText = `HUNT · ${e.attack} at ${targetName}`;
      } else {
        e.intentKind = 'jab';
        const candidates = living.length ? living : this.party;
        e.targetId = candidates[(this.round + i) % candidates.length].id;
        const targetName = this.party.find(p => p.id === e.targetId)?.name ?? 'the crew';
        e.intentText = `THRUST · ${e.attack} at ${targetName}`;
      }
    });
  }

  get activeId() {
    return this.order.find(id => !this.acted.includes(id) && this.party.find(p => p.id === id)?.alive) ?? null;
  }
  get activeParty() { return this.party.find(p => p.id === this.activeId) ?? null; }
  get currentWaveNumber() { return this.waveIndex + 1; }
  get waveCount() { return WAVES.length; }
  get livingEnemies() { return this.enemies.filter(e => e.alive); }

  moveOrder(id, direction) {
    if (this.status !== 'playing' || this.acted.length) return { ok: false, reason: 'Order locks after the first action.' };
    const at = this.order.indexOf(id), to = at + direction;
    if (at < 0 || to < 0 || to >= this.order.length) return { ok: false, reason: 'That order move is outside the queue.' };
    [this.order[at], this.order[to]] = [this.order[to], this.order[at]];
    this.note(`${this.party.find(p => p.id === id).name} moved in the initiative queue.`);
    return { ok: true };
  }

  act(actorId, actionId, targetId = null) {
    if (this.status !== 'playing') return { ok: false, reason: 'The encounter is over.' };
    if (actorId !== this.activeId) return { ok: false, reason: `It is ${this.activeParty?.name ?? 'no one'}’s place in the queue.` };
    const actor = this.party.find(p => p.id === actorId);
    const action = ACTIONS[actorId]?.find(a => a.id === actionId);
    if (!action) return { ok: false, reason: 'That actor cannot use this action.' };
    if (this.beat < action.cost) return { ok: false, reason: `Need ${action.cost} beat to use ${action.name}.` };
    const targetEnemy = this.enemies.find(e => e.id === targetId && e.alive);
    const targetAlly = this.party.find(p => p.id === targetId && p.alive);
    if (['lunge', 'mark', 'snare', 'harmonic', 'stun'].includes(actionId) && !targetEnemy) return { ok: false, reason: 'Choose a living foe.' };
    if (['brace', 'patch'].includes(actionId) && !targetAlly) return { ok: false, reason: 'Choose a living ally.' };

    this.beat -= action.cost;
    let message = '';
    if (actionId === 'lunge') {
      const amount = this.damage(targetEnemy, 18);
      this.beat = clamp(this.beat + 1, 0, 3);
      message = `${actor.name} drove the counterweight into ${targetEnemy.name} for ${amount}. +1 beat.`;
    } else if (actionId === 'brace') {
      actor.guard += 14; targetAlly.guard += 10;
      message = `${actor.name} braced. ${actor.name} +14 guard; ${targetAlly.name} +10.`;
    } else if (actionId === 'sweep') {
      const hits = this.livingEnemies.map(e => `${e.name} ${this.damage(e, 10)}`).join(' · ');
      message = `${actor.name} swept the stage: ${hits || 'no target'}.`;
    } else if (actionId === 'mark') {
      const amount = this.damage(targetEnemy, 11);
      if (targetEnemy.alive) targetEnemy.mark += 8;
      this.beat = clamp(this.beat + 1, 0, 3);
      message = `${actor.name} marked ${targetEnemy.name}: ${amount} now, +8 on its next hit. +1 beat.`;
    } else if (actionId === 'snare') {
      const amount = this.damage(targetEnemy, 7);
      if (targetEnemy.alive) targetEnemy.weakened += 8;
      this.beat = clamp(this.beat + 1, 0, 3);
      message = `${actor.name} tripped ${targetEnemy.name}: ${amount} now, next attack −8. +1 beat.`;
    } else if (actionId === 'patch') {
      const healed = Math.min(16, targetAlly.maxHp - targetAlly.hp);
      targetAlly.hp += healed;
      message = `${actor.name} repaired ${targetAlly.name} for ${healed} HP.`;
    } else if (actionId === 'harmonic') {
      const amount = this.damage(targetEnemy, 15);
      message = `${actor.name} struck ${targetEnemy.name} for ${amount}.`;
    } else if (actionId === 'stun') {
      const amount = this.damage(targetEnemy, 12);
      if (targetEnemy.alive) {
        targetEnemy.stunned = true;
        targetEnemy.intentText = 'CUT · no action';
      }
      message = `${actor.name} cut ${targetEnemy.name}’s measure: ${amount} damage; its intent is cancelled.`;
    } else if (actionId === 'aria') {
      const healed = [];
      this.party.filter(p => p.alive).forEach(p => {
        const amount = Math.min(9, p.maxHp - p.hp); p.hp += amount; p.guard += 5;
        if (amount) healed.push(`${p.name} +${amount}`);
      });
      message = `${actor.name} played House Refrain: ${healed.join(' · ') || 'no healing needed'}; all living allies +5 guard.`;
    }

    this.acted.push(actorId);
    actor.lastAction = actionId;
    this.lastAction = { actorId, actionId, targetId, round: this.round };
    this.note(message);
    if (this.livingEnemies.length === 0) this.finishWave();
    else if (!this.activeId) this.resolveEnemyPhase();
    return { ok: true, reason: message };
  }

  damage(enemy, base) {
    let amount = base + (enemy.mark || 0);
    enemy.mark = 0;
    amount = Math.max(1, amount);
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.alive = enemy.hp > 0;
    if (!enemy.alive) this.note(`${enemy.name} broke apart and fell silent.`);
    return amount;
  }

  consumeWeakness(enemy, base) {
    const amount = Math.max(0, base - (enemy.weakened || 0));
    enemy.weakened = 0;
    return amount;
  }

  hitParty(target, base) {
    if (!target?.alive) return 0;
    let amount = base;
    const absorbed = Math.min(target.guard, amount);
    target.guard -= absorbed;
    amount -= absorbed;
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    if (target.hp <= 0) { target.hp = 0; target.alive = false; this.note(`${target.name} is down.`); }
    return { dealt, absorbed };
  }

  resolveEnemyPhase() {
    const intents = this.livingEnemies.slice();
    intents.forEach(e => {
      if (!e.alive) return;
      if (e.stunned) { e.stunned = false; this.note(`${e.name}’s intent stayed cut.`); return; }
      if (e.role === 'charger' && !e.charging) {
        e.charging = true; this.note(`${e.name} wound up a falling sweep.`); return;
      }
      if (e.role === 'charger' && e.charging) {
        e.charging = false;
        const amount = this.consumeWeakness(e, e.attack);
        this.party.filter(p => p.alive).forEach(p => {
          const hit = this.hitParty(p, amount);
          this.note(`${e.name} dropped on ${p.name}: ${hit.dealt} HP, ${hit.absorbed} guarded.`);
        });
        return;
      }
      const base = e.role === 'boss' && e.intentKind === 'sweep' ? e.attack - 5 : e.attack;
      if (e.intentKind === 'sweep') {
        const amount = this.consumeWeakness(e, base);
        this.party.filter(p => p.alive).forEach(p => {
          const hit = this.hitParty(p, amount);
          this.note(`${e.name} fanned the stage: ${p.name} ${hit.dealt} HP, ${hit.absorbed} guarded.`);
        });
      } else {
        const target = this.party.find(p => p.id === e.targetId && p.alive) ?? [...this.party].filter(p => p.alive).sort((a, b) => (a.hp + a.guard) - (b.hp + b.guard))[0];
        if (!target) return;
        const amount = this.consumeWeakness(e, base);
        const hit = this.hitParty(target, amount);
        this.note(`${e.name} hit ${target.name}: ${hit.dealt} HP, ${hit.absorbed} guarded.`);
      }
    });
    if (!this.party.some(p => p.alive)) {
      this.status = 'defeat'; this.note('The troupe lost the stage. Reset to wind back the encounter.'); return;
    }
    this.round += 1;
    this.acted = [];
    this.refreshIntents();
  }

  finishWave() {
    if (this.waveIndex >= WAVES.length - 1) {
      this.status = 'victory';
      this.note('The final bell rang. The troupe reclaimed the ending.');
      return;
    }
    this.waveIndex += 1;
    this.round = 1;
    this.acted = [];
    this.spawnWave();
    this.note(`Act ${this.waveIndex + 1}: ${this.waveTitle}. The crew keeps its HP and beat.`);
  }

  snapshot() {
    return clone({
      status: this.status, waveIndex: this.waveIndex, wave: this.currentWaveNumber,
      round: this.round, beat: this.beat, order: this.order, acted: this.acted,
      activeId: this.activeId, party: this.party, enemies: this.enemies,
      waveTitle: this.waveTitle, waveSubtitle: this.waveSubtitle, log: this.log
    });
  }
}




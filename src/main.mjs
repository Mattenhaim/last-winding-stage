import * as pc from '../vendor/playcanvas.mjs';
import { ACTIONS, GameState, PARTY, WAVES } from './game-core.mjs';

const game = new GameState();
const $ = (selector) => document.querySelector(selector);
const ui = {
  waveLabel: $('#waveLabel'), waveSubtitle: $('#waveSubtitle'), beatPips: $('#beatPips'), beatCount: $('#beatCount'),
  stagePhase: $('#stagePhase'), roundLabel: $('#roundLabel'), partyList: $('#partyList'), enemyList: $('#enemyList'),
  battleLog: $('#battleLog'), timeline: $('#timeline'), queueHint: $('#queueHint'), activeName: $('#activeName'),
  activeRole: $('#activeRole'), actionHint: $('#actionHint'), actionButtons: $('#actionButtons'), sceneNote: $('#sceneNote'),
  curtain: $('#curtain'), startButton: $('#startButton'), endCurtain: $('#endCurtain'), endEyebrow: $('#endEyebrow'),
  endTitle: $('#endTitle'), endText: $('#endText'), againButton: $('#againButton'), resetButton: $('#resetButton'), arena: $('#arena')
};
let begun = false;
let pendingAction = null;
let scene = null;
let lastWave = game.waveIndex;

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const actorName = (id) => PARTY.find(p => p.id === id)?.name ?? 'The crew';
const actionInfo = (id, actionId) => ACTIONS[id]?.find(a => a.id === actionId);
const requiresEnemy = (id) => ['lunge', 'mark', 'snare', 'harmonic', 'stun'].includes(id);
const requiresAlly = (id) => ['brace', 'patch'].includes(id);

function c(hex) {
  const value = hex.replace('#', '');
  return new pc.Color(parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255);
}

function buildRenderer() {
  const app = new pc.Application(ui.arena, {
    graphicsDeviceOptions: { alpha: false, antialias: true, powerPreference: 'high-performance' },
    keyboard: new pc.Keyboard(window)
  });
  app.setCanvasFillMode(pc.FILLMODE_NONE);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  const fit = () => {
    const w = ui.arena.clientWidth, h = ui.arena.clientHeight;
    if (w > 0 && h > 0) app.resizeCanvas(w, h);
  };
  const watcher = new ResizeObserver(fit);
  watcher.observe(ui.arena);
  fit();
  app.scene.ambientLight = new pc.Color(0.42, 0.44, 0.47);
  app.scene.exposure = 1.22;
  const camera = new pc.Entity('Audience camera');
  camera.addComponent('camera', {
    clearColor: new pc.Color(0.052, 0.075, 0.078),
    fov: 38,
    nearClip: 0.1,
    farClip: 70,
    toneMapping: pc.TONEMAP_FILMIC
  });
  camera.setLocalPosition(0, 6.25, 12.4);
  camera.lookAt(0, 1.55, -0.5);
  app.root.addChild(camera);

  const sun = new pc.Entity('warm house lamp');
  sun.addComponent('light', { type: 'directional', color: c('#f5d99e'), intensity: 1.5, castShadows: false });
  sun.setLocalEulerAngles(43, 23, 0);
  app.root.addChild(sun);
  const fill = new pc.Entity('blue fly loft fill');
  fill.addComponent('light', { type: 'directional', color: c('#91c8d6'), intensity: 0.62, castShadows: false });
  fill.setLocalEulerAngles(295, 205, 0);
  app.root.addChild(fill);

  const materials = new Map();
  const mat = (hex, emissive = 0) => {
    const key = `${hex}/${emissive}`;
    if (materials.has(key)) return materials.get(key);
    const diffuse = c(hex);
    const material = new pc.StandardMaterial();
    material.diffuse = diffuse;
    material.emissive = new pc.Color(diffuse.r * emissive, diffuse.g * emissive, diffuse.b * emissive);
    material.metalness = hex === '#d9b46e' || hex === '#85724d' ? 0.6 : 0.16;
    material.roughness = 0.46;
    material.update();
    materials.set(key, material);
    return material;
  };
  const part = (parent, name, type, pos, scale, color, rotation = [0, 0, 0], glow = 0) => {
    const entity = new pc.Entity(name);
    parent.addChild(entity);
    entity.addComponent('render', { type, material: mat(color, glow) });
    entity.setLocalPosition(pos[0], pos[1], pos[2]);
    entity.setLocalScale(scale[0], scale[1], scale[2]);
    entity.setLocalEulerAngles(rotation[0], rotation[1], rotation[2]);
    return entity;
  };

  const stage = new pc.Entity('The cracked clockwork stage');
  app.root.addChild(stage);
  part(stage, 'understage', 'box', [0, -0.48, -0.15], [14.1, 0.8, 8.9], '#161d1e');
  part(stage, 'painted deck', 'plane', [0, -0.06, 0], [13.5, 1, 8.5], '#2c3431');
  part(stage, 'backdrop', 'box', [0, 3.12, -4.35], [13.4, 6.6, 0.28], '#1c2929');
  part(stage, 'gold foot line', 'box', [0, 0.012, -3.82], [11.8, 0.06, 0.08], '#ad8950', [0, 0, 0], 0.18);
  part(stage, 'clock shaft', 'box', [0, 3.15, -4.06], [0.15, 5.7, 0.09], '#594936');
  part(stage, 'clock crossbeam', 'box', [0, 3.15, -4.04], [5.9, 0.13, 0.1], '#6e5a3a');
  part(stage, 'bell hanger', 'cylinder', [0, 4.55, -3.85], [0.12, 1.25, 0.12], '#d9b46e');
  part(stage, 'silent bell', 'sphere', [0, 3.92, -3.67], [0.58, 0.68, 0.46], '#b48b4e', [0, 0, 0], 0.08);
  part(stage, 'bell lip', 'cylinder', [0, 3.67, -3.64], [0.68, 0.13, 0.56], '#d8af61');
  part(stage, 'bell clapper', 'sphere', [0, 3.33, -3.64], [0.14, 0.14, 0.14], '#f0d896', [0, 0, 0], 0.3);
  // The two segmented clock faces are hand-built from boxes; no image or model assets are used.
  for (let i = 0; i < 16; i += 1) {
    const a = (Math.PI * 2 * i) / 16;
    const x = Math.cos(a), y = Math.sin(a);
    part(stage, `outer clock tooth ${i}`, 'box', [x * 2.62, 3.12 + y * 2.62, -3.98], [0.78, 0.16, 0.13], i % 2 ? '#aa8853' : '#cfaa68', [0, 0, (a * 180 / Math.PI) + 90], i % 4 === 0 ? 0.12 : 0);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * 2 * i) / 12;
    const x = Math.cos(a), y = Math.sin(a);
    part(stage, `inner clock tooth ${i}`, 'box', [x * 1.76, 3.12 + y * 1.76, -3.9], [0.5, 0.09, 0.09], '#617a73', [0, 0, (a * 180 / Math.PI) + 90]);
  }
  for (const x of [-5.75, 5.75]) {
    part(stage, 'stage pillar', 'cylinder', [x, 2.25, -3.67], [0.22, 4.2, 0.22], '#596057');
    part(stage, 'pillar collar', 'cylinder', [x, 4.26, -3.67], [0.39, 0.22, 0.39], '#b08b54');
    part(stage, 'pillar foot', 'box', [x, 0.15, -3.67], [0.7, 0.28, 0.54], '#796548');
    part(stage, 'gallery lantern', 'sphere', [x, 4.8, -3.65], [0.23, 0.3, 0.23], '#dfad58', [0, 0, 0], 0.6);
  }
  // Hand-painted floor tracks lead the eye from troupe to opposing wings.
  for (let i = -4; i <= 4; i += 1) {
    part(stage, 'deck seam', 'box', [i * 0.8, -0.013, -0.2], [0.025, 0.018, 7.1], '#53615a');
  }
  for (const [x, color] of [[-3.55, '#e8a65d'], [3.55, '#df8270']]) {
    part(stage, 'wing medallion', 'sphere', [x, 0.035, 0], [1.4, 0.055, 1.4], color, [0, 0, 0], 0.025);
    part(stage, 'medallion inset', 'sphere', [x, 0.07, 0], [1.05, 0.035, 1.05], '#252d2b');
  }
  const centerMarks = [];
  for (let i = 0; i < 4; i += 1) {
    centerMarks.push(part(stage, 'four-beat stage glyph', 'box', [0, 0.07, 0], [0.45, 0.05, 0.1], i % 2 ? '#bb9655' : '#759b91', [0, 0, 45 + i * 90], 0.05));
  }

  const hand = new pc.Entity('Second hand pivot');
  stage.addChild(hand);
  hand.setLocalPosition(0,3.12,-3.77);
  part(hand, 'bronze sweep', 'box', [0,1,0], [0.065,2.1,0.08], '#f0bc78', [0,0,0], 0.32);
  part(hand, 'teal pendulum', 'sphere', [0,-0.48,0], [0.28,0.28,0.14], '#7adacb', [0,0,0], 0.44);
  part(hand, 'long balance', 'box', [0,-0.26,0], [0.07,0.54,0.06], '#f0bc78', [0,0,0], 0.24);
  part(hand, 'central pivot', 'sphere', [0,0,0.12], [0.24,0.24,0.24], '#ffd37e', [0,0,0], 0.3);
  const roots = new Map();
  const animated = [];
  const createModel = (id, color, side, role, slot) => {
    const root = new pc.Entity(`${id} miniature`);
    app.root.addChild(root);
    const x = side === 'party' ? [-4.82, -3.27, -1.78][slot % 3] : [1.87, 3.38, 4.89][slot % 3];
    const z = side === 'party' ? 0.30 + (slot === 1 ? 0.54 : 0) : -0.28 - (slot === 1 ? 0.18 : 0);
    root.setLocalPosition(x, 0, z);
    const dark = side === 'party' ? '#303735' : '#323338';
    const skin = side === 'party' ? '#d3bda2' : '#b2a28c';
    const hue = color;
    const isNera = id === 'nera';
    const isRill = id === 'rill';
    const isOtti = id === 'otti';
    if (side === 'party' && isNera) {
      part(root, 'counterweight boots', 'box', [-0.18, 0.15, 0], [0.23, 0.25, 0.29], dark);
      part(root, 'counterweight boots', 'box', [0.18, 0.15, 0], [0.23, 0.25, 0.29], dark);
      part(root, 'copper coat', 'box', [0, 0.78, 0], [0.6, 0.82, 0.4], hue, [0, 0, -2]);
      part(root, 'collar', 'box', [0, 1.24, 0], [0.58, 0.15, 0.43], '#e8c48a');
      part(root, 'mask', 'sphere', [0, 1.55, 0.03], [0.36, 0.37, 0.34], skin);
      part(root, 'brass helmet', 'cylinder', [0, 1.79, 0.02], [0.43, 0.16, 0.43], '#d9b46e');
      part(root, 'helmet fin', 'cone', [0.02, 1.98, 0], [0.16, 0.31, 0.16], '#e6c274');
      part(root, 'eye shade', 'box', [0, 1.57, 0.31], [0.4, 0.085, 0.035], '#26302d');
      part(root, 'eye light', 'sphere', [0.11, 1.59, 0.342], [0.055, 0.04, 0.025], '#8be1d0', [0, 0, 0], 0.8);
      part(root, 'counterweight pauldron', 'sphere', [-0.39, 1.1, 0], [0.24, 0.29, 0.3], '#a7804c');
      part(root, 'mace haft', 'box', [0.57, 0.8, 0], [0.12, 0.9, 0.13], '#70583b', [0, 0, -25]);
      part(root, 'counterweight head', 'box', [0.82, 1.22, 0], [0.34, 0.35, 0.27], '#d4b066', [0, 0, -22], 0.08);
    } else if (side === 'party' && isRill) {
      part(root, 'needle coat hem', 'cone', [0, 0.56, 0], [0.56, 1.05, 0.46], '#3d6968');
      part(root, 'needle coat', 'box', [0, 0.89, 0], [0.52, 0.69, 0.37], hue);
      part(root, 'brass seam', 'box', [0, 0.92, 0.2], [0.08, 0.68, 0.025], '#e4c77e');
      part(root, 'quill head', 'sphere', [0, 1.52, 0.03], [0.34, 0.37, 0.32], skin);
      part(root, 'quill cap', 'cone', [0, 1.85, -0.03], [0.41, 0.37, 0.39], '#526e70');
      part(root, 'goggle rim', 'cylinder', [0, 1.56, 0.28], [0.29, 0.1, 0.08], '#d9b46e', [90, 0, 0]);
      part(root, 'goggle glass', 'sphere', [0, 1.57, 0.32], [0.2, 0.11, 0.06], '#77d7cd', [0, 0, 0], 0.35);
      part(root, 'folded wing', 'box', [-0.39, 0.91, -0.06], [0.32, 0.61, 0.09], '#81bdb0', [0, 0, 20]);
      part(root, 'pinion bow', 'box', [0.48, 0.92, 0.08], [0.12, 0.84, 0.1], '#c6a764', [0, 0, -24]);
      part(root, 'pinion string', 'box', [0.56, 0.9, 0.13], [0.025, 0.8, 0.025], '#efe5c5', [0, 0, -24]);
    } else if (side === 'party' && isOtti) {
      part(root, 'cantor robe', 'cone', [0, 0.68, 0], [0.64, 1.42, 0.52], hue);
      part(root, 'robe inset', 'box', [0, 0.87, 0.25], [0.36, 0.64, 0.05], '#453b62');
      part(root, 'cantor face', 'sphere', [0, 1.59, 0.02], [0.34, 0.35, 0.31], skin);
      part(root, 'bell hood', 'cylinder', [0, 1.84, -0.02], [0.46, 0.19, 0.44], '#a68bd1');
      part(root, 'hood point', 'cone', [0, 2.03, -0.01], [0.25, 0.33, 0.24], '#c3a0eb');
      part(root, 'moon visor', 'box', [0, 1.6, 0.3], [0.38, 0.08, 0.05], '#312a42');
      part(root, 'moon eye', 'sphere', [-0.1, 1.62, 0.34], [0.05, 0.045, 0.03], '#e7d18c', [0, 0, 0], 0.8);
      part(root, 'hand bell stem', 'box', [0.56, 0.88, 0], [0.1, 0.85, 0.1], '#8a754c', [0, 0, -10]);
      part(root, 'hand bell', 'sphere', [0.61, 1.34, 0], [0.23, 0.27, 0.23], '#e1bd69', [0, 0, 0], 0.1);
      part(root, 'bell clapper', 'sphere', [0.61, 1.1, 0], [0.07, 0.07, 0.07], '#f0d78e');
    } else if (role === 'duelist') {
      part(root, 'usher tailcoat', 'cone', [0, 0.62, 0], [0.56, 1.18, 0.49], '#514744');
      part(root, 'usher waistcoat', 'box', [0, 0.88, 0.21], [0.39, 0.59, 0.11], hue);
      part(root, 'porcelain mask', 'sphere', [0, 1.56, 0.02], [0.32, 0.36, 0.3], '#dfd4bc');
      part(root, 'top hat brim', 'cylinder', [0, 1.82, 0], [0.49, 0.11, 0.46], '#372f30');
      part(root, 'top hat', 'cylinder', [0, 2.04, 0], [0.31, 0.39, 0.31], hue);
      part(root, 'usher eye slit', 'box', [0.04, 1.57, 0.3], [0.23, 0.045, 0.04], '#322e2b');
      part(root, 'rapier', 'box', [0.47, 0.94, 0], [0.07, 1.1, 0.07], '#c6d5ca', [0, 0, -30], 0.08);
      part(root, 'rapier guard', 'box', [0.48, 0.62, 0], [0.36, 0.08, 0.08], '#d6ab5f');
    } else if (role === 'hunter') {
      part(root, 'spring pod', 'sphere', [0, 0.77, 0], [0.56, 0.6, 0.46], hue);
      part(root, 'hunter mask', 'box', [0, 1.25, 0.09], [0.42, 0.38, 0.37], '#d7d0bc');
      part(root, 'hunter eye band', 'box', [0, 1.29, 0.29], [0.4, 0.08, 0.05], '#3a3632');
      part(root, 'hunter eye', 'sphere', [0.1, 1.3, 0.33], [0.055, 0.04, 0.025], '#e57463', [0, 0, 0], 0.7);
      for (let i = 0; i < 4; i += 1) {
        part(root, 'coiled leg', 'box', [i % 2 ? 0.35 : -0.35, 0.24, i < 2 ? -0.2 : 0.2], [0.43, 0.13, 0.17], '#877356', [0, i % 2 ? 0 : 180, (i % 2 ? 1 : -1) * 16]);
      }
      part(root, 'spring crown', 'cone', [0, 1.67, 0], [0.22, 0.42, 0.22], '#d9b46e', [0, 0, 12]);
      part(root, 'needle arm', 'box', [0.45, 0.91, 0.04], [0.47, 0.16, 0.13], '#9b8058', [0, 0, -20]);
    } else if (role === 'sweeper') {
      part(root, 'chorus shawl', 'cone', [0, 0.76, 0], [0.7, 1.2, 0.6], '#666573');
      part(root, 'chorus mask', 'sphere', [0, 1.48, 0.12], [0.38, 0.41, 0.35], '#d4cbb7');
      part(root, 'chorus brow', 'box', [0, 1.62, 0.36], [0.5, 0.14, 0.07], '#565461');
      part(root, 'chorus mouth', 'box', [0, 1.34, 0.4], [0.21, 0.04, 0.03], '#3c3339');
      part(root, 'floating mask left', 'sphere', [-0.58, 1.2, -0.08], [0.16, 0.2, 0.15], '#aaa4a9');
      part(root, 'floating mask right', 'sphere', [0.58, 1.2, -0.08], [0.16, 0.2, 0.15], '#aaa4a9');
    } else if (role === 'charger') {
      part(root, 'hound chassis', 'box', [0, 0.79, 0], [0.85, 0.58, 0.59], '#5c4a42');
      part(root, 'hound boiler', 'cylinder', [0, 1.12, -0.01], [0.4, 0.27, 0.4], hue);
      part(root, 'hound muzzle', 'box', [0.49, 0.91, 0.24], [0.42, 0.26, 0.36], '#d98a69');
      part(root, 'hound eye', 'sphere', [0.57, 1.0, 0.43], [0.075, 0.055, 0.035], '#ffe091', [0, 0, 0], 0.9);
      part(root, 'left horn', 'cone', [-0.26, 1.52, 0], [0.18, 0.5, 0.18], '#cfad70', [0, 0, -25]);
      part(root, 'right horn', 'cone', [0.22, 1.53, 0], [0.18, 0.5, 0.18], '#cfad70', [0, 0, 23]);
      part(root, 'front gear wheel', 'cylinder', [0.3, 0.38, 0.31], [0.21, 0.13, 0.21], '#ba985a', [90, 0, 0]);
      part(root, 'rear gear wheel', 'cylinder', [-0.34, 0.38, 0.31], [0.21, 0.13, 0.21], '#ba985a', [90, 0, 0]);
    } else {
      part(root, 'regent mantle', 'cone', [0, 0.72, 0], [0.76, 1.48, 0.62], '#463b49');
      part(root, 'regent breastplate', 'box', [0, 1.0, 0.12], [0.66, 0.85, 0.42], '#8d655a');
      part(root, 'regent collar', 'box', [0, 1.48, 0.14], [0.89, 0.2, 0.55], '#d9b46e');
      part(root, 'regent porcelain', 'sphere', [0, 1.83, 0.1], [0.37, 0.39, 0.33], '#dbd2be');
      part(root, 'regent crown base', 'cylinder', [0, 2.08, 0.08], [0.47, 0.16, 0.42], '#d0a955');
      for (let i = 0; i < 5; i += 1) part(root, 'crown tooth', 'cone', [-0.31 + i * 0.155, 2.31 + (i % 2) * 0.08, 0.08], [0.12, 0.35, 0.12], i === 2 ? '#f1d98e' : '#bf9c58');
      part(root, 'regent visor', 'box', [0, 1.86, 0.4], [0.4, 0.08, 0.06], '#42343b');
      part(root, 'clock core', 'sphere', [0, 1.0, 0.37], [0.18, 0.2, 0.06], '#f2ce7c', [0, 0, 0], 0.55);
      part(root, 'regent scepter', 'box', [0.61, 1.1, -0.02], [0.1, 1.2, 0.1], '#d0ad67', [0, 0, -16]);
      part(root, 'scepter bell', 'sphere', [0.79, 1.7, -0.02], [0.27, 0.3, 0.25], '#dfbd74', [0, 0, 0], 0.22);
    }
    const badge = part(root, 'footlight', 'sphere', [0, 0.04, 0.1], [0.55, 0.055, 0.53], color, [0, 0, 0], side === 'party' ? 0.2 : 0.13);
    badge.render.castShadows = false;
    const item = { root, x, z, phase: slot * 1.7 + (side === 'party' ? 0 : 1.1), side };
    roots.set(id, item); animated.push(item);
    return item;
  };

  const sync = (state) => {
    const present = new Set();
    state.party.forEach((p, i) => {
      present.add(p.id);
      let item = roots.get(p.id);
      if (!item) item = createModel(p.id, p.color, 'party', 'party', i);
      item.root.enabled = p.alive;
      const focus = state.activeId === p.id && begun;
      item.root.setLocalScale(focus ? 1.08 : 1, focus ? 1.08 : 1, focus ? 1.08 : 1);
    });
    state.enemies.forEach(e => {
      present.add(e.id);
      let item = roots.get(e.id);
      if (!item) item = createModel(e.id, e.color, 'enemy', e.role, e.slot);
      item.root.enabled = e.alive;
      item.root.setLocalScale(1, 1, 1);
    });
    for (const [id, item] of roots) if (!present.has(id)) item.root.enabled = false;
  };
  let t = 0;
  app.on('update', (dt) => {
    t += Math.min(0.1, Math.max(0, dt));
    hand.setLocalEulerAngles(0,0,-(35+t*6)%360);
    animated.forEach(item => {
      if (!item.root.enabled) return;
      item.root.setLocalPosition(item.x, 0.035 * Math.sin(t * 1.8 + item.phase), item.z);
    });
  });
  app.start();
  return { app, sync };
}

function targetClass(type) {
  if (!begun || !pendingAction) return '';
  if (type === 'enemy' && requiresEnemy(pendingAction) || type === 'ally' && requiresAlly(pendingAction)) return ' targetable';
  return '';
}

function render() {
  const s = game.snapshot();
  const remaining = s.enemies.filter(e => e.alive).length;
  ui.waveLabel.textContent = `ACT ${['I', 'II', 'III'][s.waveIndex]} · ${s.waveTitle.toUpperCase()}`;
  ui.waveSubtitle.textContent = s.waveSubtitle;
  ui.beatCount.textContent = `${s.beat} / 3`;
  ui.beatPips.innerHTML = [0, 1, 2].map(i => `<span class="beat-pip${i < s.beat ? ' on' : ''}"></span>`).join('');
  ui.roundLabel.textContent = `ROUND ${String(s.round).padStart(2, '0')}`;
  ui.stagePhase.textContent = !begun ? 'THE HOUSE IS LISTENING' : s.status === 'playing' ? 'PLAYER PHASE · READ THE TELLS' : s.status === 'victory' ? 'HOUSE LIGHTS · THE CURTAIN CALLS' : 'HOUSE LIGHTS · THE STAGE IS LOST';
  ui.sceneNote.textContent = pendingAction
    ? `Choose ${requiresAlly(pendingAction) ? 'an ally' : 'a foe'} for ${actionInfo(s.activeId, pendingAction)?.name ?? 'the cue'}.`
    : s.status === 'playing' ? `Act ${s.waveIndex + 1} · intent rail is public · ${remaining} foe${remaining === 1 ? ' remains' : 's remain'}.` : 'The clock has reached its final mark.';
  document.body.classList.toggle('target-mode', !!pendingAction);

  ui.partyList.innerHTML = s.party.map(p => {
    const hp = Math.round((p.hp / p.maxHp) * 100);
    const current = p.id === s.activeId && begun && s.status === 'playing';
    const readyTarget = pendingAction && requiresAlly(pendingAction) && p.alive;
    return `<button class="crew-card${current ? ' current' : ''}${p.alive ? '' : ' fallen'}${readyTarget ? ' targetable' : ''}" type="button" data-ally="${p.id}" aria-label="${escapeHTML(p.name)}, ${p.hp} of ${p.maxHp} health${p.guard ? `, ${p.guard} guard` : ''}" ${readyTarget ? '' : 'tabindex="-1"'}>
      <span class="crew-avatar" style="--actor-color:${p.color}">${p.glyph}</span><span><span class="crew-name">${escapeHTML(p.name)}</span><span class="crew-role">${escapeHTML(p.role)}${p.guard ? ` · ⛨ ${p.guard}` : ''}</span></span><span class="hp-label">${p.hp}/${p.maxHp}</span>
      <span class="hp-track"><span class="hp-fill" style="width:${hp}%"></span></span></button>`;
  }).join('');

  ui.enemyList.innerHTML = s.enemies.map(e => {
    const hp = Math.round((e.hp / e.maxHp) * 100);
    const canTarget = pendingAction && requiresEnemy(pendingAction) && e.alive;
    return `<button class="enemy-card${e.alive ? '' : ' fallen'}${canTarget ? ' targetable' : ''}" type="button" data-enemy="${e.id}" aria-label="${escapeHTML(e.name)}, ${e.hp} of ${e.maxHp} health, ${e.alive ? 'next cue ' + escapeHTML(e.intentText || '') : 'defeated'}" ${canTarget ? '' : 'tabindex="-1"'}>
      <span class="enemy-head"><span class="enemy-name">${escapeHTML(e.name)}</span><span class="enemy-role">${escapeHTML(e.role.toUpperCase())}</span></span><span class="enemy-hp">${e.hp}/${e.maxHp}</span>
      <span class="enemy-cue">${e.alive ? escapeHTML(e.intentText || 'WAIT · no action') : 'SILENT · defeated'}${e.mark ? ` · MARK +${e.mark}` : ''}${e.weakened ? ` · WEAK −${e.weakened}` : ''}</span>
      <span class="enemy-track"><span class="enemy-fill" style="width:${hp}%"></span></span></button>`;
  }).join('');

  ui.timeline.innerHTML = s.order.map((id, i) => {
    const p = s.party.find(member => member.id === id);
    const active = id === s.activeId && begun && s.status === 'playing';
    const done = s.acted.includes(id) || !p.alive;
    const movable = begun && s.status === 'playing' && s.acted.length === 0;
    return `<div class="queue-seat${active ? ' is-active' : ''}${done ? ' is-done' : ''}"><strong>${escapeHTML(p.name)}</strong><small>${done ? 'MARK CLEARED' : active ? 'ACTING NOW' : escapeHTML(p.role.toUpperCase())}</small><span class="seat-num">0${i + 1}</span>
      <button class="queue-move up" type="button" data-order-id="${id}" data-direction="-1" aria-label="Move ${escapeHTML(p.name)} earlier" ${!movable || i === 0 ? 'disabled' : ''}>▲</button>
      <button class="queue-move down" type="button" data-order-id="${id}" data-direction="1" aria-label="Move ${escapeHTML(p.name)} later" ${!movable || i === 2 ? 'disabled' : ''}>▼</button></div>`;
  }).join('');
  ui.queueHint.textContent = begun && s.acted.length ? 'LOCKED UNTIL NEXT ROUND' : 'ORDER SETS BEFORE FIRST MOVE';

  const active = s.party.find(p => p.id === s.activeId);
  if (active && s.status === 'playing') {
    ui.activeName.textContent = active.name;
    ui.activeRole.textContent = `${active.role} · one action this round`;
    const actions = ACTIONS[active.id];
    ui.actionButtons.innerHTML = actions.map((a, index) => `<button class="skill-button${pendingAction === a.id ? ' pending' : ''}" type="button" data-action="${a.id}" ${!begun || s.beat < a.cost ? 'disabled' : ''} title="${escapeHTML(a.hint)}"><span class="skill-name">${escapeHTML(a.name)}<span class="skill-cost">${a.cost ? `◈ ${a.cost}` : `0${index + 1}`}</span></span><span class="skill-detail">${escapeHTML(a.text)}</span></button>`).join('');
    ui.actionHint.textContent = pendingAction ? `Targeting ${actionInfo(active.id, pendingAction)?.name}: click a glowing ${requiresAlly(pendingAction) ? 'crew card' : 'foe card'}, or use Tab and Enter.` : `${active.role}: ${actions[0].hint}`;
  } else {
    ui.activeName.textContent = s.status === 'victory' ? 'Curtain call' : s.status === 'defeat' ? 'The house is dark' : '—';
    ui.activeRole.textContent = s.status === 'victory' ? 'The final bell belongs to the troupe.' : s.status === 'defeat' ? 'The company was pushed off the stage.' : 'No actors remain';
    ui.actionButtons.innerHTML = '<button class="skill-button" type="button" disabled><span class="skill-name">The act is closed</span><span class="skill-detail">Reset to wind the clock again.</span></button>';
    ui.actionHint.textContent = s.status === 'victory' ? 'The three-act encounter is complete.' : 'Reset, then protect the troupe with guard, healing and interrupted cues.';
  }
  ui.battleLog.innerHTML = s.log.slice(0, 6).map((entry) => `<li>${escapeHTML(entry.text)}</li>`).join('');
  ui.endCurtain.hidden = s.status === 'playing' || !begun;
  if (s.status === 'victory') {
    ui.endEyebrow.textContent = 'THE HOUSE REMEMBERS';
    ui.endTitle.textContent = 'The last note returned.';
    ui.endText.textContent = 'Three acts survived. The troupe has the ending, and every clock face in the tower has begun to move again.';
  } else if (s.status === 'defeat') {
    ui.endEyebrow.textContent = 'THE CLOCK KEPT THE STAGE';
    ui.endTitle.textContent = 'The cue was lost.';
    ui.endText.textContent = 'The company reached the finale first. Reorder before the first move, cancel the wind-up, and use the crew’s guard and repair cues.';
  }
  if (scene) scene.sync(s);
  if (!ui.endCurtain.hidden) ui.againButton.focus({ preventScroll: true });
}

function takeAction(actorId, actionId, targetId = null) {
  const result = game.act(actorId, actionId, targetId);
  if (!result.ok) {
    ui.actionHint.textContent = result.reason;
    return false;
  }
  pendingAction = null;
  if (game.waveIndex !== lastWave) {
    lastWave = game.waveIndex;
    ui.sceneNote.textContent = `Act ${game.waveIndex + 1} · ${game.waveTitle}. The troupe carries its remaining HP and Beat.`;
  }
  render();
  return true;
}

function requestAction(actionId) {
  if (!begun || game.status !== 'playing' || !game.activeId) return;
  const actorId = game.activeId;
  const action = actionInfo(actorId, actionId);
  if (!action) return;
  if (game.beat < action.cost) {
    ui.actionHint.textContent = `Need ${action.cost} Beat. Build tempo with Counterweight, Pinion Mark or Tripline.`;
    return;
  }
  if (requiresEnemy(actionId) || requiresAlly(actionId)) {
    pendingAction = actionId;
    render();
    const selector = requiresAlly(actionId) ? '[data-ally]' : '[data-enemy]';
    document.querySelector(`${selector}:not(.fallen):not([tabindex="-1"])`)?.focus();
    return;
  }
  takeAction(actorId, actionId);
}

ui.actionButtons.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) requestAction(button.dataset.action);
});
ui.enemyList.addEventListener('click', event => {
  const button = event.target.closest('[data-enemy]');
  if (!button || !pendingAction || !requiresEnemy(pendingAction)) return;
  takeAction(game.activeId, pendingAction, button.dataset.enemy);
});
ui.partyList.addEventListener('click', event => {
  const button = event.target.closest('[data-ally]');
  if (!button || !pendingAction || !requiresAlly(pendingAction)) return;
  takeAction(game.activeId, pendingAction, button.dataset.ally);
});
ui.timeline.addEventListener('click', event => {
  const button = event.target.closest('[data-order-id]');
  if (!button || button.disabled) return;
  const result = game.moveOrder(button.dataset.orderId, Number(button.dataset.direction));
  if (result.ok) { pendingAction = null; render(); }
});
ui.startButton.addEventListener('click', () => {
  begun = true;
  ui.curtain.hidden = true;
  render();
  ui.arena.focus({ preventScroll: true });
});
ui.resetButton.addEventListener('click', () => {
  game.reset(); lastWave = game.waveIndex; pendingAction = null; begun = true; ui.curtain.hidden = true; render();
});
ui.againButton.addEventListener('click', () => {
  game.reset(); lastWave = game.waveIndex; pendingAction = null; begun = true; render();
});
window.addEventListener('keydown', event => {
  if (!begun || game.status !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (['1', '2', '3'].includes(event.key) && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
    const index = Number(event.key) - 1;
    const action = ACTIONS[game.activeId]?.[index];
    if (action) requestAction(action.id);
  }
  if (event.key === 'Escape' && pendingAction) { pendingAction = null; render(); ui.actionHint.textContent = 'Target selection cancelled. Choose a different cue.'; }
});

try {
  scene = buildRenderer();
  render();
} catch (error) {
  console.error('PlayCanvas startup failed', error);
  ui.sceneNote.textContent = `The 3D stage could not start: ${error.message}. Open in a current desktop Edge with WebGL enabled.`;
  ui.stagePhase.textContent = '3D STAGE COULD NOT START';
}


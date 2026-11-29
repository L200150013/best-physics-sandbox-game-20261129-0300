// Tumbleworks — bootstrap: the game loop, the HUD wiring, and the shots.
// This file turns the modules into a game: it builds the engine, the world
// and the tools, runs the loop, wires the toolbar and the challenge panel,
// and, when the page opens with ?shot=, stages one fixed scene instead of
// the free-play starter. Nothing here does physics or drawing itself.

import { WORLD, DEFAULT_SEED } from './config.js';
import { Engine } from './engine.js';
import { World } from './world.js';
import { Tools, TOOL_KEYS, toolLabel } from './tools.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { MATERIALS, TOOL_ORDER } from './materials.js';
import { makeRng } from './random.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const audio = new Audio();
const renderer = new Renderer(canvas);
const engine = new Engine({
  onBreak(x, y, mat) {
    renderer.spawnDust(x, y, 6, mat === 'steel' ? '#9aa7b3' : '#c9b18a');
    renderer.spawnSparks(x, y, mat === 'steel' ? 8 : 3);
    audio.snap();
  },
  onImpact(x, y, strength) {
    if (strength > 0.45) {
      renderer.spawnDust(x, y, 2);
      audio.thud(strength);
    }
  },
});
const world = new World(engine);
const tools = new Tools(world, engine, audio);
const game = { engine, world, tools, renderer, audio, time: 0, paused: false, fps: 60 };

// --- the HUD ---------------------------------------------------------------

const toolbar = document.getElementById('toolbar');
const challengeEls = {};
let partsEl;
let fpsEl;
let cannonEl;

function buildToolbar() {
  const names = [...TOOL_ORDER, 'grab', 'erase', 'cannon'];
  for (const name of names) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = name;
    btn.textContent = toolLabel(name);
    btn.title = MATERIALS[name] ? MATERIALS[name].blurb : toolLabel(name);
    btn.addEventListener('click', () => selectTool(name));
    toolbar.appendChild(btn);
  }
  const sep = document.createElement('span');
  sep.className = 'sep';
  toolbar.appendChild(sep);
  for (const [label, fn] of [['Pause', togglePause], ['Quake', fireQuake], ['Clear', clearWorld], ['Reset', resetWorld]]) {
    const btn = document.createElement('button');
    btn.className = 'tool action';
    btn.textContent = label;
    btn.addEventListener('click', fn);
    toolbar.appendChild(btn);
  }
  partsEl = document.getElementById('parts');
  fpsEl = document.getElementById('fps');
  cannonEl = document.getElementById('cannon-left');
  selectTool('wood');
}

function selectTool(name) {
  tools.setTool(name);
  for (const btn of toolbar.querySelectorAll('.tool[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === name);
  }
  announce(`${toolLabel(name)} selected.`);
}

function buildChallenges() {
  const panel = document.getElementById('challenges');
  const defs = [
    { id: 'bridge', btn: 'Test Cart', run: () => world.testBridge() },
    { id: 'tower', btn: 'Quake!', run: () => world.testQuake() },
    { id: 'demo', btn: 'Fire Cannon', run: () => tools.setTool('cannon') },
  ];
  for (const def of defs) {
    const card = document.createElement('div');
    card.className = 'challenge';
    card.id = `challenge-${def.id}`;
    const title = document.createElement('h3');
    title.textContent = world.challenges[def.id].title || def.id;
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = world.challenges[def.id].note;
    const btn = document.createElement('button');
    btn.textContent = def.btn;
    btn.addEventListener('click', () => { audio.unlock(); def.run(); });
    const stars = document.createElement('p');
    stars.className = 'stars';
    card.append(title, note, btn, stars);
    panel.appendChild(card);
    challengeEls[def.id] = { card, note, stars };
  }
}

function refreshChallenges() {
  for (const id of Object.keys(world.challenges)) {
    const c = world.challenges[id];
    const el = challengeEls[id];
    if (!el) continue;
    el.card.classList.toggle('done', c.status === 'done');
    el.note.textContent = c.status === 'done'
      ? `Done — ${'★'.repeat(c.stars)}${'☆'.repeat(3 - c.stars)}`
      : c.note;
    el.stars.textContent = c.status === 'done' ? '' : '';
  }
  if (cannonEl) cannonEl.textContent = `Cannonballs: ${world.cannonLeft}`;
  if (partsEl) {
    partsEl.textContent = `Parts: ${engine.aliveParticles().length} · Beams: ${engine.aliveSticks().length}`;
  }
}

function togglePause() {
  game.paused = !game.paused;
  announce(game.paused ? 'Paused.' : 'Playing.');
}

function fireQuake() {
  audio.unlock();
  world.testQuake();
  renderer.shake = 1.2;
}

function clearWorld() {
  world.clearWorld();
}

function resetWorld() {
  world.reset();
  announce('World reset.');
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// --- input -----------------------------------------------------------------

function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((ev.clientY - rect.top) / rect.height) * WORLD.height,
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  canvas.setPointerCapture(ev.pointerId);
  const p = Tools.clampPoint(...Object.values(canvasPoint(ev)));
  tools.pointerDown(p.x, p.y);
});
canvas.addEventListener('pointermove', (ev) => {
  const p = Tools.clampPoint(...Object.values(canvasPoint(ev)));
  tools.pointerMove(p.x, p.y);
});
canvas.addEventListener('pointerup', (ev) => {
  const p = Tools.clampPoint(...Object.values(canvasPoint(ev)));
  tools.pointerUp(p.x, p.y);
});
canvas.addEventListener('pointercancel', () => { tools.down = false; tools.grabbed = null; });

window.addEventListener('keydown', (ev) => {
  if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
  const key = ev.key.toLowerCase();
  if (TOOL_KEYS[key]) { selectTool(TOOL_KEYS[key]); return; }
  if (key === ' ') { ev.preventDefault(); togglePause(); }
  if (key === 'q') fireQuake();
  if (key === 'r') resetWorld();
});

// --- the loop ----------------------------------------------------------------

let last = performance.now();
let fpsAccum = 0;
let fpsCount = 0;
let fpsTimer = 0;

function frame(now) {
  // Clamp dt to [0, 1/30]: the lower bound matters — the rAF timestamp
  // can run slightly behind performance.now() (virtual time, clock
  // skew), and a negative dt would drive hudTimer backwards forever,
  // so the Parts counter never updates even though the world keeps
  // falling (Verlet squares dt, so gravity still pulls down).
  const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
  last = now;
  if (!game.paused) {
    game.time += dt;
    engine.step(dt);
    tools.update();
    world.bridgeResult();
    world.quakeResult();
    world.demoResult();
    hudTimer += dt;
    if (hudTimer >= 0.25) {
      const doneBefore = doneCount;
      doneCount = refreshDoneCount();
      refreshChallenges();
      if (doneCount > doneBefore) audio.fanfare();
      hudTimer = 0;
    }
  }
  renderer.updateEffects(dt);
  renderer.draw(game);
  fpsAccum += dt;
  fpsCount++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    game.fps = Math.round(fpsCount / fpsAccum);
    if (fpsEl) fpsEl.textContent = `FPS: ${game.fps}`;
    fpsAccum = 0;
    fpsCount = 0;
    fpsTimer = 0;
  }
  requestAnimationFrame(frame);
}

let doneCount = 0;
let hudTimer = 0;
function refreshDoneCount() {
  return Object.values(world.challenges).filter((c) => c.status === 'done').length;
}

// --- start -------------------------------------------------------------------

function start() {
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  buildToolbar();
  buildChallenges();
  const rng = makeRng(DEFAULT_SEED);
  world.buildStarter(rng);
  const shot = shotFromUrl(window.location.search);
  if (shot) {
    // A staged screenshot: settle the scene, draw it once, hold still.
    const steps = stageShot(game, shot.shot, shot.seed);
    for (let i = 0; i < steps; i++) engine.step(1 / 60);
    renderer.draw(game);
    refreshChallenges();
    document.title = `Tumbleworks — shot ${shot.shot}`;
    announce(`Staged shot: ${shot.shot}.`);
    window.__game = game;
    window.__shotDone = true;
    return;
  }
  window.__game = game;
  requestAnimationFrame(frame);
}

start();

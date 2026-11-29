// Tumbleyard main: the game loop, the toolbar hooks and the screenshot mode.
// Play: open game/index.html in a desktop browser, build with the toolbar,
// fling parts with the mouse, finish the three challenges. Screenshots:
// ?shot=cover|collapse|bridge|build stages one deterministic scene and
// renders a single frame (the same seed always gives the same frame).
import { FIELD, STEP, BEST_KEY } from './config.js';
import { createWorld, TOOLS, TOOL_GRAB } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { renderGame, getLayout } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = createWorld(seed);
const audio = createAudio();
let tool = TOOL_GRAB;

try {
  const saved = Number(window.localStorage.getItem(BEST_KEY) || '0');
  if (Number.isFinite(saved)) world.state.best = saved;
} catch { /* private mode: best score just does not persist */ }

function setTool(id) {
  tool = id;
  const found = TOOLS.find((t) => t.id === id);
  world.state.message = found ? `${found.name}: ${found.hint}` : '';
  world.state.messageTimer = 2;
}

function runPreset(id) {
  const w = world;
  if (id === 'tower') { const n = w.buildTower(); w.state.message = `Tower built: ${n} blocks — knock them all down!`; }
  else if (id === 'bridge') { w.buildBridge(); w.state.message = 'Bridge built — roll a ball across it!'; }
  else if (id === 'car') { w.buildCar(300, FIELD.groundY - 30); w.state.message = 'Car built — hold D to drive!'; }
  else if (id === 'catapult') { w.buildCatapult(620); w.state.message = 'Catapult built — drag the arm back and let go!'; }
  else if (id === 'dominoes') { w.buildDominoes(420, 9); w.state.message = 'Dominoes set — watch them fall!'; }
  else if (id === 'pyramid') { w.buildPyramid(500); w.state.message = 'Pyramid built — now knock it over!'; }
  w.state.messageTimer = 2.5;
}

function runControl(id) {
  const s = world.state;
  if (id === 'pause') s.paused = !s.paused;
  else if (id === 'gravity') {
    s.gravityIndex = (s.gravityIndex + 1) % 3;
    s.message = `Gravity: ${['Moon', 'Earth', 'Jupiter'][s.gravityIndex]}`;
    s.messageTimer = 1.5;
  } else if (id === 'drive') { s.drive = !s.drive; s.message = s.drive ? 'Driving! Hold D or tap Drive' : 'Drive off'; s.messageTimer = 1.5; }
  else if (id === 'sound') { s.soundOn = !s.soundOn; s.message = s.soundOn ? 'Sound on' : 'Sound off'; s.messageTimer = 1.5; }
  else if (id === 'reset') { world.reset(); s.message = 'Yard reset'; s.messageTimer = 1.5; }
  else if (id === 'clear') { world.clearDynamic(); s.message = 'Yard cleared — build something new'; s.messageTimer = 1.5; }
}

const input = createInput(canvas, {
  world,
  audio,
  toolbarRects: () => getLayout().tools,
  presetRects: () => getLayout().presets,
  controlRects: () => getLayout().controls,
  setTool,
  runPreset,
  runControl,
});

function setStatus() {
  const s = world.state;
  const c = s.challenge;
  statusEl.textContent = `Tumbleyard physics sandbox. Score ${s.score}. `
    + `Tower ${c.towerDown} of ${c.towerTotal} blocks down. `
    + `Target ${c.targetHits} of 3 hits. `
    + (s.paused ? 'Paused.' : 'Playing.');
}

function drainEvents() {
  const s = world.state;
  for (const event of s.events) {
    if (s.soundOn) audio.play(event);
  }
  s.events.length = 0;
}

if (shotName) {
  // Screenshot mode: stage the scene, render one frame, stop. The toolbar
  // shows the tool that built the scene, and the help strip stays on.
  const staged = stageShot(shotName, world);
  tool = staged.tool;
  world.state.showHelp = true;
  renderGame(ctx, world, null, tool);
  drainEvents();
  setStatus();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  let statusTimer = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    // Grab spring: pull the held part toward the pointer, with damping so
    // it feels heavy and flings on release.
    if (input.grabbed) {
      const b = input.grabbed;
      const k = 60, damp = 9;
      b.vx += ((input.grabX - b.x) * k - b.vx * damp) * STEP;
      b.vy += ((input.grabY - b.y) * k - b.vy * damp) * STEP;
      b.av *= 0.9;
      b.sleep = 0;
    }
    while (acc >= STEP) {
      world.step(STEP);
      acc -= STEP;
    }
    drainEvents();
    renderGame(ctx, world, input, tool);
    statusTimer += dt;
    if (statusTimer > 1) { statusTimer = 0; setStatus(); }
    try {
      if (world.state.score > 0) window.localStorage.setItem(BEST_KEY, String(world.state.best));
    } catch { /* ignore */ }
    requestAnimationFrame(frame);
  }
  setStatus();
  requestAnimationFrame(frame);
}

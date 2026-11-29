// Tumbleyard world: the scene, the parts the player builds with, the
// ready-made presets, the three challenges and the score. No drawing here;
// render.js draws what this state holds.
import { FIELD, GAP, GRAVITIES, MATERIALS, LIMITS } from './config.js';
import { createBody, createPin, createRope, stepPhysics } from './physics.js';

export const TOOL_GRAB = 'grab';
export const TOOL_BALL = 'ball';
export const TOOL_BOWLING = 'bowling';
export const TOOL_CRATE = 'crate';
export const TOOL_PLANK = 'plank';
export const TOOL_WHEEL = 'wheel';
export const TOOL_BALLOON = 'balloon';
export const TOOL_TNT = 'tnt';
export const TOOL_PIN = 'pin';
export const TOOL_ROPE = 'rope';
export const TOOL_ERASE = 'erase';

export const TOOLS = [
  { id: TOOL_GRAB, key: '1', name: 'Grab', hint: 'Drag parts, fling them' },
  { id: TOOL_BALL, key: '2', name: 'Ball', hint: 'Bouncy rubber ball' },
  { id: TOOL_BOWLING, key: '3', name: 'Bowling', hint: 'Heavy wrecking ball' },
  { id: TOOL_CRATE, key: '4', name: 'Crate', hint: 'Wooden box' },
  { id: TOOL_PLANK, key: '5', name: 'Plank', hint: 'Drag to size it' },
  { id: TOOL_WHEEL, key: '6', name: 'Wheel', hint: 'Rolls, and drives cars' },
  { id: TOOL_BALLOON, key: '7', name: 'Balloon', hint: 'Floats up, lifts things' },
  { id: TOOL_TNT, key: '8', name: 'TNT', hint: 'Boom on a hard hit' },
  { id: TOOL_PIN, key: '9', name: 'Pin', hint: 'Click two parts to bolt them' },
  { id: TOOL_ROPE, key: '0', name: 'Rope', hint: 'Click two parts to tie them' },
  { id: TOOL_ERASE, key: 'X', name: 'Erase', hint: 'Click a part to remove it' },
];

/** A seeded random stream, so staged scenes play the same every time. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(seed = 1) {
  const random = mulberry32(seed);
  const state = {
    bodies: [],
    joints: [],
    particles: [],
    time: 0,
    paused: false,
    gravityIndex: 1,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    shake: 0,
    drive: false,
    soundOn: true,
    showHelp: true,
    challenge: {
      towerTotal: 0,
      towerDown: 0,
      towerDone: false,
      targetHits: 0,
      targetDone: false,
      bridgeHeld: 0,
      bridgeDone: false,
      stars: 0,
    },
    events: [], // {kind, x, y, power} consumed by main.js for sound
    flashes: [], // {x, y, r, ttl} impact rings, drawn by render.js
    message: '',
    messageTimer: 0,
  };

  function addBody(body) {
    if (state.bodies.length >= LIMITS.maxBodies) {
      state.message = 'Yard is full — erase something first';
      state.messageTimer = 2;
      return null;
    }
    state.bodies.push(body);
    return body;
  }

  function ground(x, y, w, h) {
    return addBody(createBody({
      shape: 'box', kind: 'ground', x, y, w, h,
      static: true, rest: 0.25, fric: 0.8,
    }));
  }

  function buildTerrain() {
    // Left ground, right ground, and the pit floor under the gap.
    state.groundLeft = ground(390, FIELD.groundY + 50, 780, 100);
    state.groundRight = ground(1130, FIELD.groundY + 50, 300, 100);
    ground(880, GAP.floorY + 30, 220, 60);
    // A ledge on the left and a shelf on the right for stacking.
    ground(150, 470, 220, 24);
    ground(1130, 430, 240, 24);
    // The target ring hangs over the left ledge: a sensor, drawn by render.js.
    state.target = { x: 150, y: 280, r: 46 };
    state.star = { x: 640, y: 180, r: 26, taken: false };
  }

  function spawn(kind, x, y, opts = {}) {
    const m = MATERIALS[kind] || MATERIALS.crate;
    const common = { rest: m.rest, fric: m.fric, bornAt: state.time };
    let body = null;
    if (kind === 'ball') {
      body = createBody({ shape: 'circle', kind, x, y, r: 22, mass: Math.PI * 22 * 22 * 0.001 * m.density, ...common });
    } else if (kind === 'bowling') {
      body = createBody({ shape: 'circle', kind, x, y, r: 30, mass: Math.PI * 30 * 30 * 0.001 * m.density, ...common });
    } else if (kind === 'wheel') {
      body = createBody({ shape: 'circle', kind, x, y, r: 26, mass: Math.PI * 26 * 26 * 0.001 * m.density, ...common });
    } else if (kind === 'balloon') {
      body = createBody({ shape: 'circle', kind, x, y, r: 24, mass: 0.4, ...common });
    } else if (kind === 'tnt') {
      body = createBody({ shape: 'box', kind, x, y, w: 44, h: 44, mass: 2, ...common });
    } else if (kind === 'plank') {
      const w = opts.w || 120, h = opts.h || 16, angle = opts.angle || 0;
      body = createBody({ shape: 'box', kind, x, y, w, h, angle, mass: w * h * 0.001 * m.density, ...common });
    } else {
      body = createBody({ shape: 'box', kind: 'crate', x, y, w: 48, h: 48, mass: 48 * 48 * 0.001 * m.density, ...common });
    }
    return addBody(body);
  }

  function pinBodies(a, ax, ay, b, bx, by) {
    const joint = createPin(a, ax, ay, b, bx, by);
    state.joints.push(joint);
    return joint;
  }

  function ropeBodies(a, ax, ay, b, bx, by) {
    const pax = a.x + ax, pay = a.y + ay;
    const pbx = b.x + bx, pby = b.y + by;
    const len = Math.hypot(pbx - pax, pby - pay) + 4;
    const joint = createRope(a, ax, ay, b, bx, by, len);
    state.joints.push(joint);
    return joint;
  }

  function burst(x, y, count, colour, speed = 260) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= LIMITS.maxParticles) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        ttl: 0.5 + random() * 0.7, age: 0, size: 2 + random() * 4, colour,
      });
    }
  }

  function explode(body) {
    const x = body.x, y = body.y;
    body.dead = true;
    state.events.push({ kind: 'boom', x, y, power: 1 });
    state.flashes.push({ x, y, r: 130, ttl: 0.35, age: 0 });
    state.shake = Math.max(state.shake, 14);
    burst(x, y, 42, '#ff7a2f', 420);
    burst(x, y, 24, '#3a3f4a', 200);
    for (const other of state.bodies) {
      if (other.static || other.dead || other === body) continue;
      const dx = other.x - x, dy = other.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 320) continue;
      const force = (1 - d / 320) * 900;
      other.vx += (dx / d) * force;
      other.vy += (dy / d) * force - 160;
      other.av += (random() - 0.5) * 9;
      other.sleep = 0;
    }
    addScore(25, x, y, 'BOOM +25');
  }

  function addScore(points, x, y, text) {
    state.score += points;
    state.combo += 1;
    state.comboTimer = 2.5;
    if (text) {
      // Stagger simultaneous popups so they never print on top of each other.
      const n = state.flashes.filter((f) => f.text).length;
      state.flashes.push({ x: x + ((n % 3) - 1) * 90, y: y - Math.floor(n / 3) * 30, r: 0, ttl: 1.1, age: 0, text });
    }
  }

  function onImpact(a, b, speed) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    state.events.push({ kind: 'thud', x, y, power: Math.min(1, speed / 700) });
    if (speed > 240) {
      state.flashes.push({ x, y, r: 26 + speed * 0.03, ttl: 0.3, age: 0 });
      burst(x, y, Math.min(10, Math.floor(speed / 90)), '#d8c49a', 180);
      if (speed > 420) {
        state.shake = Math.max(state.shake, Math.min(9, speed / 90));
        addScore(2, x, y, '');
      }
    }
    for (const body of [a, b]) {
      if (body.kind === 'tnt' && speed > 260 && !body.dead) explode(body);
    }
  }

  function checkChallenges() {
    const c = state.challenge;
    // Tower: blocks that started on the right shelf and fell off it.
    let down = 0;
    for (const body of state.bodies) {
      if (body.towerBlock && (body.y > 560 || body.x < 1000 || body.x > 1280)) down += 1;
    }
    if (down !== c.towerDown) {
      if (down > c.towerDown) addScore(15 * (down - c.towerDown), 1130, 360, 'TOPPLED +15');
      c.towerDown = down;
      if (!c.towerDone && c.towerTotal > 0 && down >= c.towerTotal) {
        c.towerDone = true;
        addScore(100, 1130, 310, 'TOWER DOWN! +100');
        state.events.push({ kind: 'chime', x: 1130, y: 310, power: 1 });
        burst(1130, 310, 40, '#ffd94d', 320);
      }
    }
    // Target ring: a ball passing through it.
    for (const body of state.bodies) {
      if (body.kind !== 'ball' && body.kind !== 'bowling') continue;
      if (body.dead || body.scoredTarget) continue;
      const d = Math.hypot(body.x - state.target.x, body.y - state.target.y);
      if (d < state.target.r) {
        body.scoredTarget = true;
        c.targetHits += 1;
        addScore(50, state.target.x, state.target.y, 'TARGET! +50');
        state.events.push({ kind: 'chime', x: state.target.x, y: state.target.y, power: 1 });
        burst(state.target.x, state.target.y, 30, '#37d67a', 300);
        if (!c.targetDone && c.targetHits >= 3) {
          c.targetDone = true;
          addScore(100, state.target.x, state.target.y - 60, 'SHARPSHOOTER +100');
        }
      }
    }
    // Star: any ball or crate touching it.
    if (!state.star.taken) {
      for (const body of state.bodies) {
        if (body.static || body.dead) continue;
        const d = Math.hypot(body.x - state.star.x, body.y - state.star.y);
        if (d < state.star.r + 24) {
          state.star.taken = true;
          c.stars += 1;
          addScore(75, state.star.x, state.star.y, 'STAR! +75');
          state.events.push({ kind: 'chime', x: state.star.x, y: state.star.y, power: 1 });
          burst(state.star.x, state.star.y, 36, '#ffd94d', 340);
          break;
        }
      }
    }
    // Bridge: a ball resting on bridge planks over the gap for 3 seconds.
    let onBridge = false;
    for (const body of state.bodies) {
      if ((body.kind === 'ball' || body.kind === 'bowling') && !body.dead
        && body.x > GAP.x0 && body.x < GAP.x1 && body.y > 520 && body.y < 640
        && Math.hypot(body.vx, body.vy) < 60) onBridge = true;
    }
    if (onBridge) {
      c.bridgeHeld += 1 / 60;
      if (!c.bridgeDone && c.bridgeHeld >= 3) {
        c.bridgeDone = true;
        addScore(100, 880, 560, 'BRIDGE HOLDS! +100');
        state.events.push({ kind: 'chime', x: 880, y: 560, power: 1 });
        burst(880, 560, 40, '#37d67a', 300);
      }
    } else c.bridgeHeld = Math.max(0, c.bridgeHeld - 1 / 30);
  }

  function step(dt) {
    if (state.paused) return;
    state.time += dt;
    const g = GRAVITIES[state.gravityIndex].g;
    // Driving: torque on every wheel while D is held. The wheel speed is
    // capped, or the car wheelies over backwards as it gathers speed.
    if (state.drive) {
      for (const body of state.bodies) {
        if (body.kind === 'wheel' && !body.static) {
          body.av = Math.min(body.av + 40 * dt, 6);
          body.sleep = 0;
        }
      }
    }
    state.bodies = stepPhysics(state.bodies, state.joints, dt, g, state.time, onImpact);
    state.joints = state.joints.filter((j) => !j.a.dead && !j.b.dead);
    checkChallenges();
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.ttl);
    for (const f of state.flashes) f.age += dt;
    state.flashes = state.flashes.filter((f) => f.age < f.ttl);
    state.best = Math.max(state.best, state.score);
  }

  function clearDynamic() {
    state.bodies = state.bodies.filter((b) => b.static);
    state.joints = [];
    state.particles = [];
    state.score = 0;
    state.combo = 0;
    state.challenge = {
      towerTotal: 0, towerDown: 0, towerDone: false,
      targetHits: 0, targetDone: false,
      bridgeHeld: 0, bridgeDone: false, stars: 0,
    };
    state.star.taken = false;
  }

  function reset() {
    clearDynamic();
    buildOpeningScene();
  }

  // ---- Ready-made builds (the toolbar's preset row) ----

  function buildTower() {
    // A pyramid of crates: every upper crate rests on two below, and the
    // top crate on two, so the tower stands on its own. (A long cap plank
    // balanced on one narrow crate tips within seconds in this solver.)
    const baseX = 1130, baseY = 418;
    let count = 0;
    for (let row = 0; row < 4; row += 1) {
      const n = 4 - row;
      for (let i = 0; i < n; i += 1) {
        const b = spawn('crate', baseX + (i - (n - 1) / 2) * 50, baseY - row * 49 - 24);
        if (b) { b.towerBlock = true; count += 1; }
      }
    }
    state.challenge.towerTotal = count;
    state.challenge.towerDown = 0;
    state.challenge.towerDone = false;
    return count;
  }

  function buildBridge() {
    // One rigid beam across the gap, pinned twice at each end to the
    // ground's top corners, at exactly the beam's own height so the pins
    // never fight the ground. Its top sits flush with the ground, so a ball
    // rolls straight across with no step to climb. (A chain of planks folds
    // like a rope: each pin holds a point, not an angle, and the middle
    // sags into the pit.)
    const beam = spawn('plank', 880, FIELD.groundY + 8, { w: 200, angle: 0 });
    if (!beam) return 0;
    if (state.groundLeft) {
      pinBodies(state.groundLeft, 390, -49, beam, -94, -7);
      pinBodies(state.groundLeft, 390, -35, beam, -94, 7);
    }
    if (state.groundRight) {
      pinBodies(beam, 94, -7, state.groundRight, -150, -49);
      pinBodies(beam, 94, 7, state.groundRight, -150, -35);
    }
    return 1;
  }

  function buildCar(x = 300, y = FIELD.groundY - 30) {
    // Spawn geometry matters: every pin anchor must already coincide, or
    // the pin yanks the parts together on the first step and the car flips.
    // The chassis rests on the wheels' tops (wheel top y - 32), the cab
    // rests on the chassis top, and the pins join exactly those points.
    // (Sitting the chassis at wheel-centre height buried the wheels' top
    // halves inside the chassis box, and that contact ate the drive.)
    const chassis = spawn('plank', x, y - 40, { w: 150, angle: 0 });
    const cab = spawn('crate', x - 10, y - 72);
    const w1 = spawn('wheel', x - 52, y - 6);
    const w2 = spawn('wheel', x + 52, y - 6);
    // The wheels are tethered to the chassis by ropes from the chassis
    // bottom to the wheel centres (the axle), not pins: a pin to a point
    // on the wheel's rim would orbit as the wheel spins and fight the
    // drive, while a rope to the centre lets the wheel turn freely and
    // still catches it if the car jumps or flips.
    if (chassis && w1) ropeBodies(chassis, -52, 8, w1, 0, 0);
    if (chassis && w2) ropeBodies(chassis, 52, 8, w2, 0, 0);
    if (chassis && cab) pinBodies(chassis, -10, -8, cab, 0, 24);
    return { chassis, w1, w2 };
  }

  function buildCatapult(x = 620) {
    // A catapult that sits still until the player touches it. The arm is
    // pivoted at its own centre on a single crate, with an equal crate on
    // each end, so the torques balance. The arm rests HORIZONTAL and the
    // payload is crates, not balls: a ball on any tilted plank rolls
    // downhill, and a balanced seesaw is an unstable equilibrium — one
    // ball rolling a pixel unbalances it and the whole thing runs away.
    // Crates sit flat and stay put, so the arm holds its angle. The
    // player launches by grabbing the arm or dropping weight on one end.
    // (A two-crate tower under the arm amplified the engine's contact
    // jitter and fell apart; one crate on the ground is steady.)
    const base = spawn('crate', x, FIELD.groundY - 24);
    const arm = spawn('plank', x, FIELD.groundY - 56, { w: 220, angle: 0 });
    const ball = spawn('crate', x + 75, FIELD.groundY - 88);
    const weight = spawn('crate', x - 75, FIELD.groundY - 88);
    // The pin joins the crate's top to the arm's BOTTOM face (local (0, 8)),
    // not its centre: pinning the centre at the crate-top height sank the
    // arm 8 px into the crate, so the pin and the contact fought and the
    // whole tower jittered apart.
    if (base && arm) pinBodies(base, 0, -24, arm, 0, 8);
    return { base, arm, ball, weight };
  }

  function buildDominoes(x0 = 420, count = 9, withBall = true) {
    for (let i = 0; i < count; i += 1) {
      spawn('plank', x0 + i * 46, FIELD.groundY - 40, { w: 14, h: 80, angle: 0 });
    }
    if (!withBall) return count;
    const ball = spawn('ball', x0 - 90, FIELD.groundY - 22);
    if (ball) ball.vx = 320;
    return count;
  }

  function buildPyramid(x = 500) {
    for (let row = 0; row < 4; row += 1) {
      const n = 4 - row;
      for (let i = 0; i < n; i += 1) {
        spawn('crate', x + (i - (n - 1) / 2) * 50, FIELD.groundY - row * 49 - 24);
      }
    }
    spawn('balloon', x, FIELD.groundY - 300);
    return 10;
  }

  function buildOpeningScene() {
    buildTower();
    buildCar(300, FIELD.groundY - 30);
    buildCatapult(620);
    spawn('ball', 200, 200);
    spawn('ball', 260, 120);
    spawn('balloon', 90, 300);
    spawn('crate', 1060, 300);
  }

  buildTerrain();
  buildOpeningScene();

  return {
    state, spawn, pinBodies, ropeBodies, step, reset, clearDynamic,
    buildTower, buildBridge, buildCar, buildCatapult, buildDominoes, buildPyramid,
    burst, explode, addScore, random,
  };
}

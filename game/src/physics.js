// Tumbleyard physics: a small rigid-body engine with no library in it.
// Bodies are circles or oriented boxes. Collisions are circle-circle,
// circle-box (closest point) and box-box (separating-axis test), solved with
// impulses plus angular response, iterated so stacks and bridges hold.
// Joints are pin (two anchor points welded) and rope (a max-distance tether).
// Nothing here knows about screens, sound or the mouse.
import { LIMITS } from './config.js';

let nextId = 1;

/** Make one body. `shape` is 'circle' (r) or 'box' (w, h). Static bodies never move. */
export function createBody(opts) {
  const mass = opts.static ? 0 : (opts.mass ?? 1);
  const body = {
    id: nextId++,
    shape: opts.shape,
    kind: opts.kind || 'crate',
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle || 0, av: 0,
    r: opts.r || 0,
    w: opts.w || 0, h: opts.h || 0,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia: 0, invInertia: 0,
    rest: opts.rest ?? 0.3,
    fric: opts.fric ?? 0.5,
    static: !!opts.static,
    sleep: 0,
    label: opts.label || '',
    hue: opts.hue ?? null,
    dead: false,
    bornAt: opts.bornAt || 0,
  };
  if (!body.static) {
    body.inertia = body.shape === 'circle'
      ? 0.5 * mass * body.r * body.r
      : (mass * (body.w * body.w + body.h * body.h)) / 12;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

/** Pin two bodies together at the given local anchor points. */
export function createPin(a, ax, ay, b, bx, by) {
  return { type: 'pin', a, b, ax, ay, bx, by };
}

/** Tether two bodies so their anchors never drift further than maxLen apart. */
export function createRope(a, ax, ay, b, bx, by, maxLen) {
  return { type: 'rope', a, b, ax, ay, bx, by, maxLen };
}

function worldPoint(body, lx, ly) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function boxCorners(body) {
  const hw = body.w / 2, hh = body.h / 2;
  return [
    worldPoint(body, -hw, -hh), worldPoint(body, hw, -hh),
    worldPoint(body, hw, hh), worldPoint(body, -hw, hh),
  ];
}

function project(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function support(corners, dx, dy) {
  let best = corners[0], bd = -Infinity;
  for (const p of corners) {
    const d = p.x * dx + p.y * dy;
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

/** Apply an impulse at a point, with linear and angular response. */
function applyImpulse(body, ix, iy, px, py) {
  if (body.static) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
}

function velocityAt(body, px, py) {
  const rx = px - body.x, ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

function velocityAtSnap(body, snap, px, py) {
  const rx = px - body.x, ry = py - body.y;
  return { x: snap.vx - snap.av * ry, y: snap.vy + snap.av * rx };
}

/**
 * The impulse one contact would apply, computed from a velocity snapshot
 * taken before any contact of this pair was solved. Solving a pair's two
 * contacts from the same snapshot stops the first contact's spin feeding
 * friction into the second, which made stacks lean and walk sideways.
 * Returns [jx, jy, impactSpeed].
 */
function contactImpulse(a, b, px, py, nx, ny, sa, sb) {
  const va = velocityAtSnap(a, sa, px, py);
  const vb = velocityAtSnap(b, sb, px, py);
  const rvx = vb.x - va.x, rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return [0, 0, 0];
  const impact = -vn;
  const rest = impact > 60 ? Math.min(a.rest, b.rest) : 0;
  const raX = px - a.x, raY = py - a.y;
  const rbX = px - b.x, rbY = py - b.y;
  const raCn = raX * ny - raY * nx;
  const rbCn = rbX * ny - rbY * nx;
  const kn = a.invMass + b.invMass
    + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
  let jx = 0, jy = 0;
  if (kn > 0) {
    const j = (-(1 + rest) * vn) / kn;
    jx = j * nx; jy = j * ny;
    const tx = -ny, ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.fric * b.fric);
    const raCt = raX * ty - raY * tx;
    const rbCt = rbX * ty - rbY * tx;
    const kt = a.invMass + b.invMass
      + a.invInertia * raCt * raCt + b.invInertia * rbCt * rbCt;
    if (kt > 0) {
      const jt = Math.max(-mu * j, Math.min(mu * j, -vt / kt));
      jx += jt * tx; jy += jt * ty;
    }
  }
  return [jx, jy, impact];
}

/**
 * One contact: resolve it with an impulse (restitution + friction) and push
 * the bodies apart. Returns the impact speed for sound and scoring.
 */
function solveContact(a, b, px, py, nx, ny, pen) {
  const va = velocityAt(a, px, py);
  const vb = velocityAt(b, px, py);
  const rvx = vb.x - va.x, rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  let impact = 0;
  if (vn < 0) {
    impact = -vn;
    // Restitution only for a real hit; resting contacts must not bounce.
    const rest = impact > 60 ? Math.min(a.rest, b.rest) : 0;
    const raX = px - a.x, raY = py - a.y;
    const rbX = px - b.x, rbY = py - b.y;
    const raCn = raX * ny - raY * nx;
    const rbCn = rbX * ny - rbY * nx;
    const kn = a.invMass + b.invMass
      + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
    if (kn > 0) {
      const j = (-(1 + rest) * vn) / kn;
      applyImpulse(a, -j * nx, -j * ny, px, py);
      applyImpulse(b, j * nx, j * ny, px, py);
      // Friction along the tangent.
      const tx = -ny, ty = nx;
      const vt = rvx * tx + rvy * ty;
      const mu = Math.sqrt(a.fric * b.fric);
      const raCt = raX * ty - raY * tx;
      const rbCt = rbX * ty - rbY * tx;
      const kt = a.invMass + b.invMass
        + a.invInertia * raCt * raCt + b.invInertia * rbCt * rbCt;
      if (kt > 0) {
        const jt = Math.max(-mu * j, Math.min(mu * j, -vt / kt));
        applyImpulse(a, -jt * tx, -jt * ty, px, py);
        applyImpulse(b, jt * tx, jt * ty, px, py);
      }
    }
  }
  // Positional correction, split by inverse mass.
  const totalInv = a.invMass + b.invMass;
  if (totalInv > 0 && pen > 0.5) {
    const corr = (pen - 0.5) * 0.6 / totalInv;
    a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
    b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
  }
  return impact;
}

/** Is point p inside box (expanded by `slop`)? */
function pointInBox(p, box, slop) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = p.x - box.x, dy = p.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= box.w / 2 + slop && Math.abs(ly) <= box.h / 2 + slop;
}

function collideCircleCircle(a, b, onImpact) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const impact = solveContact(a, b, a.x + nx * a.r, a.y + ny * a.r, nx, ny, rr - d);
  if (impact > 60) onImpact(a, b, impact);
}

function collideCircleBox(circle, box, onImpact) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx, ny, pen;
  if (cx === lx && cy === ly) {
    // Centre inside the box: push out along the shallowest axis.
    const px = hw - Math.abs(lx), py = hh - Math.abs(ly);
    if (px < py) { nx = lx >= 0 ? 1 : -1; ny = 0; pen = px; }
    else { nx = 0; ny = ly >= 0 ? 1 : -1; pen = py; }
    const cc = Math.cos(box.angle), ss = Math.sin(box.angle);
    const wx = nx * cc - ny * ss, wy = nx * ss + ny * cc;
    nx = wx; ny = wy;
  } else {
    const wx = box.x + (cx * Math.cos(box.angle) - cy * Math.sin(box.angle));
    const wy = box.y + (cx * Math.sin(box.angle) + cy * Math.cos(box.angle));
    let ddx = circle.x - wx, ddy = circle.y - wy;
    const d = Math.hypot(ddx, ddy);
    if (d >= circle.r || d === 0) return;
    nx = ddx / d; ny = ddy / d; pen = circle.r - d;
    const impact = solveContact(box, circle, wx, wy, nx, ny, pen);
    if (impact > 60) onImpact(box, circle, impact);
    return;
  }
  const px = circle.x - nx * (pen / 2), py = circle.y - ny * (pen / 2);
  const impact = solveContact(box, circle, px, py, nx, ny, pen);
  if (impact > 60) onImpact(box, circle, impact);
}

function collideBoxBox(a, b, onImpact) {
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let minPen = Infinity, minAxis = null;
  for (const ax of axes) {
    const pa = project(ca, ax.x, ax.y);
    const pb = project(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < minPen) { minPen = overlap; minAxis = ax; }
  }
  // Normal points from a to b.
  let nx = minAxis.x, ny = minAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contacts are the vertices that actually penetrate the other box (up to
  // two: both bottom corners of a crate resting on the ground). A support
  // point of a huge static box would sit hundreds of pixels from the contact
  // and its torque arm would swallow the impulse, so never use one.
  const contacts = [];
  for (const v of ca) if (pointInBox(v, b, 1)) contacts.push(v);
  for (const v of cb) if (pointInBox(v, a, 1)) contacts.push(v);
  if (contacts.length === 0) {
    const pa = support(ca, nx, ny);
    const pb = support(cb, -nx, -ny);
    contacts.push({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 });
  }
  let impact = 0;
  const shown = contacts.slice(0, 2);
  // Both contacts are solved from one velocity snapshot (see contactImpulse).
  const sa = { vx: a.vx, vy: a.vy, av: a.av };
  const sb = { vx: b.vx, vy: b.vy, av: b.av };
  for (const p of shown) {
    const [jx, jy, hit] = contactImpulse(a, b, p.x, p.y, nx, ny, sa, sb);
    impact = Math.max(impact, hit);
    applyImpulse(a, -jx, -jy, p.x, p.y);
    applyImpulse(b, jx, jy, p.x, p.y);
    // Positional correction, split across the contacts.
    const totalInv = a.invMass + b.invMass;
    const pen = minPen / shown.length;
    if (totalInv > 0 && pen > 0.5) {
      const corr = (pen - 0.5) * 0.6 / totalInv;
      a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
      b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
    }
  }
  if (impact > 60) onImpact(a, b, impact);
}

function collide(a, b, onImpact) {
  if (a.static && b.static) return;
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b, onImpact);
  else if (a.shape === 'circle') collideCircleBox(a, b, onImpact);
  else if (b.shape === 'circle') collideCircleBox(b, a, onImpact);
  else collideBoxBox(a, b, onImpact);
}

/** One position iteration of a pin or rope joint. */
function solveJoint(joint) {
  const { a, b } = joint;
  const pa = worldPoint(a, joint.ax, joint.ay);
  const pb = worldPoint(b, joint.bx, joint.by);
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (joint.type === 'rope') {
    if (dist <= joint.maxLen || dist === 0) return;
    const err = dist - joint.maxLen;
    const nx = dx / dist, ny = dy / dist;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    const corr = err * 0.7 / totalInv;
    a.x += nx * corr * a.invMass; a.y += ny * corr * a.invMass;
    b.x -= nx * corr * b.invMass; b.y -= ny * corr * b.invMass;
    return;
  }
  if (dist === 0) return;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const corr = 0.5 / totalInv;
  a.x += dx * corr * a.invMass; a.y += dy * corr * a.invMass;
  b.x -= dx * corr * b.invMass; b.y -= dy * corr * b.invMass;
}

/**
 * Velocity solve for a pin: cancel the relative velocity of its two anchor
 * points, one axis at a time. Position-only pins let gravity pile velocity
 * onto a held body while its position stays put, so the body explodes the
 * moment anything disturbs it; this keeps the held velocity bounded.
 */
function solvePinVelocity(joint) {
  const { a, b } = joint;
  const pa = worldPoint(a, joint.ax, joint.ay);
  const pb = worldPoint(b, joint.bx, joint.by);
  for (const [nx, ny] of [[1, 0], [0, 1]]) {
    const va = velocityAt(a, pa.x, pa.y);
    const vb = velocityAt(b, pb.x, pb.y);
    const rv = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    const raX = pa.x - a.x, raY = pa.y - a.y;
    const rbX = pb.x - b.x, rbY = pb.y - b.y;
    const raCn = raX * ny - raY * nx;
    const rbCn = rbX * ny - rbY * nx;
    const kn = a.invMass + b.invMass
      + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
    if (kn <= 0) continue;
    const j = (-rv / kn) * 0.9;
    applyImpulse(a, -j * nx, -j * ny, pa.x, pa.y);
    applyImpulse(b, j * nx, j * ny, pb.x, pb.y);
  }
}

/**
 * Advance the simulation one fixed step. `onImpact(a, b, speed)` fires for
 * hard hits (sound, score, TNT). Bodies below the floor are removed.
 */
export function stepPhysics(bodies, joints, dt, gravity, time, onImpact) {
  for (const body of bodies) {
    if (body.static || body.dead) continue;
    // Balloons float: lift beats gravity, with a gentle wobble from the clock.
    if (body.kind === 'balloon') {
      body.vy -= gravity * 1.55 * dt;
      body.vx += Math.sin(time * 1.3 + body.id) * 22 * dt;
      body.vy = Math.max(body.vy, -140);
    } else {
      body.vy += gravity * dt;
    }
    body.vx *= 0.9995;
    body.vy *= 0.9995;
    body.av *= 0.995;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > LIMITS.maxSpeed) {
      body.vx *= LIMITS.maxSpeed / speed;
      body.vy *= LIMITS.maxSpeed / speed;
    }
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.av * dt;
    // Rest damping: a box barely moving is settling, not sliding. Without
    // it, resting stacks creep sideways from asymmetric contact impulses.
    // Circles are exempt: damping a wheel or ball strangles its roll.
    if (body.shape === 'box' && speed < 25 && Math.abs(body.av) < 0.5) {
      body.vx *= 0.85; body.vy *= 0.85; body.av *= 0.85;
    }
    if (speed < 9 && Math.abs(body.av) < 0.12) {
      body.sleep += 1;
      if (body.sleep > 90) { body.vx = 0; body.vy = 0; body.av = 0; }
    } else body.sleep = 0;
    if (body.y > 900) body.dead = true;
  }
  for (let iter = 0; iter < 10; iter += 1) {
    for (const joint of joints) solveJoint(joint);
  }
  for (let iter = 0; iter < 3; iter += 1) {
    for (const joint of joints) if (joint.type === 'pin') solvePinVelocity(joint);
  }
  const alive = bodies.filter((b) => !b.dead);
  for (let i = 0; i < alive.length; i += 1) {
    for (let j = i + 1; j < alive.length; j += 1) {
      collide(alive[i], alive[j], onImpact);
    }
  }
  // A second and third contact pass settle stacks that the first pass disturbed.
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < alive.length; i += 1) {
      for (let j = i + 1; j < alive.length; j += 1) {
        collide(alive[i], alive[j], () => {});
      }
    }
  }
  return bodies.filter((b) => !b.dead);
}

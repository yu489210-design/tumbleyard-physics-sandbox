// Tumbleyard render: everything the player sees, drawn on one canvas.
// The sky, hills and ground are painted procedurally (no image files), each
// part kind has its own material look, and the toolbar, preset row, challenge
// cards and score are drawn here too, so the screenshots show the whole game.
// The layout this file computes is the hit-testing input.js uses.
import { FIELD, GAP, GRAVITIES, PALETTE, FONT } from './config.js';
import { TOOLS } from './world.js';

export const PRESETS = [
  { id: 'tower', name: 'Tower' },
  { id: 'bridge', name: 'Bridge' },
  { id: 'car', name: 'Car' },
  { id: 'catapult', name: 'Catapult' },
  { id: 'dominoes', name: 'Dominoes' },
  { id: 'pyramid', name: 'Pyramid' },
];

export const CONTROLS = [
  { id: 'pause', name: 'Pause' },
  { id: 'gravity', name: 'Gravity' },
  { id: 'drive', name: 'Drive' },
  { id: 'sound', name: 'Sound' },
  { id: 'reset', name: 'Reset' },
  { id: 'clear', name: 'Clear' },
];

/** The toolbar, preset row and control row, in field coordinates. */
export function getLayout() {
  const tools = [];
  const toolW = 86, toolH = 52, gap = 6;
  let x = 178;
  for (const tool of TOOLS) {
    tools.push({ tool: tool.id, name: tool.name, key: tool.key, x, y: 6, w: toolW, h: toolH });
    x += toolW + gap;
  }
  const presets = [];
  let px = 16;
  for (const preset of PRESETS) {
    presets.push({ preset: preset.id, name: preset.name, x: px, y: 66, w: 104, h: 34 });
    px += 104 + 8;
  }
  const controls = [];
  let cx = FIELD.width - 16;
  for (const control of [...CONTROLS].reverse()) {
    cx -= 92;
    controls.unshift({ control: control.id, name: control.name, x: cx, y: 66, w: 84, h: 34 });
    cx -= 8;
  }
  return { tools, presets, controls };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, x, y, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawToolIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 2.5;
  if (id === 'grab') {
    ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, -2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(12, 8); ctx.moveTo(0, 5); ctx.lineTo(0, -9); ctx.stroke();
  } else if (id === 'ball') {
    ctx.fillStyle = PALETTE.rubber;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-3, -3, 3, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'bowling') {
    ctx.fillStyle = PALETTE.bowling;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-3, -3, 1.6, 0, Math.PI * 2); ctx.arc(3, -4, 1.6, 0, Math.PI * 2); ctx.arc(0, 0, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'crate') {
    ctx.fillStyle = PALETTE.wood; ctx.strokeStyle = PALETTE.woodDark;
    ctx.fillRect(-9, -9, 18, 18); ctx.strokeRect(-9, -9, 18, 18);
    ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke();
  } else if (id === 'plank') {
    ctx.fillStyle = PALETTE.woodLight; ctx.strokeStyle = PALETTE.woodDark;
    ctx.save(); ctx.rotate(-0.5); ctx.fillRect(-13, -4, 26, 8); ctx.strokeRect(-13, -4, 26, 8); ctx.restore();
  } else if (id === 'wheel') {
    ctx.fillStyle = '#2b2f38';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
    }
    ctx.stroke();
    ctx.fillStyle = PALETTE.metal; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'balloon') {
    ctx.fillStyle = PALETTE.balloon;
    ctx.beginPath(); ctx.ellipse(0, -3, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, 7); ctx.quadraticCurveTo(4, 12, 0, 15); ctx.stroke();
  } else if (id === 'tnt') {
    ctx.fillStyle = PALETTE.tnt; ctx.fillRect(-9, -8, 18, 16);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
  } else if (id === 'pin') {
    ctx.fillStyle = PALETTE.pin;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'rope') {
    ctx.strokeStyle = PALETTE.rope; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-11, 6);
    ctx.quadraticCurveTo(-5, -8, 0, 4); ctx.quadraticCurveTo(5, 12, 11, -4); ctx.stroke();
  } else if (id === 'erase') {
    ctx.strokeStyle = '#ff6b5e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, 8); ctx.moveTo(8, -8); ctx.lineTo(-8, 8); ctx.stroke();
  }
  ctx.restore();
}

function drawBody(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    const r = body.r;
    if (body.kind === 'ball') {
      const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#ff8a6b'); grad.addColorStop(1, PALETTE.rubberDark);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.3, 2.2); ctx.stroke();
    } else if (body.kind === 'bowling') {
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#4a5160'); grad.addColorStop(1, '#14161c');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, 2.4, 0, Math.PI * 2); ctx.arc(r * 0.2, -r * 0.35, 2.4, 0, Math.PI * 2); ctx.arc(0, -r * 0.05, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (body.kind === 'wheel') {
      ctx.fillStyle = '#23262e';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8edf3'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); ctx.stroke();
      }
      ctx.fillStyle = PALETTE.pin;
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (body.kind === 'balloon') {
      const sway = Math.sin(time * 1.3 + body.id) * 0.06;
      ctx.rotate(sway);
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.15);
      grad.addColorStop(0, '#ff8fb0'); grad.addColorStop(1, '#d6336c');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.4, r * 0.2, r * 0.32, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8e0c8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(6, r + 14, 0, r + 26); ctx.stroke();
    }
  } else {
    const w = body.w, h = body.h;
    if (body.kind === 'crate') {
      ctx.fillStyle = PALETTE.wood;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = PALETTE.woodDark; ctx.lineWidth = 3;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2); ctx.stroke();
      ctx.fillStyle = PALETTE.woodLight;
      ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 5);
    } else if (body.kind === 'plank') {
      const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      grad.addColorStop(0, PALETTE.woodLight); grad.addColorStop(1, PALETTE.woodDark);
      ctx.fillStyle = grad;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = PALETTE.woodDark; ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(120, 70, 20, 0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 0); ctx.lineTo(w / 2 - 6, 0); ctx.stroke();
      ctx.fillStyle = '#5d3c14';
      ctx.beginPath(); ctx.arc(-w / 2 + 8, 0, 2, 0, Math.PI * 2); ctx.arc(w / 2 - 8, 0, 2, 0, Math.PI * 2); ctx.fill();
    } else if (body.kind === 'tnt') {
      ctx.fillStyle = PALETTE.tnt;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#7d150c'; ctx.lineWidth = 3;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 1);
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.quadraticCurveTo(8, -h / 2 - 10, 14, -h / 2 - 8); ctx.stroke();
    } else {
      ctx.fillStyle = PALETTE.metal;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
  }
  ctx.restore();
}

function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(780, 140, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
  ctx.beginPath(); ctx.arc(780, 140, 62, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const clouds = [[180, 170, 90], [520, 140, 70], [820, 210, 110], [950, 260, 55]];
  for (const [bx, by, bw] of clouds) {
    const x = ((bx + time * 12) % 1500) - 110;
    ctx.beginPath();
    ctx.ellipse(x, by, bw, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(x + bw * 0.5, by + 8, bw * 0.6, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x - bw * 0.5, by + 8, bw * 0.55, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath(); ctx.moveTo(0, FIELD.groundY);
  ctx.quadraticCurveTo(300, 470, 640, FIELD.groundY);
  ctx.quadraticCurveTo(980, 500, 1280, FIELD.groundY);
  ctx.lineTo(1280, FIELD.height); ctx.lineTo(0, FIELD.height); ctx.closePath(); ctx.fill();
  // Ground: dirt with a grass top, split by the pit gap.
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, FIELD.groundY, GAP.x0, FIELD.height - FIELD.groundY);
  ctx.fillRect(GAP.x1, FIELD.groundY, FIELD.width - GAP.x1, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.dirtDark;
  ctx.fillRect(GAP.x0, FIELD.groundY, 14, FIELD.height - FIELD.groundY);
  ctx.fillRect(GAP.x1 - 14, FIELD.groundY, 14, FIELD.height - FIELD.groundY);
  ctx.fillRect(GAP.x0, GAP.floorY, GAP.x1 - GAP.x0, FIELD.height - GAP.floorY);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, FIELD.groundY, GAP.x0, 14);
  ctx.fillRect(GAP.x1, FIELD.groundY, FIELD.width - GAP.x1, 14);
  ctx.fillStyle = PALETTE.hillNear;
  for (let x = 20; x < GAP.x0; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, FIELD.groundY); ctx.lineTo(x + 8, FIELD.groundY - 9); ctx.lineTo(x + 16, FIELD.groundY); ctx.fill();
  }
  for (let x = GAP.x1 + 20; x < FIELD.width; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, FIELD.groundY); ctx.lineTo(x + 8, FIELD.groundY - 9); ctx.lineTo(x + 16, FIELD.groundY); ctx.fill();
  }
  // Platforms.
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(40, 470, 220, 14);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(40, 484, 220, 6);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(1010, 430, 240, 14);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(1010, 444, 240, 6);
}

function drawTargetAndStar(ctx, state, time) {
  const t = state.target;
  const pulse = 1 + Math.sin(time * 3) * 0.08;
  ctx.save();
  ctx.strokeStyle = PALETTE.target;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(t.x, t.y, t.r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = PALETTE.target;
  ctx.beginPath(); ctx.arc(t.x, t.y, t.r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0c3d22'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TARGET', t.x, t.y);
  if (!state.star.taken) {
    const s = state.star;
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(time * 2) * 6);
    ctx.rotate(Math.sin(time * 1.2) * 0.15);
    ctx.fillStyle = PALETTE.star;
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
    starPath(ctx, 0, 0, s.r);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawJoints(ctx, state) {
  for (const joint of state.joints) {
    const a = joint.a, b = joint.b;
    const pa = { x: a.x + joint.ax * Math.cos(a.angle) - joint.ay * Math.sin(a.angle), y: a.y + joint.ax * Math.sin(a.angle) + joint.ay * Math.cos(a.angle) };
    const pb = { x: b.x + joint.bx * Math.cos(b.angle) - joint.by * Math.sin(b.angle), y: b.y + joint.bx * Math.sin(b.angle) + joint.by * Math.cos(b.angle) };
    if (joint.type === 'rope') {
      ctx.strokeStyle = PALETTE.rope; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y);
      const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 + 8;
      ctx.quadraticCurveTo(mx, my, pb.x, pb.y); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(20,28,40,0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      ctx.fillStyle = PALETTE.pin; ctx.strokeStyle = '#7a5b00'; ctx.lineWidth = 2;
      for (const p of [pa, pb]) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
}

/** Draw the whole game. `input` is the live input state (may be null in shots). */
export function renderGame(ctx, world, input, tool) {
  const { state } = world;
  ctx.save();
  if (state.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, state.time);
  drawTargetAndStar(ctx, state, state.time);
  // Static ground bodies are already painted as terrain; draw the rest.
  for (const body of state.bodies) {
    if (body.static || body.dead) continue;
    drawBody(ctx, body, state.time);
  }
  drawJoints(ctx, state);
  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.ttl);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Impact rings and score popups.
  for (const f of state.flashes) {
    const k = f.age / f.ttl;
    if (f.text) {
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(20,28,40,0.8)'; ctx.lineWidth = 4;
      ctx.font = 'bold 22px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(f.text, f.x, f.y - k * 40);
      ctx.fillText(f.text, f.x, f.y - k * 40);
      ctx.globalAlpha = 1;
    } else if (f.r > 0) {
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + k), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Grab spring and plank preview.
  if (input) {
    if (input.grabbed) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(input.grabbed.x, input.grabbed.y); ctx.lineTo(input.grabX, input.grabY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(input.grabX, input.grabY, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (input.plankStart && input.plankNow) {
      const dx = input.plankNow.x - input.plankStart.x, dy = input.plankNow.y - input.plankStart.y;
      const len = Math.hypot(dx, dy);
      if (len > 10) {
        ctx.save();
        ctx.translate((input.plankStart.x + input.plankNow.x) / 2, (input.plankStart.y + input.plankNow.y) / 2);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(224, 170, 104, 0.85)';
        ctx.fillRect(-len / 2, -8, len, 16);
        ctx.restore();
      }
    }
    if (input.pinFirst || input.ropeFirst) {
      const first = input.pinFirst || input.ropeFirst;
      ctx.strokeStyle = PALETTE.pin; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(first.body.x, first.body.y, 34, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
  drawHud(ctx, world, tool);
}

function drawHud(ctx, world, tool) {
  const { state } = world;
  const layout = getLayout();
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 108);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 108.5); ctx.lineTo(FIELD.width, 108.5); ctx.stroke();
  // Title.
  ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 26px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLE', 16, 24);
  ctx.fillStyle = '#fff';
  ctx.fillText('YARD', 16, 48);
  ctx.fillStyle = PALETTE.muted; ctx.font = '12px ' + FONT;
  ctx.fillText('physics sandbox', 16, 66);
  // Tool buttons.
  for (const rect of layout.tools) {
    const active = tool === rect.tool;
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9); ctx.fill();
    if (active) { ctx.strokeStyle = '#7a5b00'; ctx.lineWidth = 2; roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9); ctx.stroke(); }
    drawToolIcon(ctx, rect.tool, rect.x + rect.w / 2, rect.y + 17);
    ctx.fillStyle = active ? '#231a00' : '#fff';
    ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rect.name, rect.x + rect.w / 2, rect.y + 40);
    ctx.fillStyle = active ? '#5d4a00' : PALETTE.muted;
    ctx.font = '10px ' + FONT;
    ctx.fillText(rect.key, rect.x + rect.w - 10, rect.y + 10);
  }
  // Preset row.
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const rect of layout.presets) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('+ ' + rect.name, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }
  ctx.fillStyle = PALETTE.muted; ctx.font = '12px ' + FONT; ctx.textAlign = 'left';
  // Control row (right).
  for (const rect of layout.controls) {
    const on = (rect.control === 'pause' && state.paused)
      || (rect.control === 'drive' && state.drive)
      || (rect.control === 'sound' && state.soundOn);
    ctx.fillStyle = on ? '#37d67a' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.fill();
    ctx.fillStyle = on ? '#062b16' : '#fff'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center';
    let label = rect.name;
    if (rect.control === 'pause') label = state.paused ? 'Play' : 'Pause';
    if (rect.control === 'gravity') label = GRAVITIES[state.gravityIndex].name;
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }
  // Score, top right is taken by controls; score sits under the title area.
  // Challenge cards, right side.
  const c = state.challenge;
  const cards = [
    { name: 'TOPPLE THE TOWER', done: c.towerDone, text: `${c.towerDown}/${c.towerTotal} blocks down` },
    { name: 'HIT THE TARGET ×3', done: c.targetDone, text: `${c.targetHits}/3 balls through the ring` },
    { name: 'BRIDGE THE GAP', done: c.bridgeDone, text: c.bridgeDone ? 'bridge held!' : `hold a ball ${Math.max(0, 3 - c.bridgeHeld).toFixed(1)}s` },
  ];
  let cy = 122;
  ctx.textAlign = 'left';
  for (const card of cards) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.78)';
    roundRect(ctx, FIELD.width - 268, cy, 252, 40, 9); ctx.fill();
    ctx.fillStyle = card.done ? '#37d67a' : '#ffd94d';
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText((card.done ? '✓ ' : '○ ') + card.name, FIELD.width - 256, cy + 15);
    ctx.fillStyle = '#dfe6ee'; ctx.font = '12px ' + FONT;
    ctx.fillText(card.text, FIELD.width - 256, cy + 31);
    cy += 48;
  }
  // Score block, left side under the toolbar.
  ctx.fillStyle = 'rgba(20, 28, 40, 0.78)';
  roundRect(ctx, 16, 122, 210, 64, 9); ctx.fill();
  ctx.fillStyle = PALETTE.muted; ctx.font = 'bold 11px ' + FONT;
  ctx.fillText('SCORE', 30, 138);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 28px ' + FONT;
  ctx.fillText(String(state.score), 30, 166);
  ctx.fillStyle = PALETTE.muted; ctx.font = '12px ' + FONT;
  ctx.fillText(`best ${state.best}`, 130, 140);
  if (state.combo > 1) {
    ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 14px ' + FONT;
    ctx.fillText(`combo ×${state.combo}`, 130, 166);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.55)';
    ctx.fillRect(0, 108, FIELD.width, FIELD.height - 108);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — Space to play', FIELD.width / 2, FIELD.height / 2);
  }
  // Message toast.
  if (state.messageTimer > 0 && state.message) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
    const w = ctx.measureText(state.message).width + 32;
    roundRect(ctx, FIELD.width / 2 - w / 2, FIELD.height - 64, w, 36, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, FIELD.height - 45);
  }
  // Help strip at the bottom.
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.72)';
    roundRect(ctx, 16, FIELD.height - 40, 640, 28, 8); ctx.fill();
    ctx.fillStyle = '#dfe6ee'; ctx.font = '13px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Drag parts to fling them · 1–0 tools · Space pause · G gravity · D drive wheels · R reset · H hide help', 28, FIELD.height - 25);
  }
}

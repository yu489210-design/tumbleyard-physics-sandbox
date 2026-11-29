// Tumbleyard input: mouse and keyboard tools over the canvas.
// The toolbar and preset row are drawn by render.js; this file owns the
// hit-testing for them, the drag-to-place tools, grabbing and flinging parts,
// pinning and roping two parts together, and every keyboard shortcut.
import { FIELD } from './config.js';
import { TOOLS, TOOL_GRAB, TOOL_PIN, TOOL_ROPE, TOOL_ERASE, TOOL_PLANK } from './world.js';

/**
 * `hooks` is what the game loop provides: { world, audio, toolbarRects(),
 * presetRects(), screen, setTool(), onToolChange() }. Returns the input state
 * the loop reads each frame (grab spring, plank preview, drive key).
 */
export function createInput(canvas, hooks) {
  const input = {
    tool: TOOL_GRAB,
    mouseX: 0, mouseY: 0, mouseDown: false,
    grabbed: null, grabX: 0, grabY: 0,
    plankStart: null, plankNow: null,
    pinFirst: null, ropeFirst: null,
    driveKey: false,
    pointerTrail: [],
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function bodyAt(x, y) {
    const { bodies } = hooks.world.state;
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      const b = bodies[i];
      if (b.static || b.dead) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
      } else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  function localPoint(body, x, y) {
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    const dx = x - body.x, dy = y - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function onDown(event) {
    const p = toField(event);
    input.mouseX = p.x; input.mouseY = p.y;
    input.mouseDown = true;
    hooks.audio.ensure();
    input.pointerTrail = [{ x: p.x, y: p.y, t: performance.now() }];
    // Toolbar buttons first.
    for (const rect of hooks.toolbarRects()) {
      if (inRect(p.x, p.y, rect)) {
        hooks.setTool(rect.tool);
        hooks.audio.play({ kind: 'click' });
        input.mouseDown = false;
        return;
      }
    }
    for (const rect of hooks.presetRects()) {
      if (inRect(p.x, p.y, rect)) {
        hooks.runPreset(rect.preset);
        hooks.audio.play({ kind: 'click' });
        input.mouseDown = false;
        return;
      }
    }
    for (const rect of hooks.controlRects()) {
      if (inRect(p.x, p.y, rect)) {
        hooks.runControl(rect.control);
        hooks.audio.play({ kind: 'click' });
        input.mouseDown = false;
        return;
      }
    }
    const world = hooks.world;
    const body = bodyAt(p.x, p.y);
    if (input.tool === TOOL_GRAB) {
      if (body) {
        input.grabbed = body;
        input.grabX = p.x; input.grabY = p.y;
        body.sleep = 0;
      }
    } else if (input.tool === TOOL_PLANK) {
      input.plankStart = { x: p.x, y: p.y };
      input.plankNow = { x: p.x, y: p.y };
    } else if (input.tool === TOOL_ERASE) {
      if (body) {
        body.dead = true;
        world.state.joints = world.state.joints.filter((j) => j.a !== body && j.b !== body);
        world.burst(body.x, body.y, 14, '#c7d3e0', 200);
        hooks.audio.play({ kind: 'pop' });
      }
    } else if (input.tool === TOOL_PIN || input.tool === TOOL_ROPE) {
      if (!body) return;
      const first = input.tool === TOOL_PIN ? input.pinFirst : input.ropeFirst;
      if (!first) {
        if (input.tool === TOOL_PIN) input.pinFirst = { body, at: localPoint(body, p.x, p.y) };
        else input.ropeFirst = { body, at: localPoint(body, p.x, p.y) };
        hooks.audio.play({ kind: 'click' });
      } else {
        const at = localPoint(body, p.x, p.y);
        if (input.tool === TOOL_PIN) {
          world.pinBodies(first.body, first.at.x, first.at.y, body, at.x, at.y);
          input.pinFirst = null;
        } else {
          world.ropeBodies(first.body, first.at.x, first.at.y, body, at.x, at.y);
          input.ropeFirst = null;
        }
        hooks.audio.play({ kind: 'pop' });
        world.state.message = input.tool === TOOL_PIN ? 'Pinned together' : 'Tied with rope';
        world.state.messageTimer = 1.5;
      }
    } else {
      // Spawn tools: ball, bowling, crate, wheel, balloon, tnt.
      const kind = input.tool;
      const spawned = world.spawn(kind, p.x, p.y);
      if (spawned) {
        if (kind === 'ball' || kind === 'bowling') spawned.vx = (Math.random() - 0.5) * 40;
        hooks.audio.play({ kind: 'pop' });
        world.burst(p.x, p.y, 8, '#ffffff', 120);
      }
    }
  }

  function onMove(event) {
    const p = toField(event);
    input.mouseX = p.x; input.mouseY = p.y;
    if (input.mouseDown) {
      input.pointerTrail.push({ x: p.x, y: p.y, t: performance.now() });
      if (input.pointerTrail.length > 8) input.pointerTrail.shift();
    }
    if (input.grabbed) { input.grabX = p.x; input.grabY = p.y; }
    if (input.plankStart) input.plankNow = { x: p.x, y: p.y };
  }

  function onUp(event) {
    const p = toField(event);
    input.mouseDown = false;
    if (input.grabbed) {
      // Fling: the pointer's recent velocity becomes the part's velocity.
      const trail = input.pointerTrail;
      if (trail.length >= 2) {
        const first = trail[0];
        const dt = Math.max(1, p.t - first.t) / 1000;
        const vx = (p.x - first.x) / dt;
        const vy = (p.y - first.y) / dt;
        const speed = Math.hypot(vx, vy);
        if (speed > 60) {
          const cap = Math.min(speed, 1400) / speed;
          input.grabbed.vx = vx * cap;
          input.grabbed.vy = vy * cap;
          input.grabbed.av += (Math.random() - 0.5) * 4;
          input.grabbed.sleep = 0;
        }
      }
      input.grabbed = null;
    }
    if (input.plankStart) {
      const dx = p.x - input.plankStart.x, dy = p.y - input.plankStart.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        const angle = Math.atan2(dy, dx);
        const cx = (input.plankStart.x + p.x) / 2;
        const cy = (input.plankStart.y + p.y) / 2;
        const plank = hooks.world.spawn('plank', cx, cy, { w: Math.min(320, len), angle });
        if (plank) hooks.audio.play({ kind: 'pop' });
      }
      input.plankStart = null;
      input.plankNow = null;
    }
  }

  function onKey(event) {
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
    if (tool) { hooks.setTool(tool.id); return; }
    const world = hooks.world;
    if (key === ' ') { event.preventDefault(); world.state.paused = !world.state.paused; }
    else if (key === 'g') {
      world.state.gravityIndex = (world.state.gravityIndex + 1) % 3;
      world.state.message = `Gravity: ${['Moon', 'Earth', 'Jupiter'][world.state.gravityIndex]}`;
      world.state.messageTimer = 1.5;
    } else if (key === 'r') { world.reset(); }
    else if (key === 'c') { world.clearDynamic(); }
    else if (key === 'd') { input.driveKey = true; world.state.drive = true; }
    else if (key === 'h') { world.state.showHelp = !world.state.showHelp; }
    else if (key === 'm') { world.state.soundOn = !world.state.soundOn; }
  }

  function onKeyUp(event) {
    if (event.key.toLowerCase() === 'd') {
      input.driveKey = false;
      hooks.world.state.drive = false;
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);

  return input;
}

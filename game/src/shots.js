// Tumbleyard screenshot scenes, behind ?shot=cover|collapse|bridge|build.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, so the frame is what a short game really looks like and the same
// seed always gives the same frame. No input, no sound, no randomness beyond
// the world's seeded stream.
import { FIELD, STEP } from './config.js';

/**
 * Set `world` to the named scene and return the tool the toolbar should show
 * as selected. Any unknown name is the cover scene.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'collapse') {
    world.clearDynamic();
    world.buildTower();
    world.buildDominoes(420, 7);
    // A wrecking ball, already flying at the tower.
    const ball = world.spawn('bowling', 880, 260);
    if (ball) { ball.vx = 560; ball.vy = -60; }
    const flyer = world.spawn('ball', 700, 180);
    if (flyer) { flyer.vx = 300; flyer.vy = -140; }
    // Step until the tower is mid-collapse: the hit lands, blocks tumble.
    for (let i = 0; i < 108; i += 1) world.step(STEP);
    return { tool: 'ball' };
  }
  if (name === 'bridge') {
    world.clearDynamic();
    world.buildTower();
    world.buildBridge();
    world.buildCar(240, FIELD.groundY - 30);
    // A ball rolling in from the left, about to cross the new bridge.
    const ball = world.spawn('ball', 640, FIELD.groundY - 22);
    if (ball) ball.vx = 300;
    const balloon = world.spawn('balloon', 200, 260);
    if (balloon) balloon.vy = -40;
    state.drive = true;
    for (let i = 0; i < 90; i += 1) world.step(STEP);
    state.drive = false;
    return { tool: 'plank' };
  }
  if (name === 'build') {
    world.clearDynamic();
    world.buildPyramid(420);
    world.buildDominoes(580, 5, false);
    world.buildCatapult(1120);
    world.buildCar(240, FIELD.groundY - 30);
    const crate = world.spawn('crate', 180, 320);
    const balloon = world.spawn('balloon', 180, 260);
    if (crate && balloon) world.ropeBodies(balloon, 0, 24, crate, 0, -24);
    const ball = world.spawn('ball', 700, 200);
    if (ball) { ball.vx = 260; ball.vy = -80; }
    state.drive = true;
    for (let i = 0; i < 100; i += 1) world.step(STEP);
    state.drive = false;
    return { tool: 'grab' };
  }
  // Cover: the opening yard a few seconds in — car rolling, balls bouncing,
  // catapult loaded, tower standing, balloon drifting. The drive is short
  // (1 s) so the car stops well clear of the catapult at x 620.
  world.reset();
  state.drive = true;
  for (let i = 0; i < 60; i += 1) world.step(STEP);
  state.drive = false;
  return { tool: 'grab' };
}

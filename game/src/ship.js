// The survey ship: position, velocity, fuel, hull and thrust. Thrust is an
// acceleration in world space, so the ship keeps its drift when the keys lift —
// flying it well means planning a burn, not holding a key down.
import { SECTOR, SHIP } from './config.js';

export function createShip() {
  const state = {
    x: 2400, y: 1080,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    boosting: false,
    stranded: false,
    invuln: 0,
  };

  function reset() {
    state.x = 2400;
    state.y = 1080;
    state.vx = 0;
    state.vy = 0;
    state.angle = -Math.PI / 2;
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.thrusting = false;
    state.boosting = false;
    state.stranded = false;
    state.invuln = 0;
  }

  /**
   * One fixed step. `ax`/`ay` is the thrust direction (-1..1 each); `boost` doubles
   * the burn and the drain. Returns true while the engines are actually firing.
   */
  function step(dt, ax, ay, boost) {
    const mag = Math.hypot(ax, ay);
    let firing = false;
    if (mag > 0.01 && state.fuel > 0) {
      const nx = ax / Math.max(1, mag);
      const ny = ay / Math.max(1, mag);
      const power = SHIP.accel * (boost ? SHIP.boostMult : 1);
      state.vx += nx * power * dt;
      state.vy += ny * power * dt;
      state.fuel = Math.max(0, state.fuel - (boost ? SHIP.boostDrain : SHIP.thrustDrain) * dt);
      state.angle = Math.atan2(ny, nx);
      firing = true;
    }
    state.thrusting = firing;
    state.boosting = firing && boost;
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    // Gentle drag so the ship settles instead of drifting forever.
    const damp = Math.exp(-SHIP.drag * dt);
    state.vx *= damp;
    state.vy *= damp;
    const speed = Math.hypot(state.vx, state.vy);
    if (speed > SHIP.maxSpeed) {
      state.vx = (state.vx / speed) * SHIP.maxSpeed;
      state.vy = (state.vy / speed) * SHIP.maxSpeed;
    }
    state.x += state.vx * dt;
    state.y += state.vy * dt;
    // The sector edge pushes back: space is big, but the mission area is not endless.
    if (state.x < 60) { state.x = 60; state.vx = Math.abs(state.vx) * 0.5; }
    if (state.x > SECTOR.width - 60) { state.x = SECTOR.width - 60; state.vx = -Math.abs(state.vx) * 0.5; }
    if (state.y < 60) { state.y = 60; state.vy = Math.abs(state.vy) * 0.5; }
    if (state.y > SECTOR.height - 60) { state.y = SECTOR.height - 60; state.vy = -Math.abs(state.vy) * 0.5; }
    state.stranded = state.fuel <= 0;
    return firing;
  }

  function speed() {
    return Math.hypot(state.vx, state.vy);
  }

  /** Shove the ship away from a point (asteroid hits): a bounce, not a stop. */
  function bounceFrom(x, y, strength) {
    const dx = state.x - x;
    const dy = state.y - y;
    const d = Math.hypot(dx, dy) || 1;
    state.vx += (dx / d) * strength;
    state.vy += (dy / d) * strength;
  }

  function damage(amount) {
    if (state.invuln > 0) return false;
    state.invuln = 2;
    state.hull = Math.max(0, state.hull - amount);
    return state.hull <= 0;
  }

  function refuel(amount) {
    state.fuel = Math.min(SHIP.fuelMax, state.fuel + amount);
  }

  function repair(amount) {
    state.hull = Math.min(SHIP.hullMax, state.hull + amount);
  }

  return { state, reset, step, speed, bounceFrom, damage, refuel, repair };
}

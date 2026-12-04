// Survey, scanning, the discovery log and the score. The loop asks this module
// what happened each step; it owns the mission's progress, not the drawing.
import { DOCK, MISSION_SECONDS, RESCUE_COST, RESCUE_FUEL, SCAN, SHIP } from './config.js';

export const EVENT_SURVEYED = 1;
export const EVENT_ANOMALY = 2;
export const EVENT_DOCKED = 4;
export const EVENT_RESCUED = 8;
export const EVENT_POD = 16;
export const EVENT_HIT = 32;
export const EVENT_OVER = 64;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function createSurvey() {
  const state = {
    credits: 120,
    science: 0,
    score: 0,
    surveyed: 0,
    anomaliesFound: 0,
    timeLeft: MISSION_SECONDS,
    scanCooldown: 0,
    scanPulse: null, // { x, y, age } while a pulse is expanding
    log: [],
    toasts: [],
    target: null, // { kind: 'planet'|'station'|'anomaly', ref, x, y }
    navMarker: null, // { x, y } in world space, set by clicking the canvas
    complete: false,
    failed: false,
    endReason: '',
    best: 0,
  };

  function reset() {
    state.credits = 120;
    state.science = 0;
    state.score = 0;
    state.surveyed = 0;
    state.anomaliesFound = 0;
    state.timeLeft = MISSION_SECONDS;
    state.scanCooldown = 0;
    state.scanPulse = null;
    state.log = [];
    state.toasts = [];
    state.target = null;
    state.navMarker = null;
    state.complete = false;
    state.failed = false;
    state.endReason = '';
  }

  function addLog(text) {
    state.log.push(text);
    if (state.log.length > 40) state.log.shift();
  }

  function toast(text) {
    state.toasts.push({ text, age: 0 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function finishScore(timeBonus) {
    state.score = state.science * 10 + state.credits + timeBonus;
    return state.score;
  }

  /** A scan pulse: reveals anomalies in range and pings the nearest body. */
  function scan(ship, sector) {
    if (state.scanCooldown > 0 || ship.state.fuel < SHIP.scanCost) return false;
    ship.state.fuel = Math.max(0, ship.state.fuel - SHIP.scanCost);
    state.scanCooldown = SCAN.cooldown;
    state.scanPulse = { x: ship.state.x, y: ship.state.y, age: 0 };
    let revealed = 0;
    for (const a of sector.state.anomalies) {
      if (!a.revealed && Math.hypot(a.x - ship.state.x, a.y - ship.state.y) <= SCAN.range) {
        a.revealed = true;
        revealed += 1;
        addLog(`SCAN: uncharted contact — ${a.name} (${a.kind}).`);
        toast(`CONTACT: ${a.name}`);
      }
    }
    if (revealed === 0) {
      const { body, dist } = sector.nearestPlanet(ship.state.x, ship.state.y);
      addLog(`SCAN: nearest world ${body.name}, ${Math.round(dist)}u out${body.surveyed ? ' — surveyed' : ` — holds ${body.resource}`}.`);
    }
    return true;
  }

  function surveyTarget(ship, sector, dt, audio) {
    let events = 0;
    // Planets: hold still and close, and the survey fills.
    for (const p of sector.state.planets) {
      if (p.surveyed) continue;
      const d = Math.hypot(p.x - ship.state.x, p.y - ship.state.y);
      if (d <= SHIP.surveyRange + p.size && ship.speed() <= SHIP.surveyMaxSpeed) {
        p.surveyProgress = clamp01(p.surveyProgress + dt / SHIP.surveySeconds);
        if (p.surveyProgress >= 1) {
          p.surveyed = true;
          state.surveyed += 1;
          state.science += p.science;
          state.credits += p.value;
          addLog(`SURVEYED ${p.name} (${p.kind}) — ${p.resource} secured, +${p.value}cr, +${p.science} science.`);
          toast(`DISCOVERY: ${p.name} — ${p.resource}`);
          if (audio) audio.discovery();
          events |= EVENT_SURVEYED;
          if (state.surveyed >= sector.state.planets.length) {
            state.complete = true;
            state.endReason = 'All eight worlds surveyed.';
            finishScore(Math.round(state.timeLeft) * 2);
            events |= EVENT_OVER;
          }
        }
      } else if (p.surveyProgress > 0) {
        p.surveyProgress = clamp01(p.surveyProgress - dt * 0.25);
      }
    }
    // Anomalies: same hold-and-scan, once revealed.
    for (const a of sector.state.anomalies) {
      if (!a.revealed || a.surveyed) continue;
      const d = Math.hypot(a.x - ship.state.x, a.y - ship.state.y);
      if (d <= 240 && ship.speed() <= SHIP.surveyMaxSpeed) {
        a.surveyProgress = clamp01(a.surveyProgress + dt / SHIP.surveySeconds);
        if (a.surveyProgress >= 1) {
          a.surveyed = true;
          state.anomaliesFound += 1;
          state.science += a.science;
          state.credits += a.value;
          addLog(`ANOMALY CHARTED: ${a.name} — ${a.blurb} (+${a.value}cr, +${a.science} science)`);
          toast(`ANOMALY: ${a.name}`);
          if (audio) audio.discovery();
          events |= EVENT_ANOMALY;
        }
      } else if (a.surveyProgress > 0) {
        a.surveyProgress = clamp01(a.surveyProgress - dt * 0.25);
      }
    }
    return events;
  }

  function dock(ship, sector, audio) {
    const { station, dist } = sector.nearestStation(ship.state.x, ship.state.y);
    if (!station || dist > DOCK.range || ship.speed() > DOCK.maxSpeed) return 0;
    let spent = 0;
    if (ship.state.fuel < SHIP.fuelMax && state.credits >= DOCK.refuelCost) {
      state.credits -= DOCK.refuelCost;
      ship.refuel(SHIP.fuelMax);
      spent += DOCK.refuelCost;
    }
    if (ship.state.hull < SHIP.hullMax && state.credits >= DOCK.repairCost) {
      state.credits -= DOCK.repairCost;
      ship.repair(SHIP.hullMax);
      spent += DOCK.repairCost;
    }
    if (spent > 0) {
      addLog(`DOCKED at ${station.name} — refuel & repairs, -${spent}cr.`);
      toast(`DOCKED: ${station.name}`);
      if (audio) audio.dock();
      return EVENT_DOCKED;
    }
    if (ship.state.fuel >= SHIP.fuelMax && ship.state.hull >= SHIP.hullMax) {
      addLog(`DOCKED at ${station.name} — tanks full, hull sound. Nothing to buy.`);
      return EVENT_DOCKED;
    }
    addLog(`DOCKED at ${station.name} — not enough credits for services.`);
    return EVENT_DOCKED;
  }

  function rescue(ship, audio) {
    if (state.credits < RESCUE_COST || ship.state.fuel > 0) return 0;
    state.credits -= RESCUE_COST;
    ship.refuel(RESCUE_FUEL);
    // The tug tows the ship toward the nearest station's neighbourhood.
    ship.state.x = 2400;
    ship.state.y = 1000;
    ship.state.vx = 0;
    ship.state.vy = 0;
    addLog(`RESCUE TUG: towed to Port Meridian space, -${RESCUE_COST}cr, +${RESCUE_FUEL} fuel.`);
    toast('RESCUED — towed to Port Meridian');
    if (audio) audio.dock();
    return EVENT_RESCUED;
  }

  /**
   * One fixed step of the mission rules. `ship` and `sector` are the live objects;
   * `audio` may be null (screenshot staging runs silent).
   */
  function step(dt, ship, sector, audio) {
    let events = 0;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.scanPulse) {
      state.scanPulse.age += dt;
      if (state.scanPulse.age > SCAN.ringSeconds) state.scanPulse = null;
    }
    for (const t of state.toasts) t.age += dt;
    state.toasts = state.toasts.filter((t) => t.age < 4);

    events |= surveyTarget(ship, sector, dt, audio);

    // Asteroid hits: a rock inside the ship's radius costs hull and bounces it.
    for (const a of sector.state.asteroids) {
      const d = Math.hypot(a.x - ship.state.x, a.y - ship.state.y);
      if (d < a.size + 14) {
        ship.bounceFrom(a.x, a.y, 170);
        if (ship.state.invuln > 0) break;
        const destroyed = ship.damage(12);
        addLog('HULL HIT: asteroid strike, -12 hull.');
        if (audio) audio.alarm();
        events |= EVENT_HIT;
        // Push the rock aside so one hit is one hit, not a grind.
        a.angle += 0.02;
        if (destroyed) {
          state.failed = true;
          state.endReason = 'Hull breached — the Kestrel is lost.';
          finishScore(0);
          events |= EVENT_OVER;
          return events;
        }
        break;
      }
    }

    // Fuel pods: drift through one to siphon it.
    for (const p of sector.state.pods) {
      if (p.taken) continue;
      if (Math.hypot(p.x - ship.state.x, p.y - ship.state.y) < 46) {
        p.taken = true;
        ship.refuel(30);
        addLog('FUEL POD siphoned: +30 fuel.');
        toast('+30 FUEL');
        events |= EVENT_POD;
      }
    }

    if (state.timeLeft <= 0 && !state.complete) {
      state.failed = true;
      state.endReason = `Mission window closed — ${state.surveyed} of 8 worlds surveyed.`;
      finishScore(0);
      events |= EVENT_OVER;
    }
    return events;
  }

  return { state, reset, scan, dock, rescue, step, addLog, toast, finishScore };
}

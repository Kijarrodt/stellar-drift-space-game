// The screenshot scenes behind ?shot=start|survey|anomaly|complete. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered by
// an autopilot that flies like a careful player (thrust toward the target, brake to
// a hover to survey, refuel when low, scan when something hides nearby), so every
// frame is what a real game looks like and the same seed always gives the same frame.
import { DOCK, RESCUE_COST, STEP } from './config.js';
import { EVENT_OVER } from './survey.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const MAX_SECONDS = 600;

/** Thrust vector toward (`tx`, `ty`) that brakes to a hover `arrive` units out. */
function autopilotThrust(ship, sector, tx, ty, arrive, cruise) {
  const s = ship.state;
  const dx = tx - s.x;
  const dy = ty - s.y;
  const dist = Math.hypot(dx, dy);
  const desiredSpeed = Math.min(cruise, Math.max(0, (dist - arrive) * 0.9));
  const dvx = dist > 0.01 ? (dx / dist) * desiredSpeed : 0;
  const dvy = dist > 0.01 ? (dy / dist) * desiredSpeed : 0;
  let ax = (dvx - s.vx) * 0.22;
  let ay = (dvy - s.vy) * 0.22;
  // Steer around the single nearest rock dead ahead: a radial shove, not a swerve.
  let nearestRock = null;
  let nearestD = 170;
  for (const a of sector.state.asteroids) {
    const ad = Math.hypot(a.x - s.x, a.y - s.y);
    if (ad < nearestD) { nearestD = ad; nearestRock = a; }
  }
  if (nearestRock) {
    const adx = nearestRock.x - s.x;
    const ady = nearestRock.y - s.y;
    const push = ((170 - nearestD) / 170) * 0.8;
    ax += (-adx / (nearestD || 1)) * push;
    ay += (-ady / (nearestD || 1)) * push;
  }
  const mag = Math.hypot(ax, ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  const boost = dist > 1200 && s.fuel > 60;
  return { x: ax, y: ay, boost };
}

function nearestUnsurveyedPlanet(sector, ship) {
  let best = null;
  let bestD = Infinity;
  for (const p of sector.state.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - ship.state.x, p.y - ship.state.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function nearestStation(sector, ship) {
  let best = null;
  let bestD = Infinity;
  for (const s of sector.state.stations) {
    const d = Math.hypot(s.x - ship.state.x, s.y - ship.state.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/**
 * One autopilot step: pick what to fly to, thrust there, scan anything hidden
 * nearby, dock when a station is reached on an empty tank. Returns false when the
 * mission is over (complete or failed).
 */
export function autoStep(game) {
  const { sector, ship, survey } = game;
  const s = survey.state;
  // Out of fuel: call the rescue tug instead of drifting to the deadline.
  if (ship.state.fuel <= 0 && s.credits >= RESCUE_COST) survey.rescue(ship, null);
  let tx;
  let ty;
  let arrive = 90;
  let cruise = 440;
  if (game.shotTarget) {
    tx = game.shotTarget.x;
    ty = game.shotTarget.y;
    arrive = 60;
  } else if (ship.state.fuel < 35) {
    const station = nearestStation(sector, ship);
    tx = station.x;
    ty = station.y;
    arrive = 120;
    cruise = 200;
  } else {
    const planet = nearestUnsurveyedPlanet(sector, ship);
    if (!planet) {
      // Planets done: chart any revealed anomaly, else hold position.
      const anomaly = sector.state.anomalies.find((a) => a.revealed && !a.surveyed);
      if (anomaly) { tx = anomaly.x; ty = anomaly.y; arrive = 60; }
      else { tx = ship.state.x; ty = ship.state.y; arrive = 0; }
    } else {
      tx = planet.x;
      ty = planet.y;
      arrive = 90;
    }
  }
  s.navMarker = { x: tx, y: ty };
  const thrust = autopilotThrust(ship, sector, tx, ty, arrive, cruise);
  ship.step(STEP, thrust.x, thrust.y, thrust.boost);
  sector.step(STEP);
  // Scan when an unrevealed anomaly is in range.
  for (const a of sector.state.anomalies) {
    if (!a.revealed && Math.hypot(a.x - ship.state.x, a.y - ship.state.y) <= 620) {
      survey.scan(ship, sector);
      break;
    }
  }
  // Dock when the tank runs low at a station.
  if (ship.state.fuel < 35) {
    const { station, dist } = sector.nearestStation(ship.state.x, ship.state.y);
    if (station && dist <= DOCK.range && ship.speed() <= DOCK.maxSpeed) survey.dock(ship, sector, null);
  }
  const events = survey.step(STEP, ship, sector, null);
  return (events & EVENT_OVER) === 0;
}

export function runFor(game, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (!autoStep(game)) return false;
    if (until && until(game)) return true;
  }
  return false;
}

/**
 * Set the game to the named scene (start, survey, anomaly, complete; any other
 * name is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  const { sector, ship, survey } = game;
  sector.reset();
  ship.reset();
  survey.reset();
  survey.addLog('KESTREL: mission window open — survey all 8 worlds of the Reach.');
  survey.addLog('NAV: nearest world Cinder, 520u from Virellia. Fuel full.');

  if (name !== 'survey' && name !== 'anomaly' && name !== 'complete') {
    runFor(game, START_SECONDS);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'survey') {
    // Survey one world, then stop mid-survey of the next: a busy frame with a
    // finished discovery in the log and a green ring filling.
    runFor(game, MAX_SECONDS, () => survey.state.surveyed >= 1);
    runFor(game, MAX_SECONDS, () => {
      const p = nearestUnsurveyedPlanet(sector, ship);
      return p !== null && p.surveyProgress > 0.45;
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'anomaly') {
    // Fly straight to the nearest anomaly, scan it open, then hold still while charting.
    const target = sector.state.anomalies[0];
    game.shotTarget = { x: target.x, y: target.y };
    runFor(game, MAX_SECONDS, () => {
      if (!target.revealed) return false;
      return target.surveyProgress > 0.4;
    });
    game.shotTarget = null;
    // One last scan so the pulse ring is in the frame.
    survey.scan(ship, sector);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // Complete: survey every world, refuelling on the way, until the mission ends.
  runFor(game, MAX_SECONDS);
  return { screen: SCREEN_OVER, best: survey.state.score };
}

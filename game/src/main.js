// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the sector. ?shot=start|survey|anomaly|complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SECTOR, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createSector } from './sector.js';
import { createShip } from './ship.js';
import { createSurvey, EVENT_HIT, EVENT_OVER, EVENT_SURVEYED } from './survey.js';
import { ACTION_CLICK, ACTION_CONFIRM, ACTION_DOCK, ACTION_PAUSE, ACTION_RESCUE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sector = createSector(createRandom(seed));
const ship = createShip();
const survey = createSurvey();
const audio = createAudio();
const renderer = createRenderer(canvas);

const game = { sector, ship, survey, shotTarget: null, cam: { x: 0, y: 0 }, now: 0 };

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Keep the ship centred unless the sector edge is in view. */
function updateCamera() {
  game.cam.x = clamp(ship.state.x - VIEW.width / 2, 0, SECTOR.width - VIEW.width);
  game.cam.y = clamp(ship.state.y - VIEW.height / 2, 0, SECTOR.height - VIEW.height);
}

/** Screen coordinates of a canvas event, converted to world coordinates. */
canvas.__toWorld = (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX + game.cam.x,
    y: (clientY - rect.top) * scaleY + game.cam.y,
  };
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  updateCamera();
  let painted = 0;
  function paint() {
    game.now = 1; // a moment when the launch prompt's blink is on
    renderer.draw(game, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sector.reset();
    ship.reset();
    survey.reset();
    survey.addLog('KESTREL: mission window open — survey all 8 worlds of the Reach.');
    survey.addLog('NAV: nearest world Cinder, 520u from Virellia. Fuel full.');
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey all 8 worlds before the window closes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.thrustStop();
    if (survey.state.score > best) {
      best = survey.state.score;
      saveBest(best);
    }
    announce(survey.state.complete
      ? `Mission complete. Score ${survey.state.score}.`
      : `Mission ended. Score ${survey.state.score}.`);
  }

  /** The body nearest a clicked point, for the target readout. */
  function pickTarget(point) {
    let bestPick = null;
    let bestD = 90;
    for (const p of sector.state.planets) {
      const d = Math.hypot(p.x - point.x, p.y - point.y);
      if (d < bestD + p.size) { bestD = d - p.size; bestPick = { kind: 'planet', name: p.name, x: p.x, y: p.y, info: p.surveyed ? `${p.resource} — surveyed` : `holds ${p.resource}` }; }
    }
    for (const s of sector.state.stations) {
      const d = Math.hypot(s.x - point.x, s.y - point.y);
      if (d < bestD + 40) { bestD = d - 40; bestPick = { kind: 'station', name: s.name, x: s.x, y: s.y, info: `${s.kind} — dock with E` }; }
    }
    for (const a of sector.state.anomalies) {
      if (!a.revealed) continue;
      const d = Math.hypot(a.x - point.x, a.y - point.y);
      if (d < bestD + 60) { bestD = d - 60; bestPick = { kind: 'anomaly', name: a.name, x: a.x, y: a.y, info: a.surveyed ? 'charted' : a.kind }; }
    }
    return bestPick;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CLICK) {
      const nav = input.navTarget();
      if (nav) {
        survey.state.navMarker = nav;
        const picked = pickTarget(nav);
        if (picked) survey.state.target = picked;
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) {
        if (survey.scan(ship, sector)) audio.scan();
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) {
      if (survey.scan(ship, sector)) audio.scan();
    }
    if (actions & ACTION_DOCK && screen === SCREEN_PLAY) survey.dock(ship, sector, audio);
    if (actions & ACTION_RESCUE && screen === SCREEN_PLAY) survey.rescue(ship, audio);
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        audio.thrustStop();
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      sector.step(STEP);
      return;
    }
    const thrust = input.thrust();
    const firing = ship.step(STEP, thrust.x, thrust.y, input.boosting());
    if (firing) audio.thrustStart();
    else audio.thrustStop();
    sector.step(STEP);
    const events = survey.step(STEP, ship, sector, audio);
    if (events & EVENT_SURVEYED) announce(`Surveyed a world. ${survey.state.surveyed} of 8.`);
    else if (events & EVENT_HIT) announce(`Hull hit. ${Math.round(ship.state.hull)} hull left.`);
    if (events & EVENT_OVER) endGame();
    // Dock prompt when parked slow beside a station.
    const near = sector.nearestStation(ship.state.x, ship.state.y);
    game.nearStation = near.dist <= 170 && ship.speed() <= 90 ? near.station : null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    game.now = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    updateCamera();
    renderer.draw(game, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the window run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrustStop();
      announce('Paused.');
    }
  });

  announce('Stellar Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

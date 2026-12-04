// The sector: everything that exists in the world and how it moves. Planets orbit the
// star, asteroids drift around their belts, stations and anomalies hold still. Nothing
// here draws or reads input: it only owns positions and the rules that move them.
import { ANOMALIES, BELTS, FUEL_PODS, PLANETS, SECTOR, STAR, STATIONS } from './config.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createSector(random) {
  const planets = PLANETS.map((def) => ({
    ...def,
    angle: def.angle,
    x: STAR.x + Math.cos(def.angle) * def.orbit,
    y: STAR.y + Math.sin(def.angle) * def.orbit,
    surveyed: false,
    surveyProgress: 0,
    // A couple of surface marks so each world reads as a place, not a disc.
    marks: Array.from({ length: 5 }, () => ({
      a: random() * Math.PI * 2,
      r: random() * 0.62,
      s: 0.08 + random() * 0.16,
    })),
    moon: def.name === 'Marrow'
      ? { orbit: def.size + 34, size: 9, angle: random() * Math.PI * 2, speed: 0.05 }
      : null,
  }));

  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const orbit = belt.orbit + (random() - 0.5) * 130;
      const size = belt.sizeMin + random() * (belt.sizeMax - belt.sizeMin);
      asteroids.push({
        x: STAR.x + Math.cos(angle) * orbit,
        y: STAR.y + Math.sin(angle) * orbit,
        angle,
        orbit,
        size,
        speed: (0.004 + random() * 0.004) * (random() < 0.5 ? 1 : -1),
        spin: (random() - 0.5) * 1.2,
        rot: random() * Math.PI * 2,
        points: Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return { x: Math.cos(a) * (0.72 + random() * 0.4), y: Math.sin(a) * (0.72 + random() * 0.4) };
        }),
      });
    }
  }

  const stations = STATIONS.map((def) => ({ ...def, docked: false }));
  const anomalies = ANOMALIES.map((def) => ({ ...def, revealed: false, surveyed: false, surveyProgress: 0 }));
  const pods = FUEL_PODS.map((def) => ({ ...def, taken: false, bob: random() * Math.PI * 2 }));

  // Background stars in three parallax layers, fixed in sector space.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [260, 150, 70][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * SECTOR.width,
        y: random() * SECTOR.height,
        layer,
        size: 0.6 + random() * (layer === 2 ? 1.8 : 1.1),
        twinkle: random() * Math.PI * 2,
        warm: random() < 0.25,
      });
    }
  }

  // Nebula blooms: soft coloured clouds that make deep space read as a place.
  const nebulae = [
    { x: 900, y: 700, r: 620, color: '88, 60, 160' },
    { x: 3900, y: 2400, r: 700, color: '30, 110, 130' },
    { x: 2400, y: 2900, r: 560, color: '150, 60, 80' },
    { x: 4200, y: 900, r: 480, color: '60, 90, 170' },
  ];

  const state = { planets, asteroids, stations, anomalies, pods, stars, nebulae, elapsed: 0 };

  function reset() {
    state.elapsed = 0;
    for (const p of planets) {
      p.surveyed = false;
      p.surveyProgress = 0;
    }
    // Rebuild planet angles from the definitions so a reset is a fresh sector.
    PLANETS.forEach((def, i) => { planets[i].angle = def.angle; });
    for (const a of anomalies) { a.revealed = false; a.surveyed = false; a.surveyProgress = 0; }
    for (const p of pods) p.taken = false;
  }

  /** Advance orbits and drifting rocks one fixed step. */
  function step(dt) {
    state.elapsed += dt;
    for (const p of planets) {
      p.angle += p.speed * dt;
      p.x = STAR.x + Math.cos(p.angle) * p.orbit;
      p.y = STAR.y + Math.sin(p.angle) * p.orbit;
      if (p.moon) p.moon.angle += p.moon.speed * dt;
    }
    for (const a of asteroids) {
      a.angle += a.speed * dt;
      a.rot += a.spin * dt;
      a.x = STAR.x + Math.cos(a.angle) * a.orbit;
      a.y = STAR.y + Math.sin(a.angle) * a.orbit;
    }
  }

  function nearestPlanet(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of planets) {
      const d = distance(x, y, p.x, p.y) - p.size;
      if (d < bestD) { bestD = d; best = p; }
    }
    return { body: best, dist: bestD };
  }

  function nearestStation(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of stations) {
      const d = distance(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { station: best, dist: bestD };
  }

  return { state, reset, step, nearestPlanet, nearestStation };
}

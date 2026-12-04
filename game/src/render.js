// All drawing: the sector, the ship, the HUD and the four screens. Nothing here
// changes the game state; it only paints what the world and the survey hand it.
import { FONT, MONO, PALETTE, SECTOR, STAR, VIEW } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 11px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawBackground(cam, now) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.spaceTop);
    g.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    return g;
  }

  function drawStars(sector, cam, now) {
    for (const s of sector.state.stars) {
      const parallax = [0.25, 0.5, 0.85][s.layer];
      const x = s.x * parallax - cam.x * parallax + 320;
      const y = s.y * parallax - cam.y * parallax + 180;
      const sx = ((x % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      const sy = ((y % (VIEW.height + 40)) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      const tw = 0.55 + 0.45 * Math.sin(now * 1.4 + s.twinkle);
      ctx.globalAlpha = tw * (s.layer === 2 ? 1 : 0.75);
      ctx.fillStyle = s.warm ? '#ffd9a8' : '#cfe4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(sector, cam) {
    for (const n of sector.state.nebulae) {
      const x = n.x - cam.x;
      const y = n.y - cam.y;
      if (x < -n.r || x > VIEW.width + n.r || y < -n.r || y > VIEW.height + n.r) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
      g.addColorStop(0, `rgba(${n.color}, 0.20)`);
      g.addColorStop(0.6, `rgba(${n.color}, 0.08)`);
      g.addColorStop(1, `rgba(${n.color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawOrbits(sector, cam) {
    ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
    ctx.lineWidth = 1;
    for (const p of sector.state.planets) {
      ctx.beginPath();
      ctx.arc(STAR.x - cam.x, STAR.y - cam.y, p.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStar(cam, now) {
    const x = STAR.x - cam.x;
    const y = STAR.y - cam.y;
    const pulse = 1 + 0.02 * Math.sin(now * 0.8);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 140, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.16)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, STAR.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, STAR.radius * pulse);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.5, '#ffd27a');
    body.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, STAR.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.font = `600 13px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('VIRELLIA', x, y + STAR.radius + 20);
  }

  function drawPlanet(p, cam, now, survey) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (x < -p.size - 120 || x > VIEW.width + p.size + 120 || y < -p.size - 120 || y > VIEW.height + p.size + 120) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, p.size * 0.8, x, y, p.size * 1.7);
    glow.addColorStop(0, p.light + '44');
    glow.addColorStop(1, p.light + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, p.size * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    const body = ctx.createRadialGradient(x - p.size * 0.35, y - p.size * 0.35, p.size * 0.1, x, y, p.size);
    body.addColorStop(0, p.light);
    body.addColorStop(0.55, p.base);
    body.addColorStop(1, p.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks and bands, clipped to the disc.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.clip();
    if (p.bands) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = p.light;
      for (let i = -2; i <= 2; i += 1) ctx.fillRect(x - p.size, y + i * p.size * 0.36 - p.size * 0.1, p.size * 2, p.size * 0.2);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = p.dark;
    ctx.globalAlpha = 0.5;
    for (const m of p.marks) {
      const mx = x + Math.cos(m.a) * p.size * m.r;
      const my = y + Math.sin(m.a) * p.size * m.r;
      ctx.beginPath();
      ctx.ellipse(mx, my, p.size * m.s, p.size * m.s * 0.6, m.a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Terminator: the night side.
    const night = ctx.createLinearGradient(x - p.size, y - p.size, x + p.size, y + p.size);
    night.addColorStop(0, 'rgba(0,0,10,0)');
    night.addColorStop(1, 'rgba(0,0,10,0.45)');
    ctx.fillStyle = night;
    ctx.fillRect(x - p.size, y - p.size, p.size * 2, p.size * 2);
    ctx.restore();
    // Rings.
    if (p.rings) {
      ctx.strokeStyle = p.light;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, p.size * 1.9, p.size * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, p.size * 1.65, p.size * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Moon.
    if (p.moon) {
      const mx = x + Math.cos(p.moon.angle) * p.moon.orbit;
      const my = y + Math.sin(p.moon.angle) * p.moon.orbit;
      ctx.fillStyle = '#b8c4d4';
      ctx.beginPath();
      ctx.arc(mx, my, p.moon.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Survey progress ring.
    if (p.surveyProgress > 0 && !p.surveyed) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, p.size + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.surveyProgress);
      ctx.stroke();
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SURVEYING ${Math.round(p.surveyProgress * 100)}%`, x, y - p.size - 22);
    }
    if (p.surveyed) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(x, y, p.size + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 12px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓ SURVEYED', x, y - p.size - 20);
    }
    // Name label.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), x, y + p.size + 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(p.surveyed ? p.resource : `${p.kind} — ?`, x, y + p.size + 34);
  }

  function drawStation(s, cam, now) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    ctx.save();
    ctx.translate(x, y);
    // Solar wings.
    ctx.fillStyle = '#2b4a6b';
    ctx.fillRect(-86, -8, 52, 16);
    ctx.fillRect(34, -8, 52, 16);
    ctx.strokeStyle = '#57c8ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(-86, -8, 52, 16);
    ctx.strokeRect(34, -8, 52, 16);
    // Rotating ring.
    ctx.rotate(now * 0.25);
    ctx.strokeStyle = '#8fb8dd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-now * 0.25);
    // Hub.
    ctx.fillStyle = '#d7e2ef';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33507a';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    // Beacon blink.
    const blink = Math.sin(now * 3) > 0;
    ctx.fillStyle = blink ? '#ff5e4d' : '#7a2a22';
    ctx.beginPath();
    ctx.arc(0, -24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.name.toUpperCase(), x, y + 62);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`${s.kind} — dock with E`, x, y + 78);
  }

  function drawAnomaly(a, cam, now) {
    if (!a.revealed) return;
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    if (a.kind === 'Derelict Freighter') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.4);
      ctx.fillStyle = '#4a4f58';
      ctx.fillRect(-52, -10, 104, 20);
      ctx.fillStyle = '#33373f';
      ctx.fillRect(-30, -22, 40, 12);
      ctx.fillStyle = Math.sin(now * 2.4) > 0 ? '#ff5e4d' : '#5e1f18';
      ctx.beginPath();
      ctx.arc(44, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (a.kind === 'Singing Nebula') {
      for (const [dx, dy, r, col] of [[0, 0, 70, '150, 90, 220'], [-40, 20, 44, '90, 140, 255'], [42, -18, 40, '220, 120, 200']]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, `rgba(${col}, 0.5)`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Monolith Signal: a black slab with a glowing edge.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(now * 0.3) * 0.08);
      ctx.fillStyle = '#05060a';
      ctx.strokeStyle = '#b06cff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-14, -44, 28, 88);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (a.surveyProgress > 0 && !a.surveyed) {
      ctx.strokeStyle = '#b06cff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.surveyProgress);
      ctx.stroke();
      ctx.fillStyle = '#d9b8ff';
      ctx.font = `700 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(`CHARTING ${Math.round(a.surveyProgress * 100)}%`, x, y - 78);
    }
    if (a.surveyed) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 12px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓ CHARTED', x, y - 76);
    }
    ctx.fillStyle = '#e6d4ff';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(a.name.toUpperCase(), x, y + 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(a.surveyed ? a.kind : `${a.kind} — hold still to chart`, x, y + 82);
  }

  function drawAsteroid(a, cam) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6d5a48';
    ctx.beginPath();
    a.points.forEach((pt, i) => {
      const px = pt.x * a.size;
      const py = pt.y * a.size;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3d3226';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 220, 170, 0.25)';
    ctx.beginPath();
    ctx.arc(-a.size * 0.25, -a.size * 0.25, a.size * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPod(p, cam, now) {
    if (p.taken) return;
    const x = p.x - cam.x;
    const y = p.y - cam.y + Math.sin(now * 2 + p.bob) * 4;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
    ctx.fillStyle = '#1d3a24';
    ctx.strokeStyle = PALETTE.green;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 10, 26, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.green;
    ctx.font = `700 11px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', x, y + 4);
  }

  function drawShip(ship, now) {
    const s = ship.state;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    // Engine flame while thrusting.
    if (s.thrusting) {
      const flick = 26 + Math.sin(now * 42) * 7 + Math.random() * 4;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
      flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Solar wings.
    ctx.fillStyle = '#2b4a6b';
    ctx.strokeStyle = '#57c8ff';
    ctx.lineWidth = 1;
    ctx.fillRect(-6, -24, 16, 7);
    ctx.fillRect(-6, 17, 16, 7);
    ctx.strokeRect(-6, -24, 16, 7);
    ctx.strokeRect(-6, 17, 16, 7);
    // Hull: a survey dart.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.shipTrim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#12395e';
    ctx.beginPath();
    ctx.ellipse(8, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(140, 210, 255, 0.8)';
    ctx.beginPath();
    ctx.ellipse(9, -1, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Survey dish.
    ctx.strokeStyle = '#cfe4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-14, 0, 5, Math.PI * 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();
    // Engine glow ring when boosting.
    if (s.boosting) {
      ctx.strokeStyle = 'rgba(255, 170, 80, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 26 + Math.sin(now * 20) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawScanPulse(survey, cam) {
    const pulse = survey.state.scanPulse;
    if (!pulse) return;
    const frac = pulse.age / 1.4;
    const r = 40 + frac * 650;
    ctx.strokeStyle = `rgba(87, 200, 255, ${0.85 * (1 - frac)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(87, 200, 255, ${0.4 * (1 - frac)})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawNavLine(ship, nav, cam) {
    if (!nav) return;
    const x = nav.x - cam.x;
    const y = nav.y - cam.y;
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.7)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.state.x - cam.x, ship.state.y - cam.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `11px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(Math.hypot(nav.x - ship.state.x, nav.y - ship.state.y))}u`, x + 10, y - 8);
  }

  function drawMinimap(sector, ship, survey, cam) {
    const mw = 208;
    const mh = 138;
    const mx = VIEW.width - mw - 14;
    const my = VIEW.height - mh - 14;
    panel(mx, my, mw, mh);
    const sx = mw / SECTOR.width;
    const sy = mh / SECTOR.height;
    const px = (x) => mx + x * sx;
    const py = (y) => my + y * sy;
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(px(STAR.x), py(STAR.y), 4, 0, Math.PI * 2);
    ctx.fill();
    for (const p of sector.state.planets) {
      ctx.fillStyle = p.surveyed ? PALETTE.green : p.base;
      ctx.beginPath();
      ctx.arc(px(p.x), py(p.y), p.surveyed ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of sector.state.stations) {
      ctx.fillStyle = '#57c8ff';
      ctx.fillRect(px(s.x) - 3, py(s.y) - 3, 6, 6);
    }
    for (const a of sector.state.anomalies) {
      if (!a.revealed) continue;
      ctx.fillStyle = a.surveyed ? PALETTE.green : '#b06cff';
      ctx.save();
      ctx.translate(px(a.x), py(a.y));
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    // View rectangle.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px(cam.x), py(cam.y), VIEW.width * sx, VIEW.height * sy);
    // Ship.
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(px(ship.state.x), py(ship.state.y));
    ctx.rotate(ship.state.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('VIRELLIA REACH', mx + 8, my + 13);
  }

  function drawHud(view) {
    const { ship, survey } = view;
    const s = survey.state;
    // Top bar.
    panel(12, 10, VIEW.width - 24, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STELLAR DRIFT', 26, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${MONO}`;
    ctx.fillText('SURVEY SHIP KESTREL', 168, 33);
    // Mission clock.
    const urgent = s.timeLeft < 60;
    ctx.fillStyle = urgent ? PALETTE.red : PALETTE.text;
    ctx.font = `700 20px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(fmtClock(s.timeLeft), VIEW.width / 2, 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${MONO}`;
    ctx.fillText('MISSION WINDOW', VIEW.width / 2, 48);
    // Credits + science.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${MONO}`;
    ctx.fillText(`${s.credits} cr`, VIEW.width - 26, 28);
    ctx.fillStyle = PALETTE.green;
    ctx.fillText(`${s.science} science`, VIEW.width - 26, 46);
    ctx.textBaseline = 'alphabetic';
    // Fuel + hull bars.
    bar(12, 64, 210, 18, ship.state.fuel / 100, ship.state.fuel < 25 ? PALETTE.red : '#37b6e8', `FUEL ${Math.round(ship.state.fuel)}`);
    bar(12, 86, 210, 18, ship.state.hull / 100, ship.state.hull < 30 ? PALETTE.red : PALETTE.green, `HULL ${Math.round(ship.state.hull)}`);
    // Objective.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`OBJECTIVE — survey ${s.surveyed} / 8 worlds  ·  anomalies ${s.anomaliesFound} / 3`, 12, 124);
    // Log panel.
    const entries = s.log.slice(-6);
    if (entries.length > 0) {
      const lh = 17;
      const ph = 12 + entries.length * lh + 10;
      panel(12, 136, 380, ph);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 11px ${MONO}`;
      ctx.fillText('SHIP LOG', 22, 152);
      ctx.font = `12px ${MONO}`;
      entries.forEach((line, i) => {
        ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.muted;
        ctx.fillText(line.length > 52 ? line.slice(0, 52) + '…' : line, 22, 152 + (i + 1) * lh);
      });
    }
    // Toasts.
    s.toasts.forEach((t, i) => {
      ctx.globalAlpha = clamp(1.4 - t.age / 3, 0, 1);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, VIEW.width / 2, 76 + i * 22);
      ctx.globalAlpha = 1;
    });
    // Target info.
    if (s.target) {
      const t = s.target;
      const d = Math.round(Math.hypot(t.x - ship.state.x, t.y - ship.state.y));
      panel(12, VIEW.height - 64, 300, 50);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`TARGET: ${t.name.toUpperCase()}`, 22, VIEW.height - 46);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${MONO}`;
      ctx.fillText(`${d}u away — ${t.info}`, 22, VIEW.height - 28);
    }
    // Dock prompt.
    if (view.nearStation) {
      panel(VIEW.width / 2 - 260, VIEW.height - 116, 520, 34);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Press E — DOCK at ${view.nearStation.name}  (refuel 60cr · repair 40cr)`, VIEW.width / 2, VIEW.height - 99);
    }
    // Stranded warning.
    if (ship.state.fuel <= 0) {
      panel(VIEW.width / 2 - 260, VIEW.height - 158, 520, 34);
      ctx.fillStyle = PALETTE.red;
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('FUEL EMPTY — press R for a rescue tug (100cr)', VIEW.width / 2, VIEW.height - 141);
    }
    // Controls hint.
    ctx.fillStyle = 'rgba(147, 167, 201, 0.9)';
    ctx.font = `11px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD / ARROWS thrust · SHIFT boost · SPACE scan · CLICK set nav · E dock · R rescue · P pause', VIEW.width / 2, VIEW.height - 8);
    drawMinimap(view.sector, ship, survey, view.cam);
  }

  function drawTitle(view, best) {
    ctx.fillStyle = 'rgba(2, 4, 12, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 68px ${FONT}`;
    ctx.fillText('STELLAR DRIFT', VIEW.width / 2, 218);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 21px ${FONT}`;
    ctx.fillText('Survey of the Virellia Reach', VIEW.width / 2, 256);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Eight worlds. Three uncharted signals. One tank of fuel and eight minutes.', VIEW.width / 2, 292);
    panel(VIEW.width / 2 - 300, 330, 600, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    const lines = [
      'WASD / ARROWS — thrust (your ship drifts: plan each burn)',
      'SPACE — scan pulse: reveals hidden anomalies nearby',
      'Hold still near a world to survey it — watch the green ring fill',
      'E — dock at a station to refuel and repair  ·  R — rescue tug (100cr)',
      'Survey all 8 worlds before the window closes.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 358 + i * 26));
    const blink = Math.sin(view.now * 3) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 19px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 552);
    }
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `13px ${MONO}`;
      ctx.fillText(`BEST SCORE: ${best}`, VIEW.width / 2, 590);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(2, 4, 12, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P or Space to resume', VIEW.width / 2, 368);
  }

  function drawOver(view, best) {
    const s = view.survey.state;
    ctx.fillStyle = 'rgba(2, 4, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 320, 130, 640, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.complete ? PALETTE.green : PALETTE.red;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(s.complete ? 'MISSION COMPLETE' : 'MISSION ENDED', VIEW.width / 2, 196);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(s.endReason, VIEW.width / 2, 230);
    const rows = [
      ['Worlds surveyed', `${s.surveyed} / 8`],
      ['Anomalies charted', `${s.anomaliesFound} / 3`],
      ['Science gathered', `${s.science}`],
      ['Credits earned', `${s.credits} cr`],
      ['Time left', fmtClock(s.timeLeft)],
      ['FINAL SCORE', `${s.score}`],
    ];
    ctx.font = `600 17px ${MONO}`;
    rows.forEach(([label, value], i) => {
      const y = 272 + i * 34;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText(label, VIEW.width / 2 - 12, y);
      ctx.fillStyle = i === rows.length - 1 ? PALETTE.gold : PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(value, VIEW.width / 2 + 12, y);
    });
    if (s.score >= best && s.score > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText('NEW BEST SCORE', VIEW.width / 2, 492);
    } else if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${MONO}`;
      ctx.fillText(`BEST: ${best}`, VIEW.width / 2, 492);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('PRESS SPACE TO FLY AGAIN', VIEW.width / 2, 528);
  }

  /** Paint one frame. `view` carries sector, ship, survey, cam and now. */
  function draw(view, screen, best) {
    const { sector, ship, survey, cam } = view;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawBackground(cam, view.now);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
    drawStars(sector, cam, view.now);
    drawNebulae(sector, cam);
    drawOrbits(sector, cam);
    drawStar(cam, view.now);
    for (const p of sector.state.planets) drawPlanet(p, cam, view.now, survey);
    for (const st of sector.state.stations) drawStation(st, cam, view.now);
    for (const a of sector.state.anomalies) drawAnomaly(a, cam, view.now);
    for (const a of sector.state.asteroids) drawAsteroid(a, cam);
    for (const p of sector.state.pods) drawPod(p, cam, view.now);
    drawScanPulse(survey, cam);
    drawNavLine(ship, survey.state.navMarker, cam);
    ctx.restore();
    // The ship is drawn in world space, inside the same clip.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
    ctx.translate(-cam.x, -cam.y);
    drawShip(ship, view.now);
    ctx.restore();
    if (screen === SCREEN_TITLE) drawTitle(view, best);
    else if (screen === SCREEN_PAUSED) { drawHud(view); drawPaused(); }
    else if (screen === SCREEN_OVER) drawOver(view, best);
    else drawHud(view);
  }

  return { draw };
}

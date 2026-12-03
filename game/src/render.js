// All drawing: the sunset terrain, the circuit, the cars, particles and
// every HUD element. One canvas, north-up camera, no rotation — the track
// itself is the landmark the player reads.
import { TRACK_HALF, LAPS, GATES } from './config.js';
import { cornerRuns, nearestSample } from './track.js';
import { mulberry32, pick } from './random.js';

const FONT = 'Arial Black, Arial, sans-serif';
const BODY = 'Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, track, seed) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const rng = mulberry32(seed);

  // ---- decorations, placed once with the seeded RNG ----
  const trees = [];
  const rocks = [];
  for (let i = 0; i < 130; i++) {
    const x = 60 + rng() * 2480;
    const y = 60 + rng() * 1680;
    const near = nearestSample(track, x, y, null);
    if (near.dist < TRACK_HALF + 55) continue; // keep the road clear
    if (rng() < 0.62) trees.push({ x, y, r: 13 + rng() * 13, kind: pick(rng, ['pine', 'palm', 'pine', 'cactus']) });
    else rocks.push({ x, y, r: 5 + rng() * 10 });
  }
  const corners = cornerRuns(track);
  const tyreStacks = corners.slice(0, 10).map((run) => {
    const s = track.samples[Math.floor(run.from + run.len / 2) % track.samples.length];
    const side = rng() < 0.5 ? 1 : -1;
    return {
      x: s.x - Math.sin(s.angle) * side * (TRACK_HALF + 42),
      y: s.y + Math.cos(s.angle) * side * (TRACK_HALF + 42),
      angle: s.angle,
    };
  });

  // ---- pre-rendered ground (half scale, drawn stretched) ----
  const ground = document.createElement('canvas');
  ground.width = 1300;
  ground.height = 900;
  {
    const g = ground.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 900);
    grad.addColorStop(0, '#e0a866');
    grad.addColorStop(0.45, '#d1945a');
    grad.addColorStop(1, '#b97c48');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1300, 900);
    // Warm patches: dry grass, sand drifts, a dusty infield.
    for (let i = 0; i < 46; i++) {
      const x = rng() * 1300;
      const y = rng() * 900;
      const r = 40 + rng() * 130;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      const tint = pick(rng, ['#c98f4e', '#e8b478', '#a96f3e', '#dba468']);
      rg.addColorStop(0, tint + 'cc');
      rg.addColorStop(1, tint + '00');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // Speckle.
    g.fillStyle = 'rgba(90,55,25,0.20)';
    for (let i = 0; i < 900; i++) {
      g.fillRect(rng() * 1300, rng() * 900, 2, 2);
    }
    g.fillStyle = 'rgba(255,225,170,0.16)';
    for (let i = 0; i < 500; i++) {
      g.fillRect(rng() * 1300, rng() * 900, 2, 2);
    }
  }

  // ---- the centreline as one path, reused every frame ----
  const centre = new Path2D();
  track.samples.forEach((s, i) => {
    if (i === 0) centre.moveTo(s.x, s.y);
    else centre.lineTo(s.x, s.y);
  });
  centre.closePath();

  // Minimap geometry (screen space, computed once).
  const mini = { x: W - 216, y: 16, w: 200, h: 138 };
  const miniPts = track.samples
    .filter((_, i) => i % 3 === 0)
    .map((s) => ({
      x: mini.x + 8 + (s.x / 2600) * (mini.w - 16),
      y: mini.y + 8 + (s.y / 1800) * (mini.h - 16),
    }));

  function drawGround(cam) {
    ctx.drawImage(ground, 0, 0, 2600, 1800);
    void cam;
  }

  function drawTrack() {
    // Shoulder, asphalt, inner lane.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#efe7d3';
    ctx.lineWidth = TRACK_HALF * 2 + 12;
    ctx.stroke(centre);
    ctx.strokeStyle = '#3a3f4b';
    ctx.lineWidth = TRACK_HALF * 2;
    ctx.stroke(centre);
    ctx.strokeStyle = '#464c5c';
    ctx.lineWidth = TRACK_HALF * 2 - 22;
    ctx.stroke(centre);
    // Centre dashes.
    ctx.setLineDash([30, 34]);
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 3;
    ctx.stroke(centre);
    ctx.setLineDash([]);

    // Red/white kerbs on the corners.
    for (const run of corners) {
      for (let k = 0; k < run.len; k += 5) {
        const idx = (run.from + k) % track.samples.length;
        const s = track.samples[idx];
        const red = Math.floor(k / 5) % 2 === 0;
        ctx.fillStyle = red ? '#d8232a' : '#f4f1e6';
        for (const side of [-1, 1]) {
          const ex = s.x - Math.sin(s.angle) * side * (TRACK_HALF - 2);
          const ey = s.y + Math.cos(s.angle) * side * (TRACK_HALF - 2);
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(s.angle);
          ctx.fillRect(-7, -7, 14, 14);
          ctx.restore();
        }
      }
    }

    // Chequered start/finish line.
    const s0 = track.samples[0];
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.angle);
    const cell = TRACK_HALF * 2 / 8;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#141414' : '#ffffff';
        ctx.fillRect(-9 + r * 9, -TRACK_HALF + c * cell, 9, cell);
      }
    }
    ctx.restore();

    // Gold chevron boost pads.
    for (const pad of track.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(255,210,62,0.92)';
      for (let i = -1; i <= 1; i++) {
        const cx = i * 26;
        ctx.beginPath();
        ctx.moveTo(cx - 16, -TRACK_HALF * 0.62);
        ctx.lineTo(cx + 2, 0);
        ctx.lineTo(cx - 16, TRACK_HALF * 0.62);
        ctx.lineTo(cx - 2, TRACK_HALF * 0.62);
        ctx.lineTo(cx + 16, 0);
        ctx.lineTo(cx - 2, -TRACK_HALF * 0.62);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawDecorations() {
    // Tyre stacks guarding the corners.
    for (const t of tyreStacks) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = '#22252c';
        ctx.beginPath();
        ctx.arc(i * 15, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a3e48';
        ctx.beginPath();
        ctx.arc(i * 15, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Rocks.
    ctx.fillStyle = '#8d7a63';
    for (const r of rocks) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Trees and cacti with a soft shadow.
    for (const t of trees) {
      ctx.fillStyle = 'rgba(60,30,10,0.25)';
      ctx.beginPath();
      ctx.ellipse(t.x + 5, t.y + 6, t.r, t.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (t.kind === 'cactus') {
        ctx.strokeStyle = '#3f7d4e';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(t.x, t.y + t.r * 0.7);
        ctx.lineTo(t.x, t.y - t.r * 0.7);
        ctx.moveTo(t.x - t.r * 0.55, t.y);
        ctx.lineTo(t.x - t.r * 0.55, t.y - t.r * 0.3);
        ctx.lineTo(t.x, t.y - t.r * 0.3);
        ctx.stroke();
      } else {
        ctx.fillStyle = t.kind === 'palm' ? '#4d8a4a' : '#2f6b3a';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6b4a2f';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Grandstand beside the start straight.
    const s0 = track.samples[0];
    const gx = s0.x - Math.sin(s0.angle) * (TRACK_HALF + 74);
    const gy = s0.y + Math.cos(s0.angle) * (TRACK_HALF + 74);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(s0.angle);
    ctx.fillStyle = '#2c3242';
    ctx.fillRect(-110, -26, 220, 52);
    ctx.fillStyle = '#e5322d';
    ctx.fillRect(-110, -26, 220, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET RIDGE', 0, 8);
    ctx.restore();
  }

  function drawSkids(marks) {
    ctx.strokeStyle = 'rgba(20,16,12,0.4)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const m of marks) {
      ctx.globalAlpha = Math.max(0, m.alpha);
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car) {
    const len = 40;
    const wid = 22;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, -len / 2 + 3, -wid / 2 + 4, len, wid, 8);
    ctx.fill();
    // Body with a tapered nose.
    ctx.fillStyle = car.def.dark;
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 8);
    ctx.fill();
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 2, -wid / 2 + 2);
    ctx.lineTo(len / 2 - 8, -wid / 2 + 2);
    ctx.lineTo(len / 2, 0);
    ctx.lineTo(len / 2 - 8, wid / 2 - 2);
    ctx.lineTo(-len / 2 + 2, wid / 2 - 2);
    ctx.closePath();
    ctx.fill();
    // Centre stripe.
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-len / 2 + 4, -2.5, len - 14, 5);
    // Cockpit + windshield.
    ctx.fillStyle = '#20242e';
    roundRect(ctx, -6, -8, 13, 16, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.85)';
    ctx.fillRect(4, -7, 5, 14);
    // Rear wing.
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-len / 2 - 1, -wid / 2 - 2, 5, wid + 4);
    // Boost flame.
    if (car.boost > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(-len / 2 - 2, -6);
      ctx.lineTo(-len / 2 - 16 - Math.random() * 10, 0);
      ctx.lineTo(-len / 2 - 2, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Player marker.
    if (car.isPlayer) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(car.x, car.y - 30);
      ctx.lineTo(car.x - 7, car.y - 42);
      ctx.lineTo(car.x + 7, car.y - 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(16,14,22,0.72)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHUD(view) {
    const p = view.player;
    const order = view.order;
    const pos = order.indexOf(p) + 1;
    const lap = Math.min(p.lap, LAPS);
    ctx.textBaseline = 'alphabetic';

    // Top-left: position + lap.
    panel(16, 14, 208, 92);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`P${pos}`, 32, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`LAP ${lap}/${LAPS}`, 92, 48);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `15px ${BODY}`;
    ctx.fillText(p.finished ? 'FINISHED' : `GATE ${Math.min(p.gate, GATES)}/${GATES}`, 32, 82);
    ctx.fillStyle = p.offTrack && !p.finished ? '#ff9a3d' : 'rgba(255,255,255,0.55)';
    ctx.fillText(p.offTrack && !p.finished ? 'OFF TRACK — SLOW' : 'SUNSET RIDGE GP', 118, 82);

    // Top-centre: race clock + lap times.
    panel(W / 2 - 150, 14, 300, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `24px ${FONT}`;
    ctx.fillText(fmtTime(view.elapsed), W / 2, 48);
    ctx.font = `14px ${BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(
      `LAST ${p.lastLap ? fmtTime(p.lastLap) : '--:--.---'}   BEST ${p.bestLap ? fmtTime(p.bestLap) : '--:--.---'}`,
      W / 2,
      80,
    );

    // Minimap, top-right, with every car as a dot.
    panel(mini.x, mini.y, mini.w, mini.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    miniPts.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of view.cars) {
      const mx = mini.x + 8 + (car.x / 2600) * (mini.w - 16);
      const my = mini.y + 8 + (car.y / 1800) * (mini.h - 16);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(mx, my, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Bottom-left: speedometer.
    panel(16, H - 108, 208, 92);
    ctx.textAlign = 'left';
    ctx.fillStyle = p.boost > 0 ? '#ffd23e' : '#ffffff';
    ctx.font = `44px ${FONT}`;
    ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.42)), 32, H - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `15px ${BODY}`;
    ctx.fillText('km/h', 132, H - 44);
    ctx.fillStyle = p.boost > 0 ? '#ffd23e' : 'rgba(255,255,255,0.55)';
    ctx.fillText(p.boost > 0 ? 'BOOST!' : 'SPEED', 32, H - 24);

    // Bottom-centre: lap progress bar with a tick per car.
    const bw = 420;
    const bx = W / 2 - bw / 2;
    const by = H - 44;
    panel(bx - 12, by - 18, bw + 24, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, bx, by, bw, 10, 5);
    ctx.fill();
    for (const car of view.cars) {
      const frac = Math.max(0, Math.min(1, car.totalProgress / (track.length * LAPS)));
      const cx = bx + frac * bw;
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(cx, by + 5, car.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `13px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('RACE PROGRESS', W / 2, by + 26);

    // Bottom-right: controls reminder.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `13px ${BODY}`;
    ctx.fillText('Arrows / WASD drive · Space brake · P pause · M mute', W - 16, H - 18);

    // Centre messages.
    if (view.screen === 'countdown') {
      const lit = view.countdownLit;
      for (let i = 0; i < 3; i++) {
        const cx = W / 2 - 66 + i * 66;
        const cy = 190;
        ctx.fillStyle = 'rgba(16,14,22,0.72)';
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i < lit ? '#ff2e2e' : 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, 19, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = `22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GET READY…', W / 2, 250);
    }
    if (view.goFlash > 0) {
      ctx.globalAlpha = Math.min(1, view.goFlash);
      ctx.fillStyle = '#ffd23e';
      ctx.font = `64px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GO!', W / 2, 250);
      ctx.globalAlpha = 1;
    }
    if (view.wrongWay) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = `30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ WRONG WAY', W / 2, 300);
    }
    if (view.screen === 'paused') {
      ctx.fillStyle = 'rgba(10,8,16,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2 - 8);
      ctx.font = `18px ${BODY}`;
      ctx.fillText('Press P to resume · R to restart', W / 2, H / 2 + 28);
    }
  }

  function drawTitle(view) {
    ctx.fillStyle = 'rgba(12,8,18,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `30px ${FONT}`;
    ctx.fillText('★ SUNSET RIDGE ★', W / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = `76px ${FONT}`;
    ctx.fillText('GRAND PRIX', W / 2, 248);
    ctx.font = `20px ${BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('5 laps · 4 cars · gold boost pads · one sunset circuit', W / 2, 292);
    ctx.font = `17px ${BODY}`;
    ctx.fillText('Arrows / WASD to drive · Space to brake · Mouse steers too', W / 2, 330);
    ctx.fillText('Beat Mara, Juno and Vex — first across the line wins.', W / 2, 358);
    const pulse = 0.65 + 0.35 * Math.sin(view.demoTime * 3.2);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd23e';
    ctx.font = `26px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO RACE', W / 2, 430);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `14px ${BODY}`;
    ctx.fillText('An original game — no network, no downloads, just the track.', W / 2, H - 24);
  }

  function drawFinish(view) {
    ctx.fillStyle = 'rgba(12,8,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    const order = view.order;
    const p = view.player;
    const pos = order.indexOf(p) + 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `52px ${FONT}`;
    ctx.fillText(pos === 1 ? '🏆 YOU WIN!' : `FINISH — P${pos}`, W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = `19px ${BODY}`;
    ctx.fillText(`Race time ${fmtTime(view.elapsed)}   ·   Best lap ${p.bestLap ? fmtTime(p.bestLap) : '—'}`, W / 2, 190);
    // Results table.
    const tw = 520;
    const tx = W / 2 - tw / 2;
    let ty = 226;
    panel(tx, ty, tw, 46 + order.length * 44);
    ctx.font = `18px ${FONT}`;
    order.forEach((car, i) => {
      const y = ty + 34 + i * 44;
      ctx.textAlign = 'left';
      ctx.fillStyle = car.def.color;
      ctx.fillText(`P${i + 1}`, tx + 22, y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(car.name + (car.isPlayer ? '  (YOU)' : ''), tx + 78, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(car.finished ? fmtTime(car.finishTime) : 'DNF', tx + tw - 22, y);
      if (i < order.length - 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(tx + 16, y + 12);
        ctx.lineTo(tx + tw - 16, y + 12);
        ctx.stroke();
      }
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `22px ${FONT}`;
    const pulse = 0.65 + 0.35 * Math.sin(view.demoTime * 3.2);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS R TO RACE AGAIN', W / 2, ty + 46 + order.length * 44 + 44);
    ctx.globalAlpha = 1;
  }

  function draw(view) {
    const cam = view.camera;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    // Camera transform: world -> screen.
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    drawGround(cam);
    drawTrack();
    drawDecorations();
    drawSkids(view.skidMarks);
    for (const car of view.cars) drawCar(car);
    drawParticles(view.particles);
    ctx.restore();
    if (view.screen === 'title') drawTitle(view);
    else {
      drawHUD(view);
      if (view.screen === 'finished') drawFinish(view);
    }
  }

  return { draw, mini };
}

export function fmtTime(t) {
  if (t === null || t === undefined || Number.isNaN(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

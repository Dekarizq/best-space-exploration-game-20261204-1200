// Canvas rendering for Astral Cartographer: parallax starfield, nebulae, planets
// with rings and atmospheres, stations, gates, pirates, the ship, particles, the
// HUD (resources, fuel/hull, objective, minimap, discovery log) and the title /
// pause / game-over / victory screens.
import { makeRng, clamp, fmt } from './random.js';

const stars = [];
{
  const rng = makeRng('astral-cartographer-starfield');
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng.range(-2600, 2600), y: rng.range(-2600, 2600),
      r: rng.range(0.6, 2.2), a: rng.range(0.25, 1), tw: rng.range(0, Math.PI * 2),
    });
  }
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6, 12, 28, ${alpha})`;
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 4); ctx.fill();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.r * 0.7, 0, 0, p.r * 1.55);
  glow.addColorStop(0, p.atmo + '55');
  glow.addColorStop(1, p.atmo + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, p.r * 1.55, 0, Math.PI * 2); ctx.fill();
  if (p.ring) {
    ctx.strokeStyle = p.ringColor;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = p.r * 0.14;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.7, p.r * 0.5, -0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const g = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.35, p.r * 0.1, 0, 0, p.r);
  g.addColorStop(0, lighten(p.color));
  g.addColorStop(0.6, p.color);
  g.addColorStop(1, '#0a0d18');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
  // Surface bands for gas giants, craters for rocky worlds.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  if (p.kind === 'gas') {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, i * p.r * 0.32, p.r * 0.92, p.r * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + p.r;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * p.r * 0.45, Math.sin(a) * p.r * 0.4, p.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Scanned marker.
  if (p.scanned) {
    ctx.strokeStyle = '#8affd1';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#8affd1';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', 0, -p.r - 16);
  } else {
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, 0, -p.r - 12);
  }
  ctx.restore();
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

function drawAnomaly(ctx, a, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + a.pulse);
  ctx.save();
  ctx.translate(a.x, a.y);
  const col = a.kind === 'vault' ? '#ffd27a' : a.kind === 'wreck' ? '#ffb08a' : a.kind === 'energy' ? '#8affd1' : '#c9b8ff';
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, a.r * (1.6 + 0.4 * pulse));
  glow.addColorStop(0, col + 'aa');
  glow.addColorStop(1, col + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, a.r * 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5 + 0.5 * pulse;
  ctx.beginPath(); ctx.arc(0, 0, a.r * (0.8 + 0.25 * pulse), 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = col;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(a.kind === 'vault' ? '◆' : a.kind === 'wreck' ? '✚' : a.kind === 'energy' ? '✦' : '?', 0, 1);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(a.scanned ? '✓ ' + a.name : a.name, 0, -a.r - 14);
  ctx.restore();
}

function drawShip(ctx, ship, time, thrusting) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Soft glow so the ship always reads against dark space.
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  glow.addColorStop(0, 'rgba(120, 200, 255, 0.22)');
  glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(ship.angle);
  ctx.scale(1.25, 1.25);
  if (thrusting) {
    const fl = 16 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, '#ffd27a');
    fg.addColorStop(0.5, '#ff7a3c');
    fg.addColorStop(1, 'rgba(255,122,60,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-12 - fl, 0); ctx.lineTo(-12, 5); ctx.closePath(); ctx.fill();
  }
  // Hull.
  ctx.fillStyle = '#dfe9ff';
  ctx.strokeStyle = '#5f7fb8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-6, 0); ctx.lineTo(-10, 11); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Cockpit + stripe.
  ctx.fillStyle = '#37c8ff';
  ctx.beginPath(); ctx.arc(6, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9d3c';
  ctx.fillRect(-8, -2, 8, 4);
  ctx.restore();
  // Shield ring when upgraded.
  if (ship.shieldUp) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.strokeStyle = 'rgba(120,200,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawMinimap(ctx, S, x, y, size) {
  const sys = S.world.systems[S.systemIndex];
  panel(ctx, x, y, size, size, 0.6);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  const scale = size / (sys.size + 400);
  const cx = x + size / 2, cy = y + size / 2;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale;
  ctx.fillStyle = sys.starColor;
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  for (const p of sys.planets) {
    ctx.fillStyle = p.scanned ? '#8affd1' : p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.scanned ? 3 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const a of sys.anomalies) {
    ctx.fillStyle = a.kind === 'vault' ? '#ffd27a' : '#c9b8ff';
    ctx.beginPath(); ctx.arc(px(a.x), py(a.y), 2.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const g of sys.gates) {
    ctx.strokeStyle = '#7fb7ff';
    ctx.beginPath(); ctx.arc(px(g.x), py(g.y), 4, 0, Math.PI * 2); ctx.stroke();
  }
  for (const st of sys.stations) {
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(px(st.x) - 2, py(st.y) - 2, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(S.ship.x), py(S.ship.y), 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(sys.name, x + 2, y - 6);
}

function drawHud(ctx, S, W, H) {
  const ship = S.ship;
  // Top-left: resources.
  panel(ctx, 12, 12, 250, 108);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('◈ ' + fmt(S.credits) + ' credits', 24, 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('He-3 fuel ore  ' + fmt(S.helium), 24, 54);
  ctx.fillStyle = '#c9d6e8';
  ctx.fillText('Ferrite  ' + fmt(S.ferrite), 24, 72);
  ctx.fillStyle = '#b8ff9d';
  ctx.fillText('Xenocrystals  ' + fmt(S.xeno), 24, 90);
  ctx.fillStyle = '#9db8d8';
  ctx.fillText('Upgrades: ENG ' + S.up.engine + '  SHD ' + S.up.shield + '  SCN ' + S.up.scanner, 24, 108);

  // Top-center: system + objective.
  const sys = S.world.systems[S.systemIndex];
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sys.name + '  ·  System ' + (S.systemIndex + 1) + ' of 5', W / 2, 30);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = S.charted >= 12 ? '#8affd1' : '#ffd27a';
  const obj = S.vaultFound
    ? 'Aurora Vault found — chart complete!'
    : S.charted >= 12
      ? 'All 12 targets charted — find the Aurora Vault in Aurora Terminus!'
      : 'Objective: chart ' + S.charted + ' / 12 survey targets';
  ctx.fillText(obj, W / 2, 52);
  ctx.fillStyle = '#9db8d8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('⏱ ' + S.clock + '   ·   Hull ' + Math.ceil(ship.hull) + '%   ·   Fuel ' + Math.ceil(ship.fuel) + '%', W / 2, 72);

  // Fuel + hull bars, top-right (left of minimap).
  bar(ctx, W - 300, 12, 170, 18, ship.fuel / 100, '#ffb03c', 'FUEL');
  bar(ctx, W - 300, 36, 170, 18, ship.hull / 100, ship.hull < 30 ? '#ff5a5a' : '#37c8ff', 'HULL');
  ctx.fillStyle = '#9db8d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Scanner ' + Math.round(S.scanRange) + 'u', W - 300, 68);

  // Minimap bottom-right.
  drawMinimap(ctx, S, W - 172, H - 172, 160);

  // Discovery log, bottom-left.
  const logH = 24 + S.log.length * 18;
  panel(ctx, 12, H - 12 - logH, 430, logH);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('✦ DISCOVERY LOG', 24, H - 12 - logH + 17);
  ctx.font = '12px system-ui, sans-serif';
  S.log.slice(-6).forEach((line, i) => {
    ctx.fillStyle = i === S.log.length - 1 ? '#ffffff' : '#b8c8e0';
    ctx.fillText(line, 24, H - 12 - logH + 38 + i * 18);
  });

  // Hint / message line, bottom-center.
  if (S.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(S.message, W / 2, H - 24);
  }
  if (S.hint) {
    ctx.textAlign = 'center';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9db8d8';
    ctx.fillText(S.hint, W / 2, H - 44);
  }

  // Scan progress ring around the ship is drawn in world space; here show a bar.
  if (S.scan.active) {
    const w = 220;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#8affd1';
    ctx.fillText('SCANNING ' + S.scan.targetName + '…', W / 2, H - 84);
    bar(ctx, W / 2 - w / 2, H - 76, w, 10, S.scan.progress, '#8affd1', '');
  }

  // Dock panel.
  if (S.nearStation) {
    const st = S.nearStation;
    panel(ctx, W / 2 - 210, H - 210, 420, 96);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓ DOCKED — ' + st.name, W / 2, H - 186);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('[1] Refuel 20cr  ·  [2] Repair hull 25cr', W / 2, H - 164);
    ctx.fillText('[3] Engine +1 (60cr)  ·  [4] Shield +1 (70cr)  ·  [5] Scanner +1 (50cr)', W / 2, H - 144);
    ctx.fillStyle = '#9db8d8';
    ctx.fillText('Fly away to undock. Pirates cannot reach you here.', W / 2, H - 124);
  }
}

function centerText(ctx, lines, W, H) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((l) => {
    ctx.font = l.font;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, W / 2, l.y);
  });
}

function drawTitle(ctx, S, W, H) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  centerText(ctx, [
    { font: 'bold 54px system-ui, sans-serif', color: '#ffffff', text: 'ASTRAL', y: H / 2 - 130 },
    { font: 'bold 54px system-ui, sans-serif', color: '#7fb7ff', text: 'CARTOGRAPHER', y: H / 2 - 74 },
    { font: 'italic 18px system-ui, sans-serif', color: '#ffd27a', text: 'Chart five lost systems. Bring the map home.', y: H / 2 - 40 },
    { font: '15px system-ui, sans-serif', color: '#dbe7ff', text: 'Pilot the survey ship SV Lantern. Scan 12 planets and anomalies, mine asteroids,', y: H / 2 + 6 },
    { font: '15px system-ui, sans-serif', color: '#dbe7ff', text: 'dodge pirates and solar flares, and find the lost Aurora Vault in the final system.', y: H / 2 + 28 },
    { font: 'bold 15px system-ui, sans-serif', color: '#8affd1', text: 'CLICK or press ENTER to launch', y: H / 2 + 72 },
    { font: '13px system-ui, sans-serif', color: '#9db8d8', text: 'WASD / arrows — thrust    ·    Click — autopilot waypoint    ·    E / Space — scan', y: H / 2 + 104 },
    { font: '13px system-ui, sans-serif', color: '#9db8d8', text: 'F — mining laser    ·    Fly into a jump gate to change systems    ·    P pause  ·  R restart  ·  M mute', y: H / 2 + 124 },
  ], W, H);
}

function drawEnd(ctx, S, W, H, won) {
  ctx.fillStyle = won ? 'rgba(6, 26, 16, 0.72)' : 'rgba(26, 6, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const stats = [
    'Survey targets charted: ' + S.charted + ' / 12',
    'Discoveries logged: ' + S.stats.scanned,
    'Asteroids mined: ' + S.stats.mined + '   ·   Pirates destroyed: ' + S.stats.kills,
    'Systems jumped: ' + S.stats.jumps + '   ·   Mission time: ' + S.clock,
    'Final credits: ' + fmt(S.credits) + '   ·   Xenocrystals: ' + fmt(S.xeno),
  ];
  centerText(ctx, [
    { font: 'bold 44px system-ui, sans-serif', color: won ? '#8affd1' : '#ff8a8a', text: won ? '★ THE MAP IS COMPLETE ★' : 'MISSION LOST', y: H / 2 - 120 },
    { font: '16px system-ui, sans-serif', color: '#dbe7ff', text: won ? 'The Aurora Vault is found and every lost system is charted. The Lantern comes home.' : S.deathReason || 'The SV Lantern is gone.', y: H / 2 - 84 },
    ...stats.map((t, i) => ({ font: '14px system-ui, sans-serif', color: '#eaf2ff', text: t, y: H / 2 - 44 + i * 24 })),
    { font: 'bold 15px system-ui, sans-serif', color: '#8affd1', text: 'Press R to fly again', y: H / 2 + 108 },
  ], W, H);
}

export function draw(ctx, S, W, H, time) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);

  const cam = S.camera;
  const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
  const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;

  // Parallax starfield.
  ctx.save();
  ctx.translate(W / 2 - cam.x * 0.25 + shakeX * 0.3, H / 2 - cam.y * 0.25 + shakeY * 0.3);
  for (const s of stars) {
    ctx.globalAlpha = Math.min(1, s.a * 1.25) * (0.7 + 0.3 * Math.sin(time * 1.5 + s.tw));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // World space.
  ctx.save();
  ctx.translate(W / 2 - cam.x + shakeX, H / 2 - cam.y + shakeY);
  const sys = S.world.systems[S.systemIndex];

  for (const n of sys.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color + 'cc');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
  }

  // Central star.
  const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, 320);
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.25, sys.starColor);
  sg.addColorStop(1, sys.starColor + '00');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(0, 0, 320, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.fill();

  // Solar flares.
  for (const f of sys.flares) {
    const p = 0.7 + 0.3 * Math.sin(time * 1.8 + f.phase);
    const fg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    fg.addColorStop(0, `rgba(255, 120, 40, ${0.28 * p})`);
    fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 150, 60, 0.5)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const p of sys.planets) drawPlanet(ctx, p, time);
  for (const a of sys.anomalies) drawAnomaly(ctx, a, time);

  // Jump gates.
  for (const g of sys.gates) {
    const swirl = 0.6 + 0.4 * Math.sin(time * 3 + g.x);
    ctx.strokeStyle = '#7fb7ff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5 + 0.4 * swirl;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 0.6, time, time + Math.PI * 1.4); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⤴ ' + g.label, g.x, g.y - g.r - 10);
  }

  // Stations.
  for (const st of sys.stations) {
    ctx.fillStyle = '#2a3550';
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(st.x - 22, st.y - 4, 44, 8);
    ctx.fillRect(st.x - 4, st.y - 22, 8, 44);
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓ ' + st.name, st.x, st.y - st.r - 10);
  }

  // Asteroids.
  for (const a of sys.asteroids) {
    if (a.mined) continue;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = a.ore === 'xeno' ? '#7fd8a0' : a.ore === 'helium' ? '#d8b878' : '#9aa5b8';
    ctx.strokeStyle = '#3a4258';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rr = a.r * (0.78 + 0.22 * Math.sin(i * 2.7 + a.rot));
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (a.hp < a.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(a.x - 16, a.y - a.r - 10, 32, 4);
      ctx.fillStyle = '#8affd1';
      ctx.fillRect(a.x - 16, a.y - a.r - 10, 32 * (a.hp / a.maxHp), 4);
    }
  }

  // Waypoint marker.
  if (S.waypoint) {
    ctx.strokeStyle = '#8affd1';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(S.waypoint.x, S.waypoint.y, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(S.waypoint.x - 8, S.waypoint.y); ctx.lineTo(S.waypoint.x + 8, S.waypoint.y);
    ctx.moveTo(S.waypoint.x, S.waypoint.y - 8); ctx.lineTo(S.waypoint.x, S.waypoint.y + 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(138,255,209,0.35)';
    ctx.beginPath(); ctx.moveTo(S.ship.x, S.ship.y); ctx.lineTo(S.waypoint.x, S.waypoint.y); ctx.stroke();
  }

  // Scan beam.
  if (S.scan.active && S.scan.target) {
    const t = S.scan.target;
    ctx.strokeStyle = 'rgba(138,255,209,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(S.ship.x, S.ship.y); ctx.lineTo(t.x, t.y); ctx.stroke();
    ctx.setLineDash([]);
    const pr = t.r + 14 + 6 * Math.sin(time * 6);
    ctx.beginPath(); ctx.arc(t.x, t.y, pr, 0, Math.PI * 2); ctx.stroke();
  }

  // Scanner range ring (faint).
  ctx.strokeStyle = 'rgba(120,180,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(S.ship.x, S.ship.y, S.scanRange, 0, Math.PI * 2); ctx.stroke();

  // Pirates.
  for (const p of S.pirates) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ff6a6a';
    ctx.strokeStyle = '#7a1f1f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(p.x - 14, p.y - 22, 28, 4);
    ctx.fillStyle = '#ff6a6a';
    ctx.fillRect(p.x - 14, p.y - 22, 28 * (p.hp / p.maxHp), 4);
  }

  // Projectiles.
  for (const pr of S.projectiles) {
    ctx.fillStyle = pr.friendly ? '#8affd1' : '#ff8a5a';
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.friendly ? 4 : 5, 0, Math.PI * 2); ctx.fill();
  }

  // Laser beam flash.
  if (S.laserFlash > 0 && S.laserTarget) {
    ctx.strokeStyle = `rgba(255, 220, 120, ${S.laserFlash})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(S.ship.x, S.ship.y); ctx.lineTo(S.laserTarget.x, S.laserTarget.y); ctx.stroke();
  }

  // Particles.
  for (const pt of S.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawShip(ctx, S.ship, time, S.thrusting || S.stagedThrust);

  // World border.
  ctx.strokeStyle = 'rgba(120,180,255,0.25)';
  ctx.setLineDash([12, 12]);
  ctx.strokeRect(-sys.half, -sys.half, sys.size, sys.size);
  ctx.setLineDash([]);
  ctx.restore();

  // HUD + screens on top.
  if (S.mode === 'playing' || S.mode === 'paused') drawHud(ctx, S, W, H);
  if (S.mode === 'title') drawTitle(ctx, S, W, H);
  if (S.mode === 'paused') {
    ctx.fillStyle = 'rgba(3,6,16,0.6)';
    ctx.fillRect(0, 0, W, H);
    centerText(ctx, [
      { font: 'bold 40px system-ui, sans-serif', color: '#ffffff', text: 'PAUSED', y: H / 2 - 20 },
      { font: '15px system-ui, sans-serif', color: '#dbe7ff', text: 'Press P to resume · R to restart', y: H / 2 + 16 },
    ], W, H);
  }
  if (S.mode === 'gameover') drawEnd(ctx, S, W, H, false);
  if (S.mode === 'victory') drawEnd(ctx, S, W, H, true);
}

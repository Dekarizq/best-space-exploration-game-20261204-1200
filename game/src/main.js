// Astral Cartographer — bootstrap, game loop, physics, scanning, mining, pirates,
// docking, jumping, and the title / playing / paused / game-over / victory state
// machine. A 2D canvas top-down space exploration game, no libraries, no network.
import { buildWorld, clampToSystem } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';
import { chooseCheaperRoute } from './route.js';
import { clamp, dist, angleTo, fmt } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '1';
const shot = params.get('shot') || '';

const input = createInput(canvas);
const audio = createAudio();

let W = 0, H = 0;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function spawnPirates(S) {
  const sys = S.world.systems[S.systemIndex];
  S.pirates = [];
  for (let i = 0; i < sys.pirateCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 900 + Math.random() * 700;
    S.pirates.push({
      x: S.ship.x + Math.cos(a) * d,
      y: S.ship.y + Math.sin(a) * d,
      vx: 0, vy: 0,
      angle: 0, hp: 3, maxHp: 3,
      shootCd: 1 + Math.random(),
      hitCd: 0,
    });
  }
}

function createState(seedText) {
  const world = buildWorld(seedText);
  const sys0 = world.systems[0];
  const home = sys0.planets[0];
  const S = {
    mode: 'title',
    world,
    systemIndex: 0,
    ship: {
      x: home.x + home.r + 220, y: home.y + 40,
      vx: 0, vy: 0, angle: angleTo(home.x + home.r + 220, home.y + 40, home.x, home.y),
      hull: 100, fuel: 100, shieldUp: false,
    },
    credits: 120, helium: 10, ferrite: 6, xeno: 0,
    up: { engine: 0, shield: 0, scanner: 0 },
    charted: 0, vaultFound: false,
    log: [
      'SV Lantern launched from Wayfarer Rest.',
      'Objective: chart 12 survey targets across 5 systems.',
      'Fly to the ringed planet ahead and press E to scan it.',
    ],
    particles: [], projectiles: [], pirates: [],
    waypoint: null,
    scan: { active: false, target: null, targetName: '', progress: 0 },
    laserFlash: 0, laserTarget: null, laserCd: 0,
    camera: { x: 0, y: 0, shake: 0 },
    elapsed: 0, clock: '00:00',
    message: '', hint: 'WASD thrust · Click waypoint · E scan · F laser · P pause',
    nearStation: null,
    thrusting: false,
    stagedThrust: false,
    stats: { scanned: 0, mined: 0, kills: 0, jumps: 0 },
    deathReason: '',
    collideCd: 0,
    flareWarnCd: 0,
    time: 0,
  };
  S.camera.x = S.ship.x;
  S.camera.y = S.ship.y;
  S.scanRange = 420;
  return S;
}

let S = createState(seed);

function addLog(S, line) {
  S.log.push(line);
  if (S.log.length > 40) S.log.shift();
  if (statusEl) statusEl.textContent = line;
}

function burst(S, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 120) * (0.3 + Math.random() * 0.7);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, maxLife: 1,
      size: 1.5 + Math.random() * 2.5, color,
    });
  }
}

function nearestScannable(S) {
  const sys = S.world.systems[S.systemIndex];
  let best = null, bestD = Infinity;
  const consider = (t) => {
    if (t.scanned) return;
    const d = dist(S.ship.x, S.ship.y, t.x, t.y);
    if (d < S.scanRange && d < bestD) { best = t; bestD = d; }
  };
  sys.planets.forEach(consider);
  sys.anomalies.forEach(consider);
  return best;
}

function finishScan(S) {
  const t = S.scan.target;
  if (!t) return;
  t.scanned = true;
  S.stats.scanned++;
  const isVault = t.id === 'vault';
  if (isVault) {
    S.vaultFound = true;
    S.credits += 150;
    addLog(S, '◆ THE AURORA VAULT FOUND — the lost relic is real! (+150cr)');
    audio.scanDone();
    burst(S, t.x, t.y, '#ffd27a', 40, 200);
  } else if (t.survey) {
    S.charted++;
    S.credits += 30;
    addLog(S, '✓ Charted ' + t.name + ' — ' + (t.desc || 'anomaly mapped') + ' (+30cr).');
    audio.scanDone();
    burst(S, t.x, t.y, '#8affd1', 24, 140);
  }
  S.scan.active = false;
  S.scan.target = null;
  checkVictory(S);
}

function checkVictory(S) {
  if (S.mode !== 'playing') return;
  if (S.charted >= 12 && S.vaultFound) {
    S.mode = 'victory';
    audio.victory();
    addLog(S, '★ Map complete — the Aurora Vault is home. Victory!');
  }
}

function gameOver(S, reason) {
  if (S.mode !== 'playing') return;
  S.mode = 'gameover';
  S.deathReason = reason;
  audio.alarm();
  burst(S, S.ship.x, S.ship.y, '#ff6a6a', 50, 260);
}

function jumpTo(S, targetIndex) {
  const from = S.world.systems[S.systemIndex].name;
  S.systemIndex = targetIndex;
  const sys = S.world.systems[targetIndex];
  // Arrive near the gate that leads back.
  const back = sys.gates.find((g) => g.target !== targetIndex) || sys.gates[0];
  if (back) {
    S.ship.x = back.x + 180;
    S.ship.y = back.y + 60;
  } else {
    S.ship.x = 400; S.ship.y = 0;
  }
  S.ship.vx = 0; S.ship.vy = 0;
  S.waypoint = null;
  S.scan.active = false; S.scan.target = null;
  S.stats.jumps++;
  S.camera.x = S.ship.x; S.camera.y = S.ship.y;
  spawnPirates(S);
  audio.jump();
  addLog(S, '⤴ Jumped to ' + sys.name + ' (from ' + from + ').');
  S.message = 'Welcome to ' + sys.name + ' — ' + sys.pirateCount + ' pirate signatures detected.';
  checkVictory(S);
}

function tryDockPurchase(S, key) {
  const cost = { 1: 20, 2: 25, 3: 60, 4: 70, 5: 50 };
  if (!cost[key]) return;
  if (S.credits < cost[key]) { S.message = 'Not enough credits for that.'; return; }
  if (key === '1') {
    if (S.ship.fuel >= 100) { S.message = 'Fuel tanks already full.'; return; }
    S.credits -= 20; S.ship.fuel = 100; S.message = 'Refuelled to 100%.';
  } else if (key === '2') {
    if (S.ship.hull >= 100) { S.message = 'Hull already at full integrity.'; return; }
    S.credits -= 25; S.ship.hull = 100; S.message = 'Hull repaired to 100%.';
  } else if (key === '3') {
    if (S.up.engine >= 3) { S.message = 'Engine already maxed.'; return; }
    S.credits -= 60; S.up.engine++; S.message = 'Engine upgraded to level ' + S.up.engine + '.';
  } else if (key === '4') {
    if (S.up.shield >= 3) { S.message = 'Shields already maxed.'; return; }
    S.credits -= 70; S.up.shield++; S.ship.shieldUp = true; S.message = 'Shield upgraded to level ' + S.up.shield + '.';
  } else if (key === '5') {
    if (S.up.scanner >= 3) { S.message = 'Scanner already maxed.'; return; }
    S.credits -= 50; S.up.scanner++; S.scanRange = 420 + 90 * S.up.scanner; S.message = 'Scanner range now ' + S.scanRange + 'u.';
  }
  audio.dock();
}

function fireLaser(S) {
  if (S.laserCd > 0) return;
  S.laserCd = 0.35;
  audio.laser();
  // Prefer the nearest pirate in range, else the nearest asteroid.
  let target = null, bestD = 470;
  for (const p of S.pirates) {
    const d = dist(S.ship.x, S.ship.y, p.x, p.y);
    if (d < bestD) { bestD = d; target = { x: p.x, y: p.y, pirate: p }; }
  }
  if (!target) {
    const sys = S.world.systems[S.systemIndex];
    for (const a of sys.asteroids) {
      if (a.mined) continue;
      const d = dist(S.ship.x, S.ship.y, a.x, a.y);
      if (d < bestD) { bestD = d; target = { x: a.x, y: a.y, rock: a }; }
    }
  }
  if (!target) { S.laserFlash = 0.12; S.laserTarget = { x: S.ship.x + Math.cos(S.ship.angle) * 300, y: S.ship.y + Math.sin(S.ship.angle) * 300 }; return; }
  S.laserFlash = 0.18;
  S.laserTarget = { x: target.x, y: target.y };
  burst(S, target.x, target.y, '#ffd27a', 6, 90);
  if (target.pirate) {
    target.pirate.hp -= 1;
    if (target.pirate.hp <= 0) {
      S.pirates = S.pirates.filter((p) => p !== target.pirate);
      S.stats.kills++;
      S.credits += 40;
      S.xeno += 1;
      addLog(S, '☠ Pirate drone destroyed (+40cr, +1 Xenocrystal).');
      burst(S, target.x, target.y, '#ff6a6a', 26, 200);
      audio.hit();
    }
  } else if (target.rock) {
    target.rock.hp -= 1;
    if (target.rock.hp <= 0) {
      target.rock.mined = true;
      S.stats.mined++;
      if (target.rock.ore === 'helium') { S.helium += 6; S.credits += 5; addLog(S, '⛏ Mined Helium-3 +6 (+5cr).'); }
      else if (target.rock.ore === 'xeno') { S.xeno += 2; S.credits += 10; addLog(S, '⛏ Mined Xenocrystals +2 (+10cr).'); }
      else { S.ferrite += 8; S.credits += 5; addLog(S, '⛏ Mined Ferrite +8 (+5cr).'); }
      burst(S, target.x, target.y, '#c9d6e8', 20, 160);
      audio.pickup();
    }
  }
}

function damageShip(S, amount, what) {
  const reduced = amount * (1 - 0.18 * S.up.shield);
  S.ship.hull -= reduced;
  S.camera.shake = Math.min(14, S.camera.shake + 6);
  if (S.ship.hull <= 0) {
    S.ship.hull = 0;
    gameOver(S, what || 'The SV Lantern broke apart.');
  }
}

function update(S, dt) {
  S.time += dt;
  S.elapsed += dt;
  const mins = Math.floor(S.elapsed / 60);
  const secs = Math.floor(S.elapsed % 60);
  S.clock = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  S.camera.shake = Math.max(0, S.camera.shake - dt * 30);
  S.laserFlash = Math.max(0, S.laserFlash - dt);
  S.laserCd = Math.max(0, S.laserCd - dt);
  S.collideCd = Math.max(0, S.collideCd - dt);
  S.flareWarnCd = Math.max(0, S.flareWarnCd - dt);

  const ship = S.ship;
  const sys = S.world.systems[S.systemIndex];

  // --- Input: thrust ---
  let thrustX = 0, thrustY = 0;
  if (input.held('w', 'arrowup')) thrustY -= 1;
  if (input.held('s', 'arrowdown')) thrustY += 1;
  if (input.held('a', 'arrowleft')) thrustX -= 1;
  if (input.held('d', 'arrowright')) thrustX += 1;
  S.thrusting = false;
  if ((thrustX || thrustY) && ship.fuel > 0) {
    const len = Math.hypot(thrustX, thrustY);
    const accel = 300 * (1 + 0.25 * S.up.engine);
    ship.vx += (thrustX / len) * accel * dt;
    ship.vy += (thrustY / len) * accel * dt;
    ship.angle = Math.atan2(thrustY, thrustX);
    ship.fuel = Math.max(0, ship.fuel - 0.8 * dt);
    S.thrusting = true;
    if (Math.random() < 0.5) {
      S.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
        vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        life: 0.4, maxLife: 0.4, size: 2, color: '#ff9d3c',
      });
    }
    if (Math.random() < 0.06) audio.thrust();
  } else if (S.waypoint && ship.fuel > 0) {
    // Autopilot: steer toward the clicked waypoint.
    const d = dist(ship.x, ship.y, S.waypoint.x, S.waypoint.y);
    if (d < 42) {
      S.waypoint = null;
    } else {
      const a = angleTo(ship.x, ship.y, S.waypoint.x, S.waypoint.y);
      const accel = 260 * (1 + 0.25 * S.up.engine);
      ship.vx += Math.cos(a) * accel * dt;
      ship.vy += Math.sin(a) * accel * dt;
      ship.angle = a;
      ship.fuel = Math.max(0, ship.fuel - 0.7 * dt);
      S.thrusting = true;
    }
  }

  // Drag + speed cap.
  const drag = Math.pow(0.55, dt);
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 360 * (1 + 0.12 * S.up.engine);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const clamped = clampToSystem(sys, ship.x, ship.y);
  ship.x = clamped.x; ship.y = clamped.y;

  // Fuel exhaustion: refine helium, else stranded.
  if (ship.fuel <= 0) {
    if (S.helium >= 5) {
      S.helium -= 5;
      ship.fuel = 25;
      addLog(S, '⚠ Fuel empty — refined 5 Helium-3 into 25 fuel. Find more ore!');
      audio.alarm();
    } else if (!S.nearStation) {
      gameOver(S, 'Stranded: fuel exhausted far from any station.');
      return;
    }
  }

  // --- Mouse waypoint: price the route first, then commit to it. ---
  if (input.mouse.clicked) {
    audio.unlock();
    const wx = S.camera.x + (input.mouse.clickX - W / 2);
    const wy = S.camera.y + (input.mouse.clickY - H / 2);
    S.waypoint = { x: wx, y: wy };
    const station = sys.stations[0];
    const choice = station
      ? chooseCheaperRoute(S.ship, S.waypoint, station)
      : null;
    S.message = choice && choice.route === 'via-station'
      ? 'Autopilot waypoint set — via ' + station.name + ' saves ' + choice.saved + ' fuel (+' + choice.extraTime + 's).'
      : 'Autopilot waypoint set — direct burn costs ' + (choice ? choice.directCost : '?') + ' fuel.';
  }

  // --- Scan ---
  if (input.wasPressed('e', ' ') && !S.scan.active) {
    const t = nearestScannable(S);
    if (t) {
      S.scan.active = true;
      S.scan.target = t;
      S.scan.targetName = t.name;
      S.scan.progress = 0;
      audio.scan();
      S.message = 'Scanning ' + t.name + '… hold position.';
    } else {
      S.message = 'Nothing scannable in range — fly closer to a planet or anomaly.';
    }
  }
  if (S.scan.active && S.scan.target) {
    const t = S.scan.target;
    const d = dist(ship.x, ship.y, t.x, t.y);
    if (d > S.scanRange + 60) {
      S.scan.active = false; S.scan.target = null;
      S.message = 'Scan lost — moved out of range.';
    } else {
      S.scan.progress += dt / 1.4;
      if (S.scan.progress >= 1) finishScan(S);
    }
  }

  // --- Laser ---
  if (input.wasPressed('f')) fireLaser(S);
  if (input.mouse.down && S.laserCd <= 0) {
    // Hold mouse to keep firing at the nearest target.
    fireLaser(S);
  }

  // --- Asteroid collisions ---
  for (const a of sys.asteroids) {
    if (a.mined) continue;
    a.rot += a.vr * dt;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + 16) {
      // Push the ship out and damage it (with a short cooldown).
      const push = angleTo(a.x, a.y, ship.x, ship.y);
      ship.x = a.x + Math.cos(push) * (a.r + 17);
      ship.y = a.y + Math.sin(push) * (a.r + 17);
      ship.vx = Math.cos(push) * 120;
      ship.vy = Math.sin(push) * 120;
      if (S.collideCd <= 0) {
        S.collideCd = 0.8;
        damageShip(S, 7, 'Hull shattered on an asteroid.');
        audio.hit();
        burst(S, ship.x, ship.y, '#ff8a5a', 12, 140);
      }
    }
  }

  // --- Planet gravity nudge + star danger ---
  const sd = dist(ship.x, ship.y, 0, 0);
  if (sd < 130) {
    const push = angleTo(0, 0, ship.x, ship.y);
    ship.x = Math.cos(push) * 130;
    ship.y = Math.sin(push) * 130;
    damageShip(S, 3 * dt * 10, 'Burned up in the star.');
  }
  for (const p of sys.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.r + 18) {
      const push = angleTo(p.x, p.y, ship.x, ship.y);
      ship.x = p.x + Math.cos(push) * (p.r + 19);
      ship.y = p.y + Math.sin(push) * (p.r + 19);
      ship.vx *= 0.9; ship.vy *= 0.9;
    }
  }

  // --- Solar flares ---
  for (const f of sys.flares) {
    if (dist(ship.x, ship.y, f.x, f.y) < f.r) {
      damageShip(S, 4 * dt, 'Caught in a solar flare.');
      if (S.flareWarnCd <= 0) {
        S.flareWarnCd = 3;
        S.message = '⚠ Solar flare! Get clear of the orange zone.';
        audio.alarm();
      }
    }
  }

  // --- Stations ---
  S.nearStation = null;
  for (const st of sys.stations) {
    if (dist(ship.x, ship.y, st.x, st.y) < st.r + 70) {
      S.nearStation = st;
      // Gentle auto-refuel trickle while docked is not free: purchases only.
    }
  }
  if (S.nearStation) {
    for (const k of ['1', '2', '3', '4', '5']) {
      if (input.wasPressed(k)) tryDockPurchase(S, k);
    }
  }

  // --- Jump gates ---
  for (const g of sys.gates) {
    if (dist(ship.x, ship.y, g.x, g.y) < g.r) {
      jumpTo(S, g.target);
      return;
    }
  }

  // --- Pirates ---
  for (const p of S.pirates) {
    const d = dist(p.x, p.y, ship.x, ship.y);
    p.hitCd = Math.max(0, p.hitCd - dt);
    if (d < 760) {
      const a = angleTo(p.x, p.y, ship.x, ship.y);
      p.angle = a;
      p.vx += Math.cos(a) * 220 * dt;
      p.vy += Math.sin(a) * 220 * dt;
      const ps = Math.hypot(p.vx, p.vy);
      if (ps > 200) { p.vx = (p.vx / ps) * 200; p.vy = (p.vy / ps) * 200; }
      p.shootCd -= dt;
      if (d < 460 && p.shootCd <= 0) {
        p.shootCd = 1.9;
        S.projectiles.push({
          x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
          friendly: false, life: 2.2,
        });
        audio.laser();
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  // Pirate ramming.
  for (const p of S.pirates) {
    if (dist(p.x, p.y, ship.x, ship.y) < 26 && S.collideCd <= 0) {
      S.collideCd = 0.8;
      damageShip(S, 9, 'Rammed by a pirate drone.');
      audio.hit();
      burst(S, ship.x, ship.y, '#ff6a6a', 12, 140);
    }
  }

  // --- Projectiles ---
  for (const pr of S.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (!pr.friendly && dist(pr.x, pr.y, ship.x, ship.y) < 18) {
      pr.life = 0;
      damageShip(S, 8, 'Shot down by pirates.');
      audio.hit();
      burst(S, ship.x, ship.y, '#ff8a5a', 10, 120);
    }
  }
  S.projectiles = S.projectiles.filter((pr) => pr.life > 0);

  // --- Particles ---
  for (const pt of S.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  S.particles = S.particles.filter((pt) => pt.life > 0);

  // Camera follows the ship.
  S.camera.x += (ship.x - S.camera.x) * Math.min(1, dt * 5);
  S.camera.y += (ship.y - S.camera.y) * Math.min(1, dt * 5);

  // Tutorial hint fades after the first scan.
  if (S.stats.scanned >= 1) S.hint = 'Dock at stations (⚓) to refuel, repair and upgrade · Gates (⤴) jump systems';
}

function handleKeys(S) {
  if (input.wasPressed('m')) {
    const muted = audio.toggleMute();
    S.message = muted ? 'Sound muted.' : 'Sound on.';
  }
  if (S.mode === 'title') {
    if (input.wasPressed('enter', ' ') || input.mouse.clicked) {
      S.mode = 'playing';
      audio.unlock();
      audio.dock();
      S.message = 'Survey the ringed planet ahead — press E when in range.';
      spawnPirates(S);
    }
    return S;
  }
  if (S.mode === 'playing') {
    if (input.wasPressed('p', 'escape')) { S.mode = 'paused'; return S; }
    if (input.wasPressed('r')) return resetGame();
    return S;
  }
  if (S.mode === 'paused') {
    if (input.wasPressed('p', 'escape', 'enter')) S.mode = 'playing';
    if (input.wasPressed('r')) return resetGame();
    return S;
  }
  if (S.mode === 'gameover' || S.mode === 'victory') {
    if (input.wasPressed('r', 'enter', ' ')) return resetGame();
  }
  return S;
}

function resetGame() {
  const fresh = createState(seed);
  fresh.mode = 'playing';
  audio.unlock();
  addLog(fresh, 'SV Lantern relaunched — the map awaits.');
  return fresh;
}

if (shot) {
  applyShot(S, shot);
  if (shot === 'play' || shot === 'scan') {
    // Keep the staged scene stable: no pirates, no drift into danger.
    S.pirates = [];
  }
} else {
  spawnPirates(S);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  S = handleKeys(S);
  if (S.mode === 'playing') update(S, dt);
  else if (S.mode === 'title' || S.mode === 'victory' || S.mode === 'gameover') {
    S.time += dt;
    // Gentle camera drift on the title screen.
    if (S.mode === 'title') {
      S.camera.x += Math.sin(S.time * 0.1) * 0.15;
      S.camera.y += Math.cos(S.time * 0.08) * 0.15;
    }
  }
  draw(ctx, S, W, H, S.time);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

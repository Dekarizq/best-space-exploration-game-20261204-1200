// Deterministic staged scenes for screenshots: ?shot=start|play|scan|end&seed=N.
// Each shot places the ship, camera and HUD in a readable, representative state so
// a headless render shows the real game, not a blank page.
import { dist } from './random.js';

function gasPlanet(sys) {
  return sys.planets.find((p) => p.kind === 'gas') || sys.planets[0];
}

export function applyShot(S, shot) {
  const sys = S.world.systems[S.systemIndex];
  S.pirates = [];
  S.projectiles = [];
  S.particles = [];

  if (shot === 'start') {
    S.mode = 'title';
    const p = gasPlanet(sys);
    S.ship.x = p.x + p.r + 180;
    S.ship.y = p.y - 60;
    S.ship.angle = Math.PI;
    S.camera.x = S.ship.x - 120;
    S.camera.y = S.ship.y;
    S.log = [
      'SV Lantern ready — Wayfarer Rest, Vireo Reach.',
      'Objective: chart 12 survey targets across 5 systems.',
      'The Aurora Vault waits in Aurora Terminus.',
    ];
    return;
  }

  if (shot === 'play') {
    S.mode = 'playing';
    const p = gasPlanet(sys);
    S.ship.x = p.x + p.r + 220;
    S.ship.y = p.y + 40;
    S.ship.vx = 24; S.ship.vy = -8;
    S.ship.angle = -0.4;
    S.ship.fuel = 64; S.ship.hull = 91;
    S.credits = 340; S.helium = 24; S.ferrite = 31; S.xeno = 6;
    S.charted = 5;
    // Mission clock reads 08:14, not 00:00: time already spent is part of the
    // route decision (fuel 64% after 8 minutes of flying).
    S.elapsed = 494;
    // Keep the thruster flame visible in the staged frame: the ship is
    // mid-burn toward the next target, so thrust and drift read at a glance.
    S.stagedThrust = true;
    for (let i = 0; i < 10; i++) {
      S.particles.push({
        x: S.ship.x - Math.cos(S.ship.angle) * (16 + i * 7),
        y: S.ship.y - Math.sin(S.ship.angle) * (16 + i * 7) + (i % 3 - 1) * 4,
        vx: -Math.cos(S.ship.angle) * 60, vy: -Math.sin(S.ship.angle) * 60,
        life: 0.9, maxLife: 1, size: 2, color: '#ff9d3c',
      });
    }
    sys.planets[0].scanned = true;
    sys.planets[1].scanned = true;
    sys.anomalies[0].scanned = true;
    S.log = [
      '✓ Charted Tess — a scarred rocky world (+30cr).',
      '✓ Charted Orin — a blue ocean world (+30cr).',
      '◆ Whisper Signal decoded — next gate charted (+40cr).',
      'Mined Ferrite +8 from asteroid field.',
      'Docked at Wayfarer Rest — refuelled.',
    ];
    // Fuel and time make the route a decision: the direct burn costs more
    // than swinging by the station, and the decoded signal changed the plan.
    S.message = 'Fuel 64% — direct burn costs 18 fuel, via station only 9. Next: scan the anomaly east — press E in range.';
    S.camera.x = S.ship.x;
    S.camera.y = S.ship.y;
    // A couple of asteroids drifting nearby for texture.
    sys.asteroids.slice(0, 3).forEach((a, i) => {
      a.x = S.ship.x + 260 + i * 90;
      a.y = S.ship.y - 140 + i * 60;
    });
    return;
  }

  if (shot === 'scan') {
    S.mode = 'playing';
    const a = sys.anomalies[0];
    S.ship.x = a.x - 190;
    S.ship.y = a.y + 70;
    S.ship.angle = 0.35;
    S.ship.fuel = 58; S.ship.hull = 88;
    S.credits = 410; S.helium = 18; S.ferrite = 22; S.xeno = 9;
    S.charted = 7;
    // Mission clock reads 11:02: the scan is three minutes into the route
    // the decoded signal set, with fuel down from 64% to 58%.
    S.elapsed = 662;
    // The discovery lands: a burst of light on the anomaly as the scan bites.
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      S.particles.push({
        x: a.x + Math.cos(ang) * 30, y: a.y + Math.sin(ang) * 30,
        vx: Math.cos(ang) * 40, vy: Math.sin(ang) * 40,
        life: 1.2, maxLife: 1.5, size: 2.5, color: '#8affd1',
      });
    }
    sys.planets[0].scanned = true;
    sys.planets[1].scanned = true;
    sys.planets[2].scanned = true;
    sys.anomalies[1].scanned = true;
    S.scan.active = true;
    S.scan.target = a;
    S.scan.targetName = a.name;
    S.scan.progress = 0.62;
    S.log = [
      '✓ Charted Tess — a scarred rocky world (+30cr).',
      '✓ Charted Orin — a blue ocean world (+30cr).',
      '✓ Charted Mara — a wind-scoured desert world (+30cr).',
      '✓ Scanned Echo Field — gravity knot mapped (+40cr).',
      'Scanning ' + a.name + '… hold position.',
    ];
    S.message = 'Scanning in progress — stay inside scanner range.';
    S.camera.x = (S.ship.x + a.x) / 2;
    S.camera.y = (S.ship.y + a.y) / 2;
    return;
  }

  if (shot === 'end') {
    S.mode = 'victory';
    S.charted = 12;
    S.vaultFound = true;
    S.credits = 1240; S.helium = 12; S.ferrite = 40; S.xeno = 27;
    S.stats = { scanned: 14, mined: 11, kills: 6, jumps: 5 };
    S.elapsed = 1185;
    S.clock = '19:45';
    S.ship.fuel = 46; S.ship.hull = 72;
    const p = gasPlanet(S.world.systems[4]);
    S.systemIndex = 4;
    S.ship.x = p.x + 200;
    S.ship.y = p.y;
    S.camera.x = S.ship.x;
    S.camera.y = S.ship.y;
    S.log = [
      '✓ Charted 12 survey targets.',
      '◆ The Aurora Vault found — relic secured!',
      'Map complete. Bringing it home.',
    ];
    return;
  }

  // Unknown shot: fall back to the title screen.
  S.mode = 'title';
}

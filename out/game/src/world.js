// Star-map generation for Astral Cartographer. Five linked systems, all placed by a
// seeded RNG so a seed always rebuilds the same galaxy. Nothing here is random at
// play time: the world is fixed once built, and live things (pirates, shots) are
// spawned from it by main.js.
import { makeRng, clamp } from './random.js';

export const SYSTEM_NAMES = ['Vireo Reach', 'Kestrel Deep', 'The Pale March', 'Ember Hollow', 'Aurora Terminus'];
export const SYSTEM_COLORS = ['#ffd27a', '#9fd8ff', '#c9b8ff', '#ff9d7a', '#8affd1'];
const PLANET_NAMES = [
  'Tess', 'Orin', 'Mara', 'Keth', 'Solan', 'Vey', 'Rook', 'Ilya', 'Bram', 'Nia',
  'Corv', 'Sable', 'Yara', 'Dune', 'Pell', 'Ash', 'Wren', 'Hale', 'Frost', 'Juno',
];
const ANOMALY_NAMES = [
  'Whisper Signal', 'Dead Beacon', 'Ion Bloom', 'Gravity Knot', 'Frozen Light',
  'Echo Field', 'Void Choir', 'Star Shard', 'Sleeping Array', 'Hollow Pulse',
];
const ANOMALY_KINDS = ['signal', 'wreck', 'energy', 'gravity'];
const PLANET_KINDS = [
  { kind: 'rocky', colors: ['#b08968', '#8d6e63', '#a1887f'], desc: 'a scarred rocky world' },
  { kind: 'ocean', colors: ['#2e86c1', '#1a5276', '#2980b9'], desc: 'a blue ocean world' },
  { kind: 'desert', colors: ['#d4a373', '#c68a4b', '#e0a458'], desc: 'a wind-scoured desert world' },
  { kind: 'ice', colors: ['#aed6f1', '#d6eaf8', '#85c1e9'], desc: 'a frozen ice world' },
  { kind: 'gas', colors: ['#d9a05b', '#c98f4e', '#e8b06a'], desc: 'a banded gas giant' },
  { kind: 'jungle', colors: ['#2e7d32', '#43a047', '#66bb6a'], desc: 'a green jungle world' },
];

function farFrom(rng, placed, x, y, minGap) {
  for (const p of placed) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < minGap + (p.r || 0)) return false;
  }
  return true;
}

export function buildWorld(seedText) {
  const rng = makeRng(seedText);
  const systems = [];
  const usedNames = new Set();
  const pickName = (pool) => {
    const free = pool.filter((n) => !usedNames.has(n));
    const n = free.length ? free[Math.floor(rng.next() * free.length)] : pool[Math.floor(rng.next() * pool.length)] + '-' + rng.int(2, 99);
    usedNames.add(n);
    return n;
  };

  for (let si = 0; si < 5; si++) {
    const size = 4200;
    const half = size / 2;
    const starColor = SYSTEM_COLORS[si];
    const placed = [{ x: 0, y: 0, r: 260 }];
    const planets = [];
    const planetCount = 3;
    for (let i = 0; i < planetCount; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        const a = rng.angle();
        const d = rng.range(700, 1750);
        x = Math.cos(a) * d;
        y = Math.sin(a) * d;
        tries++;
      } while (!farFrom(rng, placed, x, y, 320) && tries < 60);
      const spec = rng.pick(PLANET_KINDS);
      const r = spec.kind === 'gas' ? rng.range(90, 130) : rng.range(42, 78);
      const planet = {
        id: `s${si}p${i}`,
        name: pickName(PLANET_NAMES),
        kind: spec.kind,
        desc: spec.desc,
        x, y, r,
        color: rng.pick(spec.colors),
        atmo: rng.pick(['#7fb7ff', '#ffd27a', '#b8ff9d', '#ff9d9d', '#d9b8ff']),
        ring: spec.kind === 'gas' || rng.chance(0.3),
        ringColor: rng.pick(['#e8d8a0', '#c9d6ff', '#ffb08a']),
        scanned: false,
        survey: true,
      };
      planets.push(planet);
      placed.push(planet);
    }

    const anomalies = [];
    for (let i = 0; i < 2; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        const a = rng.angle();
        const d = rng.range(500, 1850);
        x = Math.cos(a) * d;
        y = Math.sin(a) * d;
        tries++;
      } while (!farFrom(rng, placed, x, y, 260) && tries < 60);
      const an = {
        id: `s${si}a${i}`,
        name: pickName(ANOMALY_NAMES),
        kind: rng.pick(ANOMALY_KINDS),
        x, y, r: 34,
        scanned: false,
        survey: true,
        pulse: rng.range(0, Math.PI * 2),
      };
      anomalies.push(an);
      placed.push(an);
    }

    // Asteroid fields: 3 clusters of 10-14 rocks each.
    const asteroids = [];
    for (let f = 0; f < 3; f++) {
      let cx = 0, cy = 0, tries = 0;
      do {
        const a = rng.angle();
        const d = rng.range(600, 1700);
        cx = Math.cos(a) * d;
        cy = Math.sin(a) * d;
        tries++;
      } while (!farFrom(rng, placed, cx, cy, 220) && tries < 60);
      const n = rng.int(10, 14);
      for (let i = 0; i < n; i++) {
        const a = rng.angle();
        const d = rng.range(0, 260);
        asteroids.push({
          x: cx + Math.cos(a) * d,
          y: cy + Math.sin(a) * d,
          r: rng.range(14, 34),
          hp: 3,
          maxHp: 3,
          rot: rng.angle(),
          vr: rng.range(-0.4, 0.4),
          ore: rng.pick(['ferrite', 'helium', 'xeno']),
          mined: false,
        });
      }
    }

    // One station per system, parked near the star lane.
    let sx = 0, sy = 0, tries = 0;
    do {
      const a = rng.angle();
      const d = rng.range(420, 620);
      sx = Math.cos(a) * d;
      sy = Math.sin(a) * d;
      tries++;
    } while (!farFrom(rng, placed, sx, sy, 200) && tries < 60);
    const stations = [{
      name: si === 0 ? 'Wayfarer Rest' : pickName(['Hollow Dock', 'Lantern Post', 'Cinder Quay', 'Tide Station', 'Vigil Anchorage']),
      x: sx, y: sy, r: 46,
    }];
    placed.push(stations[0]);

    // Jump gates: forward link, plus a shortcut from system 1 to 3.
    const gates = [];
    if (si < 4) {
      const a = rng.angle();
      gates.push({ x: Math.cos(a) * 1900, y: Math.sin(a) * 1900, r: 70, target: si + 1, label: SYSTEM_NAMES[si + 1] });
    }
    if (si > 0) {
      const a = rng.angle();
      gates.push({ x: Math.cos(a + 2.1) * 1900, y: Math.sin(a + 2.1) * 1900, r: 70, target: si - 1, label: SYSTEM_NAMES[si - 1] });
    }
    if (si === 1) gates.push({ x: 1850, y: -400, r: 70, target: 3, label: SYSTEM_NAMES[3] + ' (shortcut)' });

    // Solar-flare zones: dangerous glowing patches, more of them deeper in.
    const flares = [];
    const flareCount = si === 0 ? 1 : rng.int(1, 3);
    for (let i = 0; i < flareCount; i++) {
      const a = rng.angle();
      const d = rng.range(900, 1700);
      flares.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: rng.range(150, 240), phase: rng.range(0, Math.PI * 2) });
    }

    // Nebula clouds for backdrop colour.
    const nebulae = [];
    for (let i = 0; i < 4; i++) {
      nebulae.push({
        x: rng.range(-1800, 1800), y: rng.range(-1800, 1800),
        r: rng.range(500, 900),
        color: rng.pick(['#24365e', '#3a2350', '#123f3a', '#4a2438', '#2c2a55']),
      });
    }

    systems.push({
      index: si,
      name: SYSTEM_NAMES[si],
      starColor,
      size,
      half,
      planets,
      anomalies,
      asteroids,
      stations,
      gates,
      flares,
      nebulae,
      pirateCount: si === 0 ? 0 : si === 1 ? 2 : si === 2 ? 3 : 4,
    });
  }

  // The Aurora Vault: a unique relic anomaly hidden in the last system.
  const last = systems[4];
  last.anomalies.push({
    id: 'vault',
    name: 'The Aurora Vault',
    kind: 'vault',
    x: 1500, y: 1200, r: 44,
    scanned: false,
    survey: false,
    pulse: 0,
  });

  return { seed: seedText, systems, totalSurvey: 25 };
}

export function surveyTargets(world) {
  const out = [];
  for (const s of world.systems) {
    for (const p of s.planets) out.push({ ...p, system: s.index, type: 'planet' });
    for (const a of s.anomalies) if (a.survey) out.push({ ...a, system: s.index, type: 'anomaly' });
  }
  return out;
}

export function clampToSystem(sys, x, y, margin = 60) {
  return {
    x: clamp(x, -sys.half - margin, sys.half + margin),
    y: clamp(y, -sys.half - margin, sys.half + margin),
  };
}

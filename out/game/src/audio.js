// Tiny procedural WebAudio synth for Astral Cartographer. No audio files: every
// sound is an oscillator blip shaped by a gain envelope. Lazily created on the
// first user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol || 0.5, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* audio is decoration; never break the game */ }
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.16;
      return muted;
    },
    thrust() { tone(90, 0.08, 'sawtooth', 0.12, 60); },
    scan() { tone(520, 0.5, 'sine', 0.35, 1240); },
    scanDone() { tone(880, 0.18, 'sine', 0.4); setTimeout(() => tone(1320, 0.22, 'sine', 0.35), 90); },
    laser() { tone(980, 0.14, 'square', 0.2, 240); },
    hit() { tone(140, 0.2, 'sawtooth', 0.5, 60); },
    pickup() { tone(660, 0.12, 'triangle', 0.35); setTimeout(() => tone(990, 0.16, 'triangle', 0.3), 70); },
    dock() { tone(440, 0.15, 'triangle', 0.35); setTimeout(() => tone(660, 0.2, 'triangle', 0.3), 110); },
    jump() { tone(220, 0.6, 'sine', 0.4, 1760); },
    alarm() { tone(320, 0.25, 'square', 0.25, 300); },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.4), i * 140));
    },
  };
}

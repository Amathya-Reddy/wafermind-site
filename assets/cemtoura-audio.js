/**
 * Semtoura sound design: an original, wholly synthesized score and vocabulary.
 * Nothing is fetched, played, or instantiated before the visitor opts in.
 */
export function createTourAudio() {
  let ctx = null, master = null, bed = null, duck = null, effects = null, grain = null;
  let enabled = false, disposed = false, reading = false, generation = 0;
  let volume = 0.62, sleep = null;
  const lastCue = new Map();
  const retiring = new Map();
  let oneShots = new Set();
  const bedLevel = () => reading ? 0.19 : 0.54;
  const inactive = () => !enabled || doc?.hidden;
  const doc = typeof document !== 'undefined' ? document : null;
  const constructor = () => globalThis.AudioContext || globalThis.webkitAudioContext;
  const semitone = n => 440 * Math.pow(2, (n - 69) / 12);

  function setGain(gain, value, t, tau = 0.035) {
    // Smooth from the running value even after rapidly toggling sound.
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
    else {
      const previous = gain.value;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(previous, t);
    }
    gain.setTargetAtTime(value, t, tau);
  }

  function sync() {
    if (!ctx || !master || ctx.state === 'closed') return;
    setGain(master.gain, inactive() ? 0 : volume * 0.72, ctx.currentTime);
  }

  function connectPanned(node, destination, pan) {
    if (!ctx.createStereoPanner) {
      node.connect(destination);
      return null;
    }
    const spatial = ctx.createStereoPanner();
    spatial.pan.value = pan;
    node.connect(spatial).connect(destination);
    return spatial;
  }

  function oscillator(type, freq) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    return osc;
  }

  function filter(type, freq, q = 0.65) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  function makeGrain() {
    const seconds = 7.5;
    const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    let seed = 0xe21b4957;
    const edge = Math.ceil(ctx.sampleRate * 0.065);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let soft = 0;
      for (let i = 0; i < data.length; i++) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        const white = (seed >>> 0) / 2147483648 - 1;
        soft = soft * 0.96 + white * 0.04;
        const taper = Math.min(1, i / edge, (data.length - 1 - i) / edge);
        data[i] = (soft * 0.6 + white * 0.12) * (0.5 - 0.5 * Math.cos(Math.PI * taper));
      }
    }
    return buffer;
  }

  function initialize() {
    const Audio = constructor();
    if (!Audio) return false;
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    const guard = ctx.createDynamicsCompressor();
    guard.threshold.value = -15;
    guard.knee.value = 13;
    guard.ratio.value = 6;
    guard.attack.value = 0.013;
    guard.release.value = 0.21;
    master.connect(guard).connect(ctx.destination);
    effects = newEffectsBus();
    bed = ctx.createGain();
    duck = ctx.createGain();
    bed.gain.value = bedLevel();
    bed.connect(duck).connect(master);
    const darken = filter('lowpass', 410);
    darken.connect(bed);

    // Open fifths and a distant ninth, allowed to drift gently rather than loop
    // in a short, obvious rhythm. A separate filtered noise layer adds depth.
    const voices = [
      ['sine', 38, 0.075, 0.029, 0.137, -0.14, 0],
      ['sine', 45, 0.043, 0.020, 0.089,  0.29, -3.5],
      ['triangle', 50, 0.026, 0.013, 0.177, -0.47, 1.8],
      ['sine', 57, 0.021, 0.011, 0.113,  0.42, 0.8],
      ['sine', 64, 0.008, 0.005, 0.073, -0.19, -1.2],
    ];
    voices.forEach(([type, pitch, level, depth, rate, pan, detune], i) => {
      const note = oscillator(type, semitone(pitch));
      const mod = oscillator('sine', rate);
      const amp = ctx.createGain();
      const excursion = ctx.createGain();
      amp.gain.value = level;
      note.detune.value = detune;
      excursion.gain.value = depth;
      mod.connect(excursion).connect(amp.gain);
      note.connect(amp);
      connectPanned(amp, darken, pan);
      note.start();
      mod.start(ctx.currentTime + i * 1.13);
    });
    grain = makeGrain();
    const dust = ctx.createBufferSource();
    dust.buffer = grain;
    dust.loop = true;
    const wind = filter('bandpass', 307, 0.58);
    const far = ctx.createGain();
    far.gain.value = 0.074;
    dust.connect(wind).connect(far).connect(bed);
    dust.start();
    doc?.addEventListener('visibilitychange', visibility);
    return true;
  }

  function cleanAudio() {
    doc?.removeEventListener('visibilitychange', visibility);
    cancelSleep();
    for (const timer of retiring.values()) clearTimeout(timer);
    retiring.clear();
    oneShots.clear();
    const old = ctx;
    ctx = master = bed = duck = effects = grain = null;
    if (old && old.state !== 'closed') {
      try { Promise.resolve(old.close()).catch(() => {}); } catch {}
    }
  }

  function cancelSleep() {
    if (sleep !== null) {
      clearTimeout(sleep);
      sleep = null;
    }
  }

  function newEffectsBus() {
    const bus = ctx.createGain();
    bus.gain.value = 0.88;
    bus.connect(master);
    return bus;
  }

  function cancelCues() {
    if (!ctx || ctx.state === 'closed') return;
    lastCue.clear();
    const t = ctx.currentTime;
    const old = effects;
    if (old && oneShots.size) {
      effects = newEffectsBus();
      // Duck the old bus before stopping its sources. Future notes on it never
      // become audible, and active transients end without a discontinuity.
      setGain(old.gain, 0, t, 0.006);
      for (const source of oneShots) {
        try { source.stop(t + 0.036); } catch {}
      }
      oneShots = new Set();
      const timer = setTimeout(() => {
        old.disconnect();
        retiring.delete(old);
      }, 80);
      retiring.set(old, timer);
    }
    if (duck) setGain(duck.gain, 1, t, 0.085);
  }

  function setReading(value) {
    reading = Boolean(value);
    if (bed && ctx.state !== 'closed') setGain(bed.gain, bedLevel(), ctx.currentTime, 0.21);
  }

  function resumeVisible(existing = ctx) {
    if (!existing || existing !== ctx || inactive() || disposed) return;
    try {
      Promise.resolve(existing.resume()).then(() => { if (existing === ctx) sync(); }).catch(() => {});
    } catch {}
  }

  function pauseWhenInactive() {
    cancelSleep();
    const existing = ctx;
    if (!existing || !inactive()) return;
    sleep = setTimeout(() => {
      sleep = null;
      if (existing === ctx && inactive() && existing.state === 'running') {
        try { Promise.resolve(existing.suspend()).then(() => resumeVisible(existing)).catch(() => {}); } catch {}
      }
    }, 235);
  }

  function visibility() {
    if (!ctx || disposed) return;
    sync();
    if (inactive()) {
      cancelCues();
      pauseWhenInactive();
    } else {
      cancelSleep();
      resumeVisible();
    }
  }

  async function setEnabled(on) {
    if (disposed) return false;
    const token = ++generation;
    cancelSleep();
    if (!on) {
      enabled = false;
      cancelCues();
      sync();
      pauseWhenInactive();
      return false;
    }
    let timeout = null;
    try {
      if (!ctx && !initialize()) return false;
      const existing = ctx;
      // A blocked or unsupported audio policy must not leave the UI awaiting forever.
      await Promise.race([
        existing.resume(),
        new Promise(resolve => { timeout = setTimeout(resolve, 1250); }),
      ]);
      if (disposed || generation !== token) return false;
      enabled = existing.state === 'running';
      sync();
      if (!enabled) cleanAudio();
      else if (inactive()) pauseWhenInactive();
      return enabled;
    } catch {
      if (generation === token && !disposed) {
        enabled = false;
        cleanAudio();
      }
      return false;
    } finally {
      if (timeout !== null) clearTimeout(timeout);
    }
  }

  function envelope(gain, when, duration, peak, attack) {
    const t = gain.gain;
    t.value = 0;
    t.setValueAtTime(0, when);
    t.linearRampToValueAtTime(peak, when + attack);
    t.exponentialRampToValueAtTime(0.00012, when + duration * 0.94);
    t.linearRampToValueAtTime(0, when + duration);
  }

  function note(when, duration, frequency, peak, pan, { shimmer = 0.09, end = frequency, type = 'sine' } = {}) {
    const tone = oscillator(type, frequency);
    const overtone = oscillator('sine', frequency * 2.006);
    const bright = ctx.createGain();
    const amp = ctx.createGain();
    bright.gain.value = shimmer;
    tone.frequency.setValueAtTime(frequency, when);
    tone.frequency.exponentialRampToValueAtTime(end, when + duration * 0.75);
    overtone.frequency.setValueAtTime(frequency * 2.006, when);
    overtone.frequency.exponentialRampToValueAtTime(end * 2.006, when + duration * 0.75);
    overtone.connect(bright).connect(amp);
    tone.connect(amp);
    const spatial = connectPanned(amp, effects, pan);
    envelope(amp, when, duration, peak, Math.min(0.068, duration * 0.16));
    tone.start(when);
    overtone.start(when);
    tone.stop(when + duration + 0.015);
    overtone.stop(when + duration + 0.015);
    const playing = oneShots;
    playing.add(tone);
    playing.add(overtone);
    tone.onended = () => {
      playing.delete(tone);
      playing.delete(overtone);
      tone.disconnect();
      overtone.disconnect();
      bright.disconnect();
      amp.disconnect();
      spatial?.disconnect();
    };
  }

  function sweep(when, duration, peak, from, to, { direction = 1, attack = 0.24, q = 1.45, pan = 0.4 } = {}) {
    const cloud = ctx.createBufferSource();
    const band = filter('bandpass', from, q);
    const amp = ctx.createGain();
    cloud.buffer = grain;
    band.frequency.setValueAtTime(from, when);
    band.frequency.exponentialRampToValueAtTime(to, when + duration * 0.81);
    cloud.connect(band).connect(amp);
    const spatial = connectPanned(amp, effects, -pan * direction);
    if (spatial) {
      spatial.pan.setValueAtTime(-pan * direction, when);
      spatial.pan.linearRampToValueAtTime(pan * direction, when + duration * 0.88);
    }
    envelope(amp, when, duration, peak, duration * attack);
    cloud.start(when, 1.13);
    cloud.stop(when + duration + 0.015);
    const playing = oneShots;
    playing.add(cloud);
    cloud.onended = () => {
      playing.delete(cloud);
      cloud.disconnect();
      band.disconnect();
      amp.disconnect();
      spatial?.disconnect();
    };
  }

  function cue(name, options = {}) {
    if (inactive() || disposed || ctx?.state !== 'running') return;
    if (!['travel', 'rim', 'probe', 'open', 'success', 'achievement'].includes(name)) return;
    const now = ctx.currentTime;
    const minimumGap = name === 'achievement' ? 2 : name === 'probe' ? 0.08 : 0.17;
    if (now - (lastCue.get(name) ?? -Infinity) < minimumGap) return;
    lastCue.set(name, now);
    const direction = options?.direction === 'reverse' || Number(options?.direction) < 0 ? -1 : 1;
    // A transient scheduling lead below 10 ms keeps visual reflection and
    // decoded sound perceptually aligned while avoiding a missed render quantum.
    const t = now + (name === 'rim' || name === 'probe' ? 0.006 : 0.012);
    switch (name) {
      case 'travel':
        // Separate duck and reading gains let departure briefly trade the
        // harmonic bed for moving filtered air and then restore the current bed.
        if (duck) {
          setGain(duck.gain, 0.24, now, 0.065);
          duck.gain.setTargetAtTime(1, t + 0.34, 0.27);
        }
        sweep(t, 0.58, 0.39, direction > 0 ? 300 : 1160, direction > 0 ? 1600 : 290, { direction, q: 1.12 });
        note(t + 0.025, 0.51, direction > 0 ? 79 : 147, 0.064, -0.23 * direction,
          { end: direction > 0 ? 151 : 82, type: 'triangle', shimmer: 0.075 });
        note(t + 0.12, 0.40, 127, 0.026, 0.30 * direction, { end: 213, shimmer: 0.14 });
        break;
      case 'rim':
        // D and its fifth as slightly inharmonic glass partials, not a long UI chime.
        note(t, 0.29, semitone(86), 0.103, -0.18, { shimmer: 0.31 });
        note(t + 0.019, 0.24, semitone(93), 0.042, 0.33, { shimmer: 0.17 });
        note(t + 0.049, 0.32, semitone(74), 0.037, 0.08, { shimmer: 0.24 });
        break;
      case 'probe':
        // Short filtered contact noise plus one damped inharmonic impulse.
        sweep(t, 0.052, 0.245, 2330, 1160, { attack: 0.065, q: 0.83, pan: 0.08 });
        note(t, 0.038, 944, 0.123, 0.08, { end: 737, shimmer: 0.18 });
        break;
      case 'open':
        note(t, 0.53, semitone(62), 0.085, -0.20, { shimmer: 0.18 });
        note(t + 0.09, 0.60, semitone(69), 0.052, 0.25, { shimmer: 0.14 });
        note(t + 0.22, 0.48, semitone(76), 0.025, -0.13);
        break;
      case 'success':
        [62, 66, 69, 74].forEach((p, i) =>
          note(t + i * 0.094, 0.48 + i * 0.03, semitone(p), 0.081 - i * 0.01, i % 2 ? 0.32 : -0.26, { shimmer: 0.13 }));
        break;
      case 'achievement':
        sweep(t, 1.24, 0.16, 352, 1120);
        note(t, 1.92, semitone(38), 0.104, 0, { type: 'triangle' });
        note(t + 0.27, 1.70, semitone(45), 0.068, -0.31, { shimmer: 0.13 });
        [62, 69, 76, 78, 74].forEach((p, i) => {
          note(t + i * 0.155, 1.14 + i * 0.07, semitone(p), 0.079 - i * 0.009, i % 2 ? 0.44 : -0.38);
        });
        note(t + 0.81, 1.28, semitone(74), 0.072, 0.13, { shimmer: 0.19 });
        break;
    }
  }

  function setVolume(value) {
    try {
      const n = Number(value);
      if (Number.isFinite(n)) { volume = Math.max(0, Math.min(1, n)); sync(); }
    } catch {}
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    enabled = false;
    generation++;
    cancelSleep();
    lastCue.clear();
    cleanAudio();
  }

  return { setEnabled, cue, cancelCues, setReading, setVolume, destroy };
}

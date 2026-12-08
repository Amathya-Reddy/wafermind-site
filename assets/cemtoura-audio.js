/**
 * Cemtoura sound design: an original, wholly synthesized score and vocabulary.
 * Nothing is fetched, played, or instantiated before the visitor opts in.
 */
export function createTourAudio() {
  let ctx = null, master = null, effects = null, grain = null;
  let enabled = false, disposed = false, generation = 0;
  let volume = 0.62, sleep = null;
  const lastCue = new Map();
  const doc = typeof document !== 'undefined' ? document : null;
  const constructor = () => globalThis.AudioContext || globalThis.webkitAudioContext;
  const semitone = n => 440 * Math.pow(2, (n - 69) / 12);

  function setGain(gain, value, t) {
    // Smooth from the running value even after rapidly toggling sound.
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
    else {
      const previous = gain.value;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(previous, t);
    }
    gain.setTargetAtTime(value, t, 0.035);
  }

  function sync() {
    if (!ctx || !master || ctx.state === 'closed') return;
    setGain(master.gain, enabled && !doc?.hidden ? volume * 0.72 : 0, ctx.currentTime);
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
    effects = ctx.createGain();
    effects.gain.value = 0.88;
    effects.connect(master);
    const bed = ctx.createGain();
    bed.gain.value = 0.54;
    bed.connect(master);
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
    doc?.addEventListener('visibilitychange', sync);
    return true;
  }

  function cleanAudio() {
    doc?.removeEventListener('visibilitychange', sync);
    const old = ctx;
    ctx = master = effects = grain = null;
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

  async function setEnabled(on) {
    if (disposed) return false;
    const token = ++generation;
    cancelSleep();
    if (!on) {
      enabled = false;
      lastCue.clear();
      sync();
      const existing = ctx;
      if (existing) {
        sleep = setTimeout(() => {
          sleep = null;
          if (!enabled && token === generation && existing.state === 'running') {
            try { Promise.resolve(existing.suspend()).catch(() => {}); } catch {}
          }
        }, 235);
      }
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
    tone.onended = () => {
      tone.disconnect();
      overtone.disconnect();
      bright.disconnect();
      amp.disconnect();
      spatial?.disconnect();
    };
  }

  function sweep(when, duration, peak, from, to) {
    const cloud = ctx.createBufferSource();
    const band = filter('bandpass', from, 1.45);
    const amp = ctx.createGain();
    cloud.buffer = grain;
    band.frequency.setValueAtTime(from, when);
    band.frequency.exponentialRampToValueAtTime(to, when + duration * 0.81);
    cloud.connect(band).connect(amp);
    const spatial = connectPanned(amp, effects, -0.38);
    if (spatial) {
      spatial.pan.setValueAtTime(-0.38, when);
      spatial.pan.linearRampToValueAtTime(0.33, when + duration * 0.88);
    }
    envelope(amp, when, duration, peak, duration * 0.24);
    cloud.start(when, 1.13);
    cloud.stop(when + duration + 0.015);
    cloud.onended = () => {
      cloud.disconnect();
      band.disconnect();
      amp.disconnect();
      spatial?.disconnect();
    };
  }

  function cue(name) {
    if (!enabled || disposed || ctx?.state !== 'running' || doc?.hidden) return;
    if (!['travel', 'open', 'success', 'achievement'].includes(name)) return;
    const now = ctx.currentTime;
    if (now - (lastCue.get(name) ?? -Infinity) < (name === 'achievement' ? 2 : 0.17)) return;
    lastCue.set(name, now);
    const t = now + 0.018;
    switch (name) {
      case 'travel':
        sweep(t, 0.74, 0.24, 240, 1780);
        note(t + 0.04, 0.64, 81, 0.076, -0.15, { end: 149, type: 'triangle', shimmer: 0.075 });
        note(t + 0.12, 0.58, 122, 0.028, 0.29, { end: 234, shimmer: 0.16 });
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
        [62, 69, 73, 76, 78].forEach((p, i) => {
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

  return { setEnabled, cue, setVolume, destroy };
}

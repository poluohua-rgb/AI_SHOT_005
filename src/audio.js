// Stand-in soundtrack, synthesised from scratch with Web Audio.
// Everything is scheduled into an OfflineAudioContext once, then played back as a single buffer
// so that picture and sound stay locked and seeking is trivial.
import { DURATION, CUT, T } from './timeline.js';
import { rng } from './util.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export async function renderSoundtrack(postTimes = [], sampleRate = 44100) {
  const ctx = new OfflineAudioContext(2, Math.ceil(DURATION * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;
  master.connect(comp).connect(ctx.destination);
  master.gain.setValueAtTime(0.9, DURATION - 0.3);
  master.gain.linearRampToValueAtTime(0, DURATION - 0.01);

  // music bus: gets filtered down as the scene turns to dusk, and stops at the cut
  const music = ctx.createGain();
  const musicLP = ctx.createBiquadFilter();
  musicLP.type = 'lowpass';
  musicLP.frequency.setValueAtTime(16000, 0);
  musicLP.frequency.setValueAtTime(16000, T.dusk[0]);
  musicLP.frequency.exponentialRampToValueAtTime(900, CUT - 0.1);
  // The pull-out is the quiet part of the piece: the band drops back as the light goes.
  music.gain.setValueAtTime(0.52, 0);
  music.gain.setValueAtTime(0.52, T.cityWall + 0.2);
  music.gain.linearRampToValueAtTime(0.12, T.dusk[0] + 0.5);
  music.gain.setValueAtTime(0.12, CUT - 0.5);
  music.gain.linearRampToValueAtTime(0, CUT - 0.02);
  music.connect(musicLP).connect(master);
  const sfx = ctx.createGain();
  sfx.gain.value = 0.8;
  sfx.connect(master);

  const noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
  {
    const d = noiseBuf.getChannelData(0);
    const rand = rng(99);
    for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
  }

  const pan = (dest, p) => {
    if (!p) return dest;
    const n = ctx.createStereoPanner();
    n.pan.value = p;
    n.connect(dest);
    return n;
  };

  function tone(t, freq, dur, { type = 'sine', gain = 0.2, attack = 0.004, to = null, dest = sfx, p = 0, curve = 'exp' } = {}) {
    if (t < 0 || t >= DURATION) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    else {
      g.gain.setValueAtTime(gain, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
    }
    o.connect(g).connect(pan(dest, p));
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(t, dur, { gain = 0.2, type = 'bandpass', freq = 1000, to = null, q = 1, attack = 0.003, dest = sfx, p = 0 } = {}) {
    if (t < 0 || t >= DURATION) return;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(pan(dest, p));
    s.start(t, (t * 0.37) % 1.5);
    s.stop(t + dur + 0.02);
  }

  // --- instruments -----------------------------------------------------------
  const marimba = (t, n, g = 0.2, p = 0) => {
    tone(t, midi(n), 0.32, { gain: g, dest: music, p });
    tone(t, midi(n) * 4, 0.07, { gain: g * 0.35, dest: music, p });
    tone(t, midi(n) * 2.01, 0.14, { type: 'triangle', gain: g * 0.18, dest: music, p });
  };
  const bass = (t, n, dur = 0.34) => tone(t, midi(n), dur, { type: 'triangle', gain: 0.34, dest: music, attack: 0.008 });
  const kick = (t, g = 0.55, dest = music) => {
    tone(t, 150, 0.16, { to: 42, gain: g, dest });
    noise(t, 0.02, { gain: g * 0.25, type: 'lowpass', freq: 2500, dest });
  };
  const snare = (t) => {
    noise(t, 0.13, { gain: 0.26, type: 'highpass', freq: 1700, dest: music });
    tone(t, 210, 0.08, { to: 150, type: 'triangle', gain: 0.16, dest: music });
  };
  const hat = (t, g = 0.07) => noise(t, 0.035, { gain: g, type: 'highpass', freq: 7500, dest: music });
  const shaker = (t) => noise(t, 0.06, { gain: 0.05, type: 'bandpass', freq: 5200, q: 2, dest: music });

  // --- music: bright 150 bpm loop in C ------------------------------------------
  const BEAT = 0.4;
  const BAR = BEAT * 4;
  const chords = [
    { root: 36, tones: [60, 64, 67, 72] }, // C
    { root: 33, tones: [57, 60, 64, 69] }, // Am
    { root: 41, tones: [60, 65, 69, 72] }, // F
    { root: 43, tones: [59, 62, 67, 71] }, // G
  ];
  const riffs = [
    [0, 2, 1, 2, 3, 2, 1, 2],
    [3, 2, 1, 0, 1, 2, 3, 1],
    [0, 1, 2, 3, 2, 3, 2, 1],
    [1, 3, 2, 3, 1, 2, 0, 2],
  ];
  const bars = Math.ceil(CUT / BAR);
  for (let b = 0; b < bars; b++) {
    const t0 = b * BAR;
    const ch = chords[b % 4];
    const riff = riffs[(b + Math.floor(b / 4)) % 4];
    const lift = b >= 8 && b % 8 >= 4 ? 12 : 0;
    for (let i = 0; i < 8; i++) {
      const t = t0 + i * (BEAT / 2);
      if (t >= CUT - 0.05) break;
      const accent = i % 2 === 0 ? 0.2 : 0.14;
      marimba(t, ch.tones[riff[i]] + 12 + lift, accent, i % 2 ? 0.25 : -0.25);
      if (b >= 4 && i % 4 === 0) marimba(t, ch.tones[0] + (i === 0 ? 0 : 7), 0.12, 0);
      hat(t, i % 2 ? 0.05 : 0.085);
      if (b >= 2 && i % 2) shaker(t + BEAT / 4);
    }
    for (let beat = 0; beat < 4; beat++) {
      const t = t0 + beat * BEAT;
      if (t >= CUT - 0.05) break;
      if (beat % 2 === 0) kick(t);
      else snare(t);
      bass(t, ch.root + (beat === 2 ? 7 : beat === 3 ? 12 : 0), beat === 3 ? 0.2 : 0.34);
    }
    if (b % 4 === 3) {
      kick(t0 + 3.5 * BEAT, 0.4);
      snare(t0 + 3.75 * BEAT);
    }
  }

  // --- effect helpers --------------------------------------------------------
  const rand = rng(7);
  const thud = (t, g = 0.22, p = 0) => {
    const f = 150 + rand() * 90;
    tone(t, f * 2.6, 0.05, { type: 'triangle', gain: g * 0.6, p });
    tone(t, f, 0.09, { to: f * 0.7, gain: g, p });
    noise(t, 0.03, { gain: g * 0.4, freq: 1800, q: 0.8, p });
  };
  const blip = (t, n, g = 0.12) => {
    tone(t, midi(n), 0.09, { type: 'triangle', gain: g });
    tone(t, midi(n + 12), 0.06, { gain: g * 0.5 });
  };
  const pop = (t, f = 520, g = 0.16) => tone(t, f, 0.07, { to: f * 1.9, gain: g });
  const alert = (t) => {
    tone(t, midi(88), 0.09, { type: 'square', gain: 0.07 });
    tone(t + 0.08, midi(93), 0.16, { type: 'square', gain: 0.07 });
  };
  const whoosh = (t, dur = 0.3, g = 0.2, f0 = 500, f1 = 3500) => noise(t, dur, { gain: g, freq: f0, to: f1, q: 1.4, attack: dur * 0.4 });
  const zap = (t) => {
    tone(t, 1500, 0.28, { to: 240, type: 'sawtooth', gain: 0.09 });
    whoosh(t, 0.28, 0.12, 3000, 700);
  };
  const hit = (t) => {
    noise(t, 0.12, { gain: 0.3, type: 'lowpass', freq: 2600, to: 300 });
    tone(t, 190, 0.14, { to: 60, gain: 0.3 });
  };
  const chime = (t, notes, g = 0.1, gap = 0.06, dur = 0.5) => notes.forEach((n, i) => {
    tone(t + i * gap, midi(n), dur, { gain: g });
    tone(t + i * gap, midi(n) * 3, dur * 0.4, { gain: g * 0.25 });
  });
  const stab = (t, notes, dur = 0.5, g = 0.07) => notes.forEach((n) => {
    tone(t, midi(n), dur, { type: 'sawtooth', gain: g, attack: 0.01, curve: 'lin' });
    tone(t, midi(n) * 1.004, dur, { type: 'sawtooth', gain: g * 0.7, attack: 0.01, curve: 'lin' });
  });
  const boom = (t, g = 0.6) => {
    tone(t, 110, 0.6, { to: 30, gain: g });
    noise(t, 0.5, { gain: g * 0.45, type: 'lowpass', freq: 900, to: 90 });
  };
  const stone = (t, g = 0.4, p = 0) => {
    tone(t, 95 + rand() * 30, 0.2, { to: 45, gain: g, p });
    noise(t, 0.16, { gain: g * 0.5, type: 'lowpass', freq: 1300, to: 200, p });
  };
  const clink = (t, g = 0.14) => {
    tone(t, 2300 + rand() * 300, 0.12, { type: 'triangle', gain: g });
    tone(t, 3650, 0.07, { gain: g * 0.5 });
    noise(t, 0.03, { gain: g, type: 'highpass', freq: 4000 });
  };

  // --- gameplay effects --------------------------------------------------------
  // fence posts landing (rate limited)
  let last = -1;
  [...postTimes].sort((a, b) => a - b).forEach((pt) => {
    if (pt < 0 || pt >= CUT) return;
    if (pt - last < 0.06) return;
    last = pt;
    thud(pt, 0.2, rand() * 0.6 - 0.3);
  });
  // wood income ticks
  for (let t = 3.47; t < 4.35; t += 0.17) blip(t, 76 + Math.round((t - 3.47) * 8));
  for (let t = 13.3; t < 14.8; t += 0.17) blip(t, 76 + Math.round((t - 13.3) * 6));
  for (let t = 19.75; t < 21.6; t += 0.2) blip(t, 79 + (Math.round(t * 5) % 3) * 2, 0.09);
  // logs thrown
  for (const [a, b] of [[4.42, 5.2], [14.82, 16.0], [24.31, 25.0]]) for (let t = a; t < b; t += 0.12) whoosh(t, 0.12, 0.05, 900, 2600);

  alert(0.8);
  alert(5.2);
  for (const t of [5.8, 6.16, 6.48]) {
    zap(t);
    hit(t + 0.18);
  }
  alert(5.98);
  tone(6.7, 1200, 0.3, { to: 500, gain: 0.08 }); // scared
  tone(7.55, 160, 0.22, { type: 'square', gain: 0.07, to: 110 }); // angry
  pop(T.shed, 420, 0.2);
  chime(T.shed + 0.04, [72, 76, 79], 0.08);
  // sheep bleat
  for (const [t, f] of [[9.0, 410], [9.55, 460]]) {
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * 0.86, t + 0.42);
    lfo.frequency.value = 11;
    lg.gain.value = 22;
    lfo.connect(lg).connect(o.frequency);
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 2.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.05);
    g.gain.setValueAtTime(0.11, t + 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.44);
    o.connect(bp).connect(g).connect(sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.46);
    lfo.stop(t + 0.46);
  }
  whoosh(T.meatFly[0] - 0.12, 0.25, 0.16, 500, 3000);
  for (let i = 0; i < 8; i++) pop(T.meatFly[0] - 0.1 + i * 0.03, 420 + i * 60, 0.09);
  for (let t = T.meatFly[0] + 0.3, i = 0; t < T.meatFly[1] + 0.3; t += 0.1, i++) pop(t, 480 + i * 22, 0.1);
  tone(T.helpBubble[0], midi(81), 0.14, { type: 'square', gain: 0.06 });
  tone(T.helpBubble[0] + 0.14, midi(78), 0.14, { type: 'square', gain: 0.06 });
  tone(T.helpBubble[0] + 0.28, midi(74), 0.24, { type: 'square', gain: 0.06 });
  alert(11.5);
  pop(T.hungry, 380);
  pop(T.hungry + 0.08, 430);
  pop(T.millRoof, 420, 0.2);
  chime(T.millTrack[0], [72, 74, 76, 79, 81, 84, 86, 88], 0.06, 0.08, 0.3);
  for (let t = T.feed[0] + 0.3, i = 0; t < T.feed[1] + 0.3; t += 0.1, i++) pop(t, 560 + (i % 5) * 40, 0.09);
  chime(17.8, [79, 84], 0.09);
  chime(18.15, [81, 86], 0.09);
  chime(T.transform[0], [72, 76, 79, 84, 88, 91], 0.1, 0.07, 0.7);
  whoosh(T.transform[0], 0.6, 0.12, 600, 6000);
  // saw: loud while the counter races, then quieter in the background
  {
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    const trem = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 196;
    lfo.type = 'square';
    lfo.frequency.value = 26;
    lg.gain.value = 0.5;
    trem.gain.value = 0.5;
    lfo.connect(lg).connect(trem.gain);
    bp.type = 'bandpass';
    bp.frequency.value = 2300;
    bp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, T.sawing[0]);
    g.gain.linearRampToValueAtTime(0.085, T.sawing[0] + 0.25);
    g.gain.setValueAtTime(0.085, 21.5);
    g.gain.linearRampToValueAtTime(0.0, T.sigh[0] + 0.1);
    g.gain.setValueAtTime(0.0, T.sigh[1]);
    g.gain.linearRampToValueAtTime(0.022, T.sigh[1] + 0.3);
    g.gain.setValueAtTime(0.022, 26.0);
    g.gain.linearRampToValueAtTime(0.0001, 27.0);
    o.connect(bp).connect(trem).connect(g).connect(sfx);
    o.start(T.sawing[0]);
    lfo.start(T.sawing[0]);
    o.stop(27.05);
    lfo.stop(27.05);
  }
  tone(T.sigh[0], 520, 0.45, { to: 260, gain: 0.07 });
  tone(T.sigh[0] + 0.15, 470, 0.45, { to: 230, gain: 0.06 });
  pop(T.hallBubble[0], 620, 0.2);
  noise(T.redGone, 0.3, { gain: 0.25, type: 'lowpass', freq: 1800, to: 250 });
  alert(T.redGone);
  stab(T.soldiers, [67, 72], 0.14, 0.05);
  stab(T.soldiers + 0.16, [72, 76], 0.22, 0.05);
  for (const t of [27.5, 28.0, 28.45]) {
    whoosh(t, 0.14, 0.2, 2500, 6500);
    clink(t + 0.07, 0.1);
    hit(t + 0.08);
  }
  noise(T.rivalGone, 0.35, { gain: 0.22, type: 'lowpass', freq: 1400, to: 300, attack: 0.03 });
  for (let i = 0; i < 4; i++) blip(28.6 + i * 0.09, 84 + i * 2, 0.1);
  chime(T.goldTrack[0], [76, 79, 81, 84, 86, 88, 91, 93], 0.06, 0.09, 0.3);
  for (let t = 30.0, i = 0; t < 32.2; t += 0.25, i++) {
    tone(t, midi(96 + (i % 3) * 2), 0.18, { gain: 0.07 });
    tone(t + 0.03, midi(103), 0.15, { gain: 0.045 });
  }
  pop(T.hallBubble[1], 700, 0.18);
  stab(T.hall2, [60, 64, 67, 72], 0.4, 0.08);
  boom(T.hall2, 0.5);
  chime(T.hall2 + 0.02, [72, 76, 79, 84], 0.09, 0.04, 0.5);
  stab(T.hall3, [62, 66, 69, 74], 0.4, 0.08);
  stone(T.hall3 + 0.16, 0.5);
  stone(T.hallFrame, 0.3);
  stone(T.hallUpper, 0.32);
  chime(T.hall3 + 0.02, [74, 78, 81, 86], 0.09, 0.04, 0.5);
  whoosh(T.flames[0] - 0.05, 0.6, 0.3, 400, 5000);
  boom(T.flames[0] + 0.05, 0.55);
  stab(T.flames[0] + 0.05, [60, 67, 72, 76, 79], 1.0, 0.05);
  {
    const r2 = rng(3);
    for (let i = 0; i < 26; i++) pop(T.city + r2() * 0.55, 380 + r2() * 500, 0.07);
  }
  whoosh(T.city, 0.9, 0.14, 300, 2200);
  // counters rolling during the pull-out
  for (let t = 33.0, i = 0; t < CUT - 0.1; t += 0.085, i++) tone(t, midi(84 + (i % 4)), 0.04, { type: 'square', gain: 0.012 });
  tone(T.dusk[0], midi(48), CUT - T.dusk[0], { type: 'triangle', gain: 0.045, attack: 0.6, curve: 'lin' });
  tone(T.dusk[0], midi(55), CUT - T.dusk[0], { type: 'sine', gain: 0.03, attack: 0.6, curve: 'lin' });

  // --- end card ------------------------------------------------------------------
  whoosh(CUT, 0.25, 0.14, 800, 3000);
  // footsteps on the path, then hammer blows until the last stone is up
  for (let k = 0; k < 4; k++) thud(CUT + 0.05 + k * 0.14, 0.12);
  for (let k = 0; k < 5; k++) clink(CUT + 0.65 + k * 0.45, 0.2);
  // light bed under the build: bass and a rising arpeggio
  [36, 36, 41, 43].forEach((n, i) => tone(CUT + 0.1 + i * 0.6, midi(n), 0.55, { type: 'triangle', gain: 0.2, attack: 0.01 }));
  [60, 64, 67, 72, 65, 69, 72, 77, 67, 71, 74, 79].forEach((n, i) => tone(CUT + 0.1 + i * 0.2, midi(n), 0.25, { gain: 0.07 }));
  const lands = [
    [35.78, 0.5], [35.84, 0.5], [35.98, 0.3], [36.02, 0.4], [36.08, 0.4], [36.7, 0.5], [36.74, 0.5], [36.8, 0.55],
    [36.86, 0.25], [37.38, 0.3], [37.42, 0.3], [37.48, 0.45],
  ];
  lands.forEach(([t, g], i) => stone(t, g, i % 2 ? 0.3 : -0.3));
  for (const t of [37.52, 37.56]) clink(t, 0.12);
  for (const t of [37.66, 37.71, 37.76, 37.72]) thud(t, 0.2);
  for (const t of [37.9, 37.94, 37.98, 38.02]) pop(t, 500 + (t - 37.88) * 2200, 0.16);
  tone(37.78, 400, 0.22, { to: 1300, gain: 0.08 });
  tone(37.86, 500, 0.2, { to: 1500, gain: 0.07 });
  boom(38.6, 0.8);
  clink(38.6, 0.25);
  chime(38.7, [84, 88, 91, 96], 0.08, 0.04, 0.6);
  [38.7, 38.78, 38.86, 38.95].forEach((t, i) => {
    stone(t, 0.5, -0.4 + i * 0.27);
    tone(t, midi(60 + [0, 4, 7, 12][i]), 0.3, { type: 'triangle', gain: 0.16 });
  });
  // closing fanfare
  stab(39.0, [48, 60, 64, 67, 72], 1.5, 0.06);
  stab(39.3, [52, 64, 67, 72, 76], 1.25, 0.05);
  chime(39.03, [72, 76, 79, 84, 88, 91, 96], 0.07, 0.07, 0.9);
  kick(39.0, 0.5, sfx);
  kick(39.3, 0.4, sfx);
  noise(39.0, 1.4, { gain: 0.07, type: 'highpass', freq: 6000, attack: 0.01 });

  const buffer = await ctx.startRendering();
  normalise(buffer, -15);
  return buffer;
}

// Brings the mix to an ordinary playback level (mean level in dBFS) with a soft knee instead of hard clipping.
function normalise(buffer, targetDb) {
  const chans = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));
  const soft = (v) => {
    const a = Math.abs(v);
    return a < 0.6 ? v : Math.sign(v) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
  };
  const meanDb = (gain) => {
    let sum = 0;
    let n = 0;
    for (const d of chans) {
      for (let i = 0; i < d.length; i += 3) {
        const v = soft(d[i] * gain);
        sum += v * v;
        n++;
      }
    }
    return 10 * Math.log10(sum / n + 1e-12);
  };
  let gain = 1;
  for (let k = 0; k < 6; k++) gain *= Math.pow(10, (targetDb - meanDb(gain)) / 20);
  gain = Math.min(gain, 12);
  for (const d of chans) for (let i = 0; i < d.length; i++) d[i] = soft(d[i] * gain);
}

export function audioBufferToWav(buffer) {
  const ch = buffer.numberOfChannels;
  const n = buffer.length;
  const bytes = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => [...s].forEach((c, i) => bytes.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  bytes.setUint32(4, 36 + n * ch * 2, true);
  str(8, 'WAVEfmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, ch, true);
  bytes.setUint32(24, buffer.sampleRate, true);
  bytes.setUint32(28, buffer.sampleRate * ch * 2, true);
  bytes.setUint16(32, ch * 2, true);
  bytes.setUint16(34, 16, true);
  str(36, 'data');
  bytes.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      bytes.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return bytes.buffer;
}

let ctx = null;
let master = null;
let noiseBuf = null;
let ambience = null;
let muted = false;

function makeNoise() {
  const len = Math.floor(ctx.sampleRate * 0.3);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    noiseBuf = makeNoise();
  } catch (e) {
    ctx = null;
    return false;
  }
  return true;
}

function tone(freq, dur, type = 'sine', vol = 0.2, end = freq, delay = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, freq, type = 'bandpass', q = 0.8, delay = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

// Pad grave + vento: confirma que o áudio ligou e dá clima de partida
function startAmbience() {
  if (!ctx || !master || ambience) return;
  const t = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.exponentialRampToValueAtTime(0.06, t + 2.5);
  bus.connect(master);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 240;

  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = 55;

  const o2 = ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = 82.41;
  o2.detune.value = 7;

  const o3 = ctx.createOscillator();
  o3.type = 'sine';
  o3.frequency.value = 110;
  o3.detune.value = -5;

  o1.connect(lp);
  o2.connect(lp);
  o3.connect(lp);
  lp.connect(bus);
  o1.start(t);
  o2.start(t);
  o3.start(t);

  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuf;
  wind.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 420;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.025;
  wind.connect(windFilter).connect(windGain).connect(master);
  wind.start(t);

  ambience = { bus, o1, o2, o3, wind };
}

export const audio = {
  // Precisa de um toque ou clique antes; o navegador bloqueia som antes disso
  resume() {
    if (!ensure()) return;
    if (ctx.state !== 'running') {
      const p = ctx.resume();
      if (p && p.then) p.then(startAmbience).catch(() => {});
      else startAmbience();
    } else {
      startAmbience();
    }
  },

  setMuted(value) {
    muted = !!value;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
    }
  },

  isMuted() {
    return muted;
  },

  state() {
    return ctx ? ctx.state : 'closed';
  },

  ui() {
    tone(880, 0.06, 'triangle', 0.14, 1040);
    tone(1320, 0.08, 'sine', 0.1, 1320, 0.05);
  },

  shot(weapon = 'rifle') {
    if (!ctx) return;
    if (weapon === 'shotgun' || weapon === 'breach') {
      noise(0.22, 0.9, 650, 'lowpass', 0.6);
      tone(140, 0.22, 'sine', 0.7, 35);
      noise(0.08, 0.5, 2400, 'highpass', 0.7);
    } else if (weapon === 'sniper') {
      noise(0.3, 1, 420, 'lowpass', 0.5);
      tone(90, 0.32, 'sine', 0.8, 28);
      tone(180, 0.18, 'square', 0.22, 45);
      noise(0.1, 0.5, 2600, 'highpass', 0.6);
    } else if (weapon === 'smg') {
      noise(0.075, 0.62, 1500);
      tone(180, 0.07, 'square', 0.35, 60);
    } else {
      noise(0.11, 0.85, 1200);
      tone(150, 0.1, 'sine', 0.55, 40);
    }
  },

  enemyShot(dist = 20) {
    if (!ctx) return;
    const vol = Math.max(0.04, Math.min(0.4, 0.55 - dist / 120));
    noise(0.09, vol, 900 + Math.random() * 300, 'bandpass', 0.9);
    tone(180, 0.09, 'square', vol * 0.5, 60);
  },

  hit(headshot = false) {
    if (!ctx) return;
    if (headshot) {
      tone(1900, 0.07, 'square', 0.18, 1500);
      tone(2600, 0.05, 'sine', 0.12, 2200, 0.01);
    } else {
      tone(1200, 0.05, 'square', 0.13, 900);
    }
  },

  kill() {
    tone(660, 0.08, 'triangle', 0.22, 880);
    tone(990, 0.12, 'triangle', 0.18, 1320, 0.08);
  },

  reload() {
    noise(0.03, 0.25, 1800, 'bandpass', 1.2);
    tone(300, 0.03, 'square', 0.08, 220, 0.02);
    noise(0.04, 0.3, 2200, 'bandpass', 1.4, 0.35);
    tone(520, 0.04, 'square', 0.1, 380, 0.36);
  },

  empty() {
    tone(900, 0.025, 'square', 0.08, 700);
  },

  switch() {
    noise(0.05, 0.2, 1500, 'bandpass', 1.5);
    tone(400, 0.04, 'triangle', 0.1, 620, 0.03);
  },

  hurt() {
    noise(0.12, 0.3, 300, 'lowpass', 0.7);
    tone(120, 0.16, 'sawtooth', 0.2, 55);
  },

  death() {
    tone(220, 0.5, 'sawtooth', 0.18, 55);
    noise(0.4, 0.25, 280, 'lowpass', 0.6);
  },

  zone() {
    tone(520, 0.16, 'square', 0.1, 520);
    tone(390, 0.16, 'square', 0.1, 390, 0.2);
  },

  step(running = false) {
    const v = running ? 0.12 : 0.07;
    noise(0.055, v, 520 + Math.random() * 180, 'bandpass', 1.1);
    tone(90 + Math.random() * 20, 0.05, 'sine', v * 0.6, 60);
  },

  jump() {
    noise(0.12, 0.14, 760, 'bandpass', 0.8);
    tone(280, 0.12, 'sine', 0.12, 540);
  },

  land() {
    noise(0.16, 0.28, 220, 'lowpass', 0.6);
    tone(92, 0.18, 'sine', 0.2, 45);
  },

  dash() {
    noise(0.28, 0.45, 900, 'bandpass', 0.7);
    tone(240, 0.26, 'sine', 0.22, 760);
  },

  slide() {
    noise(0.3, 0.25, 500, 'bandpass', 0.6);
    tone(160, 0.24, 'sine', 0.13, 90);
  },

  smoke() {
    noise(0.6, 0.32, 620, 'lowpass', 0.5);
    tone(95, 0.5, 'sine', 0.16, 55);
  },

  ultReady() {
    tone(1046, 0.12, 'triangle', 0.16, 1318);
    tone(1318, 0.18, 'sine', 0.12, 1568, 0.1);
  },

  ult() {
    tone(220, 0.5, 'sawtooth', 0.2, 880);
    tone(330, 0.5, 'triangle', 0.15, 988, 0.05);
    tone(55, 0.6, 'sine', 0.4, 110);
    noise(0.5, 0.3, 1600, 'highpass', 0.6, 0.05);
  },

  ultEnd() {
    tone(660, 0.3, 'triangle', 0.14, 220);
    noise(0.25, 0.15, 500, 'lowpass', 0.6);
  },

  explosion() {
    noise(0.34, 0.6, 380, 'lowpass', 0.5);
    tone(70, 0.34, 'sine', 0.5, 30);
    noise(0.12, 0.4, 2000, 'highpass', 0.6);
  },

  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, f, i * 0.12));
  },

  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, f * 0.98, i * 0.15));
  },
};

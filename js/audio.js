let ctx = null;
let noiseBuf = null;

function makeNoise() {
  const len = Math.floor(ctx.sampleRate * 0.3);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(freq, dur, type = 'sine', vol = 0.2, end = freq, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, freq, type = 'bandpass', q = 0.8, delay = 0) {
  if (!ctx) return;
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
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

export const audio = {
  // Precisa de um toque ou clique antes; o navegador bloqueia som antes disso
  resume() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      noiseBuf = makeNoise();
    }
    if (ctx.state === 'suspended') ctx.resume();
  },

  shot(weapon = 'rifle') {
    if (!ctx) return;
    if (weapon === 'shotgun') {
      noise(0.22, 0.9, 650, 'lowpass', 0.6);
      tone(140, 0.22, 'sine', 0.7, 35);
      noise(0.08, 0.5, 2400, 'highpass', 0.7);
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

  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, f, i * 0.12));
  },

  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, f * 0.98, i * 0.15));
  },
};

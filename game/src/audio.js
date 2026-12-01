// Tiny synthesized sound effects for Emberfall Isle II.
// One job: WebAudio bleeps for chop, pickup, craft, coin and thunder.
// No audio files — everything is an oscillator, so the game stays offline.

let actx = null;

function ctx() {
  if (actx) return actx;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { actx = null; }
  return actx;
}

function tone(state, freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  if (state.muted) return;
  const ac = ctx();
  if (!ac || ac.state === 'suspended') return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

function noise(state, dur, vol = 0.1) {
  if (state.muted) return;
  const ac = ctx();
  if (!ac || ac.state === 'suspended') return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const g = ac.createGain();
  g.gain.value = vol;
  src.connect(g).connect(ac.destination);
  src.start();
}

export const sfx = {
  chop(state) { noise(state, 0.08, 0.14); tone(state, 180, 0.07, 'triangle', 0.1, -60); },
  pickup(state) { tone(state, 660, 0.09, 'sine', 0.1, 220); },
  craft(state) { tone(state, 520, 0.1, 'sine', 0.1); setTimeout(() => tone(state, 780, 0.12, 'sine', 0.1), 90); },
  coin(state) { tone(state, 990, 0.08, 'sine', 0.1); setTimeout(() => tone(state, 1320, 0.14, 'sine', 0.1), 70); },
  hit(state) { noise(state, 0.1, 0.16); tone(state, 120, 0.1, 'square', 0.08, -40); },
  hurt(state) { tone(state, 220, 0.18, 'sawtooth', 0.1, -120); },
  quest(state) { tone(state, 523, 0.12, 'sine', 0.1); setTimeout(() => tone(state, 659, 0.12, 'sine', 0.1), 110); setTimeout(() => tone(state, 784, 0.2, 'sine', 0.1), 220); },
  thunder(state) { noise(state, 0.7, 0.12); },
  splash(state) { noise(state, 0.2, 0.08); },
  win(state) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(state, f, 0.25, 'sine', 0.12), i * 140)); },
};

export function unlockAudio() { ctx(); }

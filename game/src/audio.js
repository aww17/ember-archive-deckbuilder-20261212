// Tiny synthesized WebAudio bleeps, no files. A shared AudioContext is created on first gesture
// (browsers block audio until then). Muted state persists for the session only.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function tone(freq, duration, type = 'sine', gain = 0.06, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + duration);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

const SFX = {
  click: () => tone(520, 0.05, 'triangle', 0.04),
  play: () => { tone(400, 0.06, 'triangle', 0.05); tone(660, 0.09, 'sine', 0.04, 0.03, 880); },
  attack: () => { tone(220, 0.12, 'sawtooth', 0.05, 0, 90); },
  block: () => { tone(300, 0.1, 'square', 0.035, 0, 360); },
  enemyHit: () => tone(150, 0.12, 'square', 0.05, 0, 80),
  playerHit: () => tone(120, 0.18, 'sawtooth', 0.07, 0, 60),
  draw: () => tone(700, 0.04, 'sine', 0.025),
  endTurn: () => { tone(330, 0.08, 'triangle', 0.04); tone(247, 0.1, 'triangle', 0.04, 0.06); },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.05, i * 0.08)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.06, i * 0.15)); },
  coin: () => { tone(880, 0.05, 'square', 0.03); tone(1320, 0.08, 'square', 0.03, 0.05); },
  upgrade: () => { tone(660, 0.08, 'sine', 0.04); tone(990, 0.12, 'sine', 0.04, 0.06); },
  heal: () => { tone(520, 0.1, 'sine', 0.04, 0, 780); },
};

export function sfx(name) {
  const fn = SFX[name];
  if (fn) fn();
}

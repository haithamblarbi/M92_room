/* مؤثرات صوتية تُولَّد داخل المتصفح (بدون ملفات). */
let ctx = null, master = null, noise = null, lastAt = 0;
export const soundOn = () => { try { return localStorage.getItem('m92_sound_enabled') !== 'false'; } catch { return true; } };

function ensure() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.25));
  }
  return ctx;
}
function tone(f0, f1, dur, gain, type = 'sine', delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function burst(freq, dur, gain) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.6;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.01);
}
const CUES = {
  click: () => { burst(2100, 0.022, 0.3); tone(760, 195, 0.04, 0.2); },
  tick: () => { burst(3200, 0.016, 0.3); tone(1850, 480, 0.02, 0.14, 'triangle'); },
  thump: () => { burst(680, 0.024, 0.2); tone(185, 56, 0.12, 0.35); },
  drop: () => tone(420, 1100, 0.09, 0.18),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 0.995, 0.28, 0.16, 'sine', i * 0.09)),
  error: () => { tone(196, 150, 0.14, 0.2, 'triangle'); tone(147, 110, 0.18, 0.2, 'triangle', 0.11); },
  countdown: () => tone(880, 860, 0.09, 0.16),
  victory: () => {
    // بوق فوز: C E G ثم وتر عالٍ، مع تصفيق الجمهور
    [[523, 0], [659, 0.13], [784, 0.26]].forEach(([f, d]) => { tone(f, f * 0.99, 0.2, 0.15, 'sawtooth', d); tone(f / 2, f / 2, 0.2, 0.08, 'triangle', d); });
    [1047, 784, 659].forEach(f => { tone(f, f * 0.995, 0.9, 0.12, 'sawtooth', 0.42); tone(f / 2, f / 2, 0.9, 0.06, 'triangle', 0.42); });
    for (let i = 0; i < 46; i++) { const at = 0.45 + Math.random() * 2.1, fade = 1 - at / 3; setTimeout(() => { if (ctx && ctx.state === 'running') burst(1400 + Math.random() * 2600, 0.05 + Math.random() * 0.04, 0.22 * fade); }, at * 1000); }
  },
  boom: () => { burst(220, 0.06, 0.7); tone(120, 30, 0.6, 0.55); }
};
export function play(cue) {
  if (!soundOn()) return;
  const now = performance.now(); if (now - lastAt < 22) return; lastAt = now;
  const c = ensure(); if (!c || !CUES[cue]) return;
  if (c.state === 'suspended') c.resume().then(() => { if (c.state === 'running') CUES[cue](); }).catch(() => {});
  else CUES[cue]();
}
/** لحن دوران لعبة الكراسي؛ يعيد دالة الإيقاف */
export function startMusic() {
  if (!soundOn() || !ensure()) return () => {};
  ctx.resume().catch(() => {});
  const bass = [131, 131, 175, 196], lead = [523, 659, 784, 659, 698, 880, 784, 587];
  let step = 0;
  const beat = () => {
    if (!soundOn() || ctx.state !== 'running') return;
    if (step % 2 === 0) tone(bass[(step >> 2) % 4], bass[(step >> 2) % 4] * 0.98, 0.2, 0.22, 'triangle');
    tone(lead[step % 8], lead[step % 8], 0.12, 0.07, 'square');
    step++;
  };
  const id = setInterval(beat, 180);
  return () => clearInterval(id);
}

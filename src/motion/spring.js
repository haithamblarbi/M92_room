/*
  محرك الحركة — نابض مخمّد بحل تحليلي (نفس المنحنى على 60/120/144Hz).
  مقتبس من Moments في مشروع appautomaton/delineate (MIT) — راجع motion/NOTICE.md
*/
export const MATERIALS = {
  mechanical: { omega: 38, zeta: 0.55 },
  rubber: { omega: 18, zeta: 0.30 },
  taut: { omega: 34, zeta: 0.09 },
  viscous: { omega: 13, zeta: 0.48 },
  fluid: { omega: 11, zeta: 0.32 }
};

export class Spring {
  constructor(initial, spec = 'rubber') {
    this.x = initial; this.v = 0; this.target = initial;
    this.set(spec);
  }
  set(spec) { const p = typeof spec === 'string' ? MATERIALS[spec] : spec; this.omega = p.omega; this.zeta = p.zeta; return this; }
  step(dt, eps = 1e-3) {
    const u = this.x - this.target, v = this.v, w = this.omega, z = Math.min(this.zeta, 0.999);
    if (Math.abs(u) <= eps && Math.abs(v) <= eps * 10) { this.x = this.target; this.v = 0; return false; }
    const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    const b = (v + z * w * u) / wd;
    this.x = this.target + e * (u * c + b * s);
    this.v = e * ((b * wd - u * z * w) * c - (u * wd + b * z * w) * s);
    return true;
  }
  kick(dv) { this.v += dv; }
  snap(value) { this.x = value; this.target = value; this.v = 0; }
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** ضغط/تمدد يحافظ على المساحة: sx * sy = 1 */
export const squash = s => [Math.exp(s), Math.exp(-s)];
export const easeInOutQuint = t => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ساعة واحدة مشتركة: تعمل فقط عندما توجد حركة، وتتوقف تمامًا عند السكون */
const live = new Set();
let raf = 0, last = 0;
function frame(now) {
  // سقف 60 إطارًا حتى على شاشات 120Hz
  if (now - last < 15) { raf = requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  for (const fn of [...live]) if (!fn(dt, now / 1000)) live.delete(fn);
  raf = live.size ? requestAnimationFrame(frame) : 0;
}
/** fn(dt, t) تعيد true ما دامت تتحرك */
export function animate(fn) {
  if (typeof requestAnimationFrame === 'undefined') return () => {};
  live.add(fn);
  if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame); }
  return () => live.delete(fn);
}

/* ضغطة مطاطية لكل الأزرار عبر مستمع واحد */
const SQUISHY = '.primary-btn,.secondary-btn,.outline-btn,.host-button,.icon-btn,.seg button,.pill,.swatch,.tool,.game-card,.zone-card,.fish-token,.cup,.maze-pad button,.control-game,.control-nav,.setup-step';
export function installPressPhysics() {
  if (typeof document === 'undefined' || reducedMotion()) return () => {};
  const springs = new WeakMap();
  let held = null;
  const run = (el, rec) => animate(dt => {
    const moving = rec.s.step(dt);
    const amount = el.classList.contains('game-card') || el.classList.contains('setup-step') ? 0.35 : 1;
    const [sx, sy] = squash(rec.s.x * amount);
    el.style.scale = moving || rec.s.target ? `${(sx * (1 - Math.abs(rec.s.x) * 0.25 * amount)).toFixed(4)} ${(sy * (1 - Math.abs(rec.s.x) * 0.25 * amount)).toFixed(4)}` : '';
    return moving;
  });
  const down = e => {
    const el = e.target.closest?.(SQUISHY); if (!el || el.disabled) return;
    let rec = springs.get(el); if (!rec) { rec = { s: new Spring(0, { omega: 26, zeta: 0.28 }) }; springs.set(el, rec); }
    rec.s.target = 0.09; held = { el, rec }; run(el, rec);
  };
  const up = () => { if (!held) return; held.rec.s.target = 0; held.rec.s.kick(-1.2); run(held.el, held.rec); held = null; };
  document.addEventListener('pointerdown', down); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
}

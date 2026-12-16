/*
  «لحظة» مصغّرة لكل لعبة على بطاقتها (viewBox 200×140).
  كل لحظة: نوابض + draw. تتحرك عند المرور أو اللمس فقط، ثم تنام.
*/
import { Spring, animate, squash, clamp, reducedMotion } from './spring.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (parent, tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  parent.appendChild(n); return n;
};
const set = (n, attrs) => { for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); };
const tf = (n, v) => n.setAttribute('transform', v);
const body = (x, y, s) => { const [sx, sy] = squash(s); return `translate(${x} ${y}) scale(${sx} ${sy})`; };

/* كل مصنع يعيد { springs, hit(on, x, y), draw() } */
const TILES = {
  truefalse(g) {
    const a = new Spring(0, 'rubber'), b = new Spring(0, 'rubber');
    const yes = el(g, 'g'); el(yes, 'circle', { r: 30, class: 'f-ac' }); el(yes, 'path', { d: 'M-13 1L-4 10L14 -9', class: 'n s-ink w6' });
    const no = el(g, 'g'); el(no, 'circle', { r: 30, class: 'f-card s-line' }); el(no, 'path', { d: 'M-10 -10L10 10M10 -10L-10 10', class: 'n s-ink w6' });
    return { springs: [a, b], hit: on => { a.target = on ? 1 : 0; b.target = on ? 1 : 0; a.kick(on ? 4 : 0); }, draw: () => { tf(yes, `translate(136 ${70 - a.x * 10}) scale(${1 + a.x * 0.18})`); tf(no, `translate(64 ${70 + b.x * 10}) scale(${1 - b.x * 0.2})`); } };
  },
  minority(g) {
    const s = new Spring(0, { omega: 8, zeta: 0.5 });
    const dots = Array.from({ length: 9 }, (_, i) => el(g, 'circle', { r: 9, class: i < 2 ? 'f-ac' : 'f-ink' }));
    return { springs: [s], hit: on => { s.target = on ? 1 : 0; }, draw: () => dots.forEach((c, i) => { const mix = [46 + (i % 3) * 54, 40 + Math.floor(i / 3) * 30]; const end = i < 2 ? [48, 54 + i * 32] : [112 + ((i - 2) % 3) * 28, 40 + Math.floor((i - 2) / 3) * 30]; set(c, { cx: mix[0] + (end[0] - mix[0]) * s.x, cy: mix[1] + (end[1] - mix[1]) * s.x }); }) };
  },
  race(g) {
    const runs = [0, 1, 2].map(i => new Spring(0, { omega: 6 - i, zeta: 0.55 }));
    el(g, 'path', { d: 'M168 22V118', class: 'n s-ink w5', 'stroke-dasharray': '6 8' });
    const dots = runs.map((_, i) => { el(g, 'path', { d: `M30 ${40 + i * 30}H158`, class: 'n s-line w5' }); return el(g, 'circle', { r: 11, cy: 40 + i * 30, class: i === 0 ? 'f-ac' : 'f-ink' }); });
    return { springs: runs, hit: on => runs.forEach((r, i) => { r.target = on ? [1, 0.7, 0.45][i] : [0.15, 0.3, 0.05][i]; }), init: () => runs.forEach((r, i) => r.snap([0.15, 0.3, 0.05][i])), draw: () => dots.forEach((c, i) => set(c, { cx: 36 + runs[i].x * 116 })) };
  },
  roulette(g) {
    const rot = new Spring(0, { omega: 5.5, zeta: 0.62 }), pin = new Spring(0, 'taut');
    const w = el(g, 'g');
    for (let i = 0; i < 8; i++) {
      const p = a => `${(52 * Math.sin(a)).toFixed(2)} ${(-52 * Math.cos(a)).toFixed(2)}`;
      el(w, 'path', { d: `M0 0L${p(i * Math.PI / 4)}A52 52 0 0 1 ${p((i + 1) * Math.PI / 4)}Z`, class: ['f-ac', 'f-well', 'f-soft', 'f-well'][i % 4] });
    }
    el(w, 'circle', { r: 11, class: 'f-card s-ac' });
    const n = el(g, 'path', { d: 'M-6 -2H6L0 14Z', class: 'f-ink' });
    return { springs: [rot, pin], hit: on => { if (on) { rot.target += 405; pin.kick(500); } }, draw: () => { tf(w, `translate(100 72) rotate(${rot.x})`); tf(n, `translate(100 12) rotate(${clamp(pin.x - rot.v * 0.03, -35, 35)})`); } };
  },
  decode(g) {
    const word = ['ش', 'ي', 'ف', 'ر', 'ة'], home = [0, 1, 2, 3, 4], mixed = [3, 0, 4, 1, 2];
    const items = word.map((ch, i) => { const s = new Spring(mixed[i], 'rubber'); const lift = new Spring(0, 'rubber'); const n = el(g, 'g'); el(n, 'rect', { x: -14, y: -19, width: 28, height: 38, rx: 7, class: 'f-card s-line' }); el(n, 'text', { y: 7, class: 't-big' }, ch); return { s, lift, n }; });
    return { springs: items.flatMap(o => [o.s, o.lift]), hit: on => items.forEach((o, i) => { o.s.target = on ? home[i] : mixed[i]; o.lift.kick(on ? -150 - i * 30 : 80); }), draw: () => items.forEach(o => tf(o.n, `translate(${164 - o.s.x * 32} ${70 + o.lift.x})`)) };
  },
  bomb(g) {
    const sh = new Spring(0, 'taut'), p = new Spring(0, 'rubber');
    const b = el(g, 'g'); el(b, 'path', { d: 'M18 -28Q30 -52 50 -42', class: 'n s-ink w3' }); el(b, 'circle', { r: 36, class: 'f-ink' }); el(b, 'rect', { x: 7, y: -39, width: 20, height: 14, rx: 3, class: 'f-ink', transform: 'rotate(32 17 -32)' }); el(b, 'text', { y: 8, class: 't-big t-inv t-mono' }, '09');
    const f = el(g, 'circle', { r: 4, class: 'f-ac' });
    return { springs: [sh, p], hit: on => { if (on) { sh.kick(900); p.target = 0.14; p.kick(2); } else p.target = 0; }, draw: () => { tf(b, `translate(${96 + sh.x * 0.3} 80) rotate(${sh.x * 0.35}) scale(${squash(p.x * 0.5).join(' ')})`); set(f, { cx: 146 + sh.x, cy: 38, r: 4 + Math.abs(p.x) * 30 }); } };
  },
  protection(g) {
    const shield = new Spring(0, 'rubber'), rock = new Spring(0, { omega: 12, zeta: 0.8 });
    const r = el(g, 'circle', { r: 9, class: 'f-ink' });
    const sh = el(g, 'path', { d: 'M-46 8Q0 -26 46 8', class: 'n s-ac w6' });
    [0, 1, 2].forEach(i => el(g, 'rect', { x: 46 + i * 38, y: 98, width: 32, height: 26, rx: 6, class: i === 1 ? 'f-soft' : 'f-well s-line' }));
    let t;
    return { springs: [shield, rock], hit: on => { clearTimeout(t); rock.target = on ? 1 : 0; if (on) t = setTimeout(() => { shield.kick(260); rock.target = 0.35; }, 190); }, draw: () => { set(r, { cx: 160 - rock.x * 60, cy: 14 + rock.x * 50 }); tf(sh, `translate(100 ${80 + shield.x})`); } };
  },
  maze(g) {
    // متاهة بجدران رفيعة (الشكل الأصلي): نقطة دائرية تنزلق في الممر بسرعة ثابتة مع أثر خفيف وتتوقف عند المخرج
    el(g, 'path', { d: 'M40 20H86M114 20H160V120H40V20M40 100H120M80 80H160M40 60H120M80 40H160', class: 'n s-line w4' });
    const pts = [[60, 110], [140, 110], [140, 90], [60, 90], [60, 70], [140, 70], [140, 50], [60, 50], [60, 30], [100, 30], [100, 8]];
    const d = pts.map((q, i) => (i ? 'L' : 'M') + q[0] + ' ' + q[1]).join('');
    const trail = el(g, 'path', { d, class: 'n s-ac', style: 'stroke-width:4;opacity:.35' });
    const L = trail.getTotalLength();
    set(trail, { 'stroke-dasharray': `${L} ${L}`, 'stroke-dashoffset': L });
    el(g, 'circle', { cx: 100, cy: 8, r: 3.5, class: 'f-ink' });
    const halo = el(g, 'circle', { r: 11, class: 'f-ac', style: 'opacity:.2' });
    const dot = el(g, 'circle', { r: 6.5, class: 'f-ac' });
    const p = new Spring(0, { omega: 5, zeta: 1 });
    let raf = 0, k = 0, want = 0, last = 0;
    const tick = t => { // تقدّم خطي ثابت السرعة عبر الهدف، والنابض يليّن البداية والنهاية
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      k += Math.sign(want - k) * Math.min(Math.abs(want - k), dt * 0.55);
      p.target = k; if (k !== want) raf = requestAnimationFrame(tick);
    };
    return {
      springs: [p],
      hit: (on, wake) => { want = on ? 1 : 0; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(function f(t) { tick(t); wake && wake(); if (k !== want) raf = requestAnimationFrame(f); }); },
      stop: () => cancelAnimationFrame(raf),
      draw: () => {
        const u = clamp(p.x, 0, 1), pt = trail.getPointAtLength(u * L);
        set(trail, { 'stroke-dashoffset': L * (1 - u) });
        set(dot, { cx: pt.x, cy: pt.y }); set(halo, { cx: pt.x, cy: pt.y, r: u > 0.005 && u < 0.995 ? 10 + 2 * Math.sin(performance.now() / 150) : 0 });
      }
    };
  },
  fishing(g) {
    const water = new Spring(0, 'fluid'), jump = new Spring(0, { omega: 9, zeta: 0.28 });
    const fish = el(g, 'g'); el(fish, 'path', { d: 'M-22 0Q-4 -18 18 0Q-4 18 -22 0ZM14 0L30 -12V12Z', class: 'f-ink' }); el(fish, 'circle', { cx: -10, cy: -3, r: 2.5, class: 'f-card' });
    const w = el(g, 'path', { class: 'f-water' });
    return { springs: [water, jump], hit: on => { jump.target = on ? -46 : 0; water.kick(on ? 110 : -60); }, draw: () => { tf(fish, `translate(100 ${100 + jump.x}) rotate(${clamp(jump.v * 0.12, -40, 40)})`); const a = water.x + 7; w.setAttribute('d', `M-4 ${92}Q21 ${92 - a * 1.6} 48 92T100 92T152 92T204 92V144H-4Z`); } };
  },
  'm92-round'(g) {
    // سبع مراحل: حلقة تقدّم حول الرقم وسبع خانات تضيء تباعًا
    const C = 2 * Math.PI * 34, pos = new Spring(0, { omega: 3.2, zeta: 1 });
    el(g, 'circle', { cx: 100, cy: 58, r: 34, class: 'n', style: 'stroke:var(--soft);stroke-width:9' });
    const arc = el(g, 'circle', { cx: 100, cy: 58, r: 34, class: 'n s-ac', transform: 'rotate(-90 100 58)', style: `stroke-width:9;stroke-dasharray:${C} ${C}` });
    const num = el(g, 'text', { class: 't-big t-mono', style: 'font-size:34px' }, '1');
    const chips = Array.from({ length: 7 }, (_, i) => el(g, 'rect', { x: 19 + i * 24, y: 108, width: 18, height: 12, rx: 6, class: 'f-soft' }));
    return {
      springs: [pos],
      hit: on => { pos.target = on ? 6 : 0; },
      draw: () => {
        const p = clamp(pos.x, 0, 6), frac = p - Math.floor(p), st = Math.round(p);
        set(arc, { 'stroke-dashoffset': C * (1 - (p + 1) / 7) });
        chips.forEach((c, i) => set(c, { class: i <= st ? 'f-ac' : 'f-soft' }));
        num.textContent = String(st + 1);
        tf(num, `translate(100 71) scale(${1 + 0.12 * Math.sin(frac * Math.PI)})`);
      }
    };
  },
  chairs(g) {
    const rot = new Spring(0, { omega: 5, zeta: 0.45 }), s = new Spring(0, 'rubber');
    const ring = el(g, 'g'); const chairs = [0, 1, 2, 3, 4].map(i => el(ring, 'path', { d: 'M-8 -14V12M-8 1H9V12', class: i ? 'n s-ink w5' : 'n s-ac w5' }));
    return { springs: [rot, s], hit: on => { rot.target += on ? 288 : 0; s.kick(on ? 2.4 : 0); }, draw: () => chairs.forEach((c, i) => { const a = (rot.x + i * 72) * Math.PI / 180; tf(c, body(100 + Math.cos(a) * 54, 70 + Math.sin(a) * 40, s.x)); }) };
  },
  typing(g) {
    const keys = ['M', '9', '2'].map((ch, i) => { const s = new Spring(0, 'rubber'); const n = el(g, 'g'); el(n, 'rect', { x: -22, y: -22, width: 44, height: 44, rx: 10, class: i === 1 ? 'f-ac' : 'f-card s-line' }); el(n, 'text', { y: 9, class: `t-big t-mono ${i === 1 ? 't-onac' : ''}` }, ch); return { s, n }; });
    let ts = [];
    const clear = () => ts.forEach(clearTimeout);
    return { springs: keys.map(k => k.s), hit: (on, wake) => { clear(); if (on) ts = keys.map((k, i) => setTimeout(() => { k.s.kick(150); wake(); }, i * 110)); }, stop: clear, draw: () => keys.forEach((k, i) => tf(k.n, body(48 + i * 52, 70 + k.s.x, k.s.x * 0.02))) };
  },
  guess(g) {
    const flip = new Spring(0, 'rubber');
    const c = el(g, 'g'); const r = el(c, 'rect', { x: -38, y: -46, width: 76, height: 92, rx: 12, class: 'f-card s-line' }); const t = el(c, 'text', { y: 20, class: 't-huge' }, '؟');
    return { springs: [flip], hit: on => { flip.target = on ? 1 : 0; }, draw: () => { const k = Math.cos(flip.x * Math.PI); const back = flip.x > 0.5; t.textContent = back ? '✓' : '؟'; r.setAttribute('class', back ? 'f-ac' : 'f-card s-line'); t.setAttribute('class', back ? 't-huge t-onac' : 't-huge'); tf(c, `translate(100 70) scale(${Math.max(0.04, Math.abs(k))} ${1 + (1 - Math.abs(k)) * 0.12})`); } };
  },
  drawguess(g) {
    const p = new Spring(0, { omega: 7, zeta: 0.6 });
    el(g, 'rect', { x: 26, y: 18, width: 148, height: 104, rx: 12, class: 'f-card s-line' });
    const d = el(g, 'path', { d: 'M48 92C60 40 84 36 92 68S118 108 128 70S146 44 156 54', class: 'n s-ac w5', pathLength: 100, 'stroke-dasharray': '100 100' });
    const pen = el(g, 'circle', { r: 6, class: 'f-ink' });
    return { springs: [p], hit: on => { p.target = on ? 0 : 1; }, init: () => p.snap(1), draw: () => { const k = clamp(p.x, 0, 1); d.setAttribute('stroke-dashoffset', 100 - k * 100); const at = d.getPointAtLength?.(d.getTotalLength() * k / 1) ; if (at) set(pen, { cx: at.x, cy: at.y }); } };
  },
  words(g) {
    const items = ['ك', 'ل', 'م', 'ة'].map((ch, i) => { const s = new Spring(0, 'rubber'); const n = el(g, 'g'); el(n, 'circle', { r: 19, class: 'f-card s-line' }); el(n, 'text', { y: 7, class: 't-big' }, ch); return { s, n, i }; });
    return { springs: items.map(o => o.s), hit: on => items.forEach(o => { o.s.target = on ? 1 : 0; }), draw: () => items.forEach(o => { const i = o.i, k = o.s.x; const x0 = [56, 138, 84, 132][i], y0 = [44, 42, 98, 94][i]; tf(o.n, body(x0 + (163 - i * 42 - x0) * k, y0 + (70 - y0) * k, clamp(o.s.v * 0.05, -0.25, 0.25))); }) };
  },
  capitals(g) {
    const spin = new Spring(0, { omega: 6, zeta: 0.4 });
    el(g, 'circle', { cx: 100, cy: 70, r: 48, class: 'f-well s-ink w3' });
    const m = [0, 1, 2].map(() => el(g, 'ellipse', { cx: 100, cy: 70, ry: 48, class: 'n s-line w3' }));
    el(g, 'path', { d: 'M52 70H148M60 46H140M60 94H140', class: 'n s-line' });
    const pin = el(g, 'path', { d: 'M0 0C-14 -16 -12 -30 0 -30S14 -16 0 0Z', class: 'f-ac' });
    return { springs: [spin], hit: on => { spin.target += on ? 2 : 0; if (!on) spin.kick(-2); }, draw: () => { m.forEach((e, i) => e.setAttribute('rx', Math.abs(48 * Math.cos((spin.x + i / 3) * Math.PI)))); tf(pin, `translate(112 ${64 - Math.min(26, Math.abs(spin.v) * 9)})`); } };
  },
  feud(g) {
    // ثلاث خانات بينها فراغ واضح: تمتلئ بلون الثيم من المنتصف ثم يظهر الرقم دون أي تشويه للنص
    const rows = [46, 28, 14].map((pts, i) => {
      const s = new Spring(0, { omega: 11, zeta: 0.78 }), n = el(g, 'g');
      el(n, 'rect', { x: -62, y: -14, width: 124, height: 28, rx: 9, class: 'f-card s-line w3' });
      const fill = el(n, 'rect', { x: -62, y: -14, width: 124, height: 28, rx: 9, class: 'f-ac', style: 'stroke:none' });
      const t = el(n, 'text', { y: 6, class: 't-mid t-mono' });
      return { s, n, fill, t, pts, i };
    });
    let ts = [];
    const clear = () => ts.forEach(clearTimeout);
    return {
      springs: rows.map(r => r.s),
      hit: (on, wake) => { clear(); ts = rows.map((o, i) => setTimeout(() => { o.s.target = on ? 1 : 0; wake(); }, i * 110)); },
      stop: clear,
      draw: () => rows.forEach(o => {
        const k = clamp(o.s.x, 0, 1.08), shown = k > 0.5;
        tf(o.n, `translate(100 ${32 + o.i * 38})`);
        tf(o.fill, `scale(${Math.max(0.001, k)} 1)`); o.fill.setAttribute('visibility', k < 0.03 ? 'hidden' : 'visible');
        o.t.setAttribute('class', shown ? 't-mid t-mono t-onac' : 't-mid t-mono');
        o.t.textContent = shown ? String(o.pts) : `${o.i + 1}`;
        tf(o.t, `scale(${1 + 0.18 * Math.sin(clamp(k, 0, 1) * Math.PI)})`);
      })
    };
  }
};

export function mountTile(svg, id, host) {
  const make = TILES[id]; if (!make) return () => {};
  const g = el(svg, 'g');
  const tile = make(g);
  tile.init?.();
  let stop = () => {};
  const wake = () => { stop(); stop = animate(dt => { let m = false; for (const s of tile.springs) m = s.step(dt) || m; tile.draw(); return m; }); };
  tile.draw();
  let on = false;
  const hover = v => { if (v === on || reducedMotion()) return; on = v; tile.hit(v, wake); wake(); };
  const enter = () => hover(true), leave = () => hover(false);
  host.addEventListener('pointerenter', enter); host.addEventListener('pointerleave', leave);
  host.addEventListener('focus', enter); host.addEventListener('blur', leave);
  // على الهاتف لا يوجد مرور: تتحرك البطاقة عند دخولها منتصف الشاشة
  let io = null;
  if (window.matchMedia?.('(hover: none)').matches && typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(([e]) => hover(e.isIntersecting), { threshold: 0.85 }); io.observe(host);
  }
  return () => { stop(); tile.stop?.(); io?.disconnect(); host.removeEventListener('pointerenter', enter); host.removeEventListener('pointerleave', leave); host.removeEventListener('focus', enter); host.removeEventListener('blur', leave); g.remove(); };
}

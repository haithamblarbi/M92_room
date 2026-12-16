import React, { useEffect, useReducer, useRef } from 'react';
import { Crown } from 'lucide-react';
import { clean, dirOf, isHost } from './text.js';
import { readValidatedStorage } from './storage.js';
import { Avatar } from './avatars.jsx';
import { celebrate } from './Celebrate.jsx';
import { loadRound, saveRound } from './round-store.js';

/* مكونات ودوال مشتركة بين الألعاب */

export const HOST = 'Majah92';
/** عشوائية عادلة بلا انحياز (للعجلة والمقاعد والرموز) */
export const rnd = n => {
  const c = globalThis.crypto; if (!c?.getRandomValues || n < 2) return Math.floor(Math.random() * n);
  const limit = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
  do c.getRandomValues(a); while (a[0] >= limit);
  return a[0] % n;
};
export const pick = a => a[rnd(a.length)];
export const useForce = () => useReducer(x => x + 1, 0)[1];
export const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** اسم مشاهد/كلمة: يضبط الاتجاه تلقائيًا كي لا تنقلب الأرقام والرموز في الواجهة المختلطة */
export const T = ({ children, className }) => <bdi dir="auto" className={className}>{clean(children)}</bdi>;
export { dirOf };

export function Shell({ title, side, sideTitle = 'إعدادات الجولة', sideEyebrow = 'لوحة المضيف', children }) {
  return <>
    <section className="play-panel">
      <div className="panel-heading"><div><span className="eyebrow">منطقة اللعب</span><h2>{title}</h2></div></div>
      {children}
    </section>
    <aside className="side-panel">
      <div className="panel-heading"><div><span className="eyebrow">{sideEyebrow}</span><h3>{sideTitle}</h3></div><Crown size={20} aria-hidden="true" /></div>
      {side}
    </aside>
  </>;
}

export const Row = ({ k, v }) => <div className="setting-row"><span>{k}</span><strong>{v}</strong></div>;

export const Person = ({ name, i, end }) => <div className="person-row">
  <Avatar name={name} className="person-avatar" />
  <T>{name}</T>
  <span style={{ marginRight: 'auto' }}>{end}</span>
</div>;

/** مجموعة أزرار اختيار (segmented) */
export function Seg({ value, options, onChange, label }) {
  return <div className="seg-wrap">
    {label && <span className="seg-label">{label}</span>}
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  </div>;
}

export const HOST_NAME = 'المضيف';
export const sound = type => window.dispatchEvent(new CustomEvent('m92:game-sound', { detail: { type } }));
export const ranked = scores => Object.entries(scores).sort((a, b) => b[1] - a[1]);

export function Ranking({ scores, unit = '', limit = 8 }) {
  const list = ranked(scores);
  if (!list.length) return <p className="gm-hint">لا توجد نقاط بعد.</p>;
  return list.slice(0, limit).map(([n, p], i) => <Person key={n} name={n} i={i} end={<strong>{p}{unit}</strong>} />);
}

/** شريط الفوز: يقفز بضغط مطاطي */
export function Winner({ children, tone = 'win' }) {
  const ref = React.useRef(null);
  React.useEffect(() => { if (tone === 'win' && ref.current) celebrate({ text: ref.current.textContent, label: 'مبروك' }); }, [tone]);
  return <div ref={ref} className={`winner-banner ${tone}`} role="status">{children}</div>;
}

/**
 * مؤقتات تعتمد على وقت انتهاء حقيقي (لا تتأخر إن كانت النافذة في الخلفية)
 * وتُلغى تلقائيًا عند مغادرة اللعبة.
 */
export function useClock() {
  const ref = useRef(null);
  if (!ref.current) {
    const ids = new Set();
    const stop = () => { ids.forEach(id => { clearTimeout(id); clearInterval(id); }); ids.clear(); };
    ref.current = {
      stop,
      later(ms, fn) { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); return id; },
      countdown(seconds, onTick, onEnd) {
        const end = performance.now() + seconds * 1000; let shown = Math.ceil(seconds);
        const id = setInterval(() => {
          const left = Math.max(0, (end - performance.now()) / 1000), whole = Math.ceil(left);
          if (whole !== shown) { shown = whole; if (whole > 0 && whole <= 3) sound('countdown'); }
          onTick(left);
          if (left <= 0) { clearInterval(id); ids.delete(id); onEnd(); }
        }, 100);
        ids.add(id);
      }
    };
  }
  useEffect(() => ref.current.stop, []);
  return ref.current;
}

export const options = id => readValidatedStorage('m92_game_options', {}, 'object')[id] || {};
export const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
export const hostOnly = (sender, fn) => (isHost(sender, HOST) ? fn() : 'هذا الأمر للمضيف فقط');
/**
 * حالة اللعبة. مع save تُحفظ الجولة الجارية وتُستعاد:
 *   id        مفتاح الحفظ
 *   active(d) هل توجد جولة تستحق الحفظ؟
 *   config    مفاتيح تأتي دائمًا من الإعدادات الحالية لا من النسخة المحفوظة
 *   skip      مفاتيح مؤقتة لا تُحفظ (مؤقتات وقنوات)
 *   fix(d)    تصحيح بعد الاستعادة، و resume(d) لإعادة تشغيل المؤقتات
 */
const liveRounds = new Map();
/** هل في اللعبة جولة جارية الآن؟ (تقرأ الحالة الحية لا المحفوظة) */
export const isRoundActive = id => { try { return Boolean(liveRounds.get(id)?.active()); } catch { return false; } };
/** إنهاء الجولة الجارية فورًا: لا تُحفظ ولا تُستعاد */
export const endRound = id => { liveRounds.get(id)?.end(); saveRound(id, null); };
export function useGame(init, save) {
  const ref = useRef(null), restored = useRef(false), options_ = useRef(save), pending = useRef(0), killed = useRef(false);
  options_.current = save;
  if (!ref.current) {
    const fresh = init(), saved = save && loadRound(save.id);
    if (saved) {
      const current = Object.fromEntries((save.config || []).map(k => [k, fresh[k]]));
      Object.assign(fresh, saved, current);
      save.fix?.(fresh); restored.current = true;
    }
    ref.current = fresh;
  }
  const flush = () => {
    clearTimeout(pending.current); pending.current = 0;
    const o = options_.current, d = ref.current; if (!o) return;
    if (killed.current || !o.active(d)) { saveRound(o.id, null); return; }
    saveRound(o.id, Object.fromEntries(Object.entries(d).filter(([k]) => !o.config?.includes(k) && !o.skip?.includes(k))));
  };
  const first = useRef(null);
  if (!first.current) first.current = save?.resume;
  useEffect(() => {
    if (!options_.current) return undefined;
    if (restored.current) { restored.current = false; first.current?.(ref.current); }
    const id = options_.current.id;
    liveRounds.set(id, { active: () => !killed.current && options_.current.active(ref.current), end: () => { killed.current = true; } });
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); liveRounds.delete(id); };
  }, []);
  useEffect(() => { if (options_.current && !pending.current) pending.current = setTimeout(flush, 500); });
  return ref.current;
}

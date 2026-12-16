import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Spring, animate, reducedMotion } from './spring.js';

/** عدّاد ميكانيكي: كل خانة بكرة تنزلق إلى رقمها مع تجاوز خفيف */
export function Odometer({ value, pad = 0 }) {
  const text = String(Math.max(0, Math.round(Number(value) || 0))).padStart(pad, '0');
  return <span className="odo" dir="ltr" role="text" aria-label={text}>
    {[...text].map((ch, i) => <span className="odo-slot" key={text.length - i} aria-hidden="true">
      <span className="odo-reel" style={{ transform: `translateY(${-Number(ch)}em)` }}>
        {'0123456789'.split('').map(n => <b key={n}>{n}</b>)}
      </span>
    </span>)}
  </span>;
}

/** مؤقت «المدّ»: سائل ينخفض، والأرقام تنقلب قطبيتها عند خط الماء */
export function TideTimer({ left, total, running = true, label = 'ثانية', urgentAt = 5 }) {
  const level = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const shown = String(Math.ceil(Math.max(0, left))).padStart(2, '0');
  const face = <><strong dir="ltr">{shown}</strong><small>{label}</small></>;
  return <div className={`tide ${running && left > 0 && left <= urgentAt ? 'urgent' : ''}`} role="timer" aria-label={`${shown} ${label}`} style={{ '--level': level }}>
    <div className="tide-face">{face}</div>
    <div className="tide-fill" aria-hidden="true"><div className="tide-face">{face}</div></div>
  </div>;
}

/** شريط تبويبات لزج: الحافة الخلفية تتأخر عن الأمامية فيستطيل المؤشر ثم يرتد */
export function GooTabs({ items, value, onChange, label, render = c => c }) {
  const wrap = useRef(null), blob = useRef(null), edges = useRef(null), timer = useRef(0);
  const place = (instant) => {
    const box = wrap.current, el = box?.querySelector('[aria-pressed="true"]'), b = blob.current;
    if (!el || !b) return;
    const l = el.offsetLeft, r = l + el.offsetWidth;
    b.style.top = `${el.offsetTop}px`; b.style.height = `${el.offsetHeight}px`;
    const draw = () => { const [a, z] = edges.current; b.style.left = `${a.x}px`; b.style.width = `${Math.max(8, z.x - a.x)}px`; };
    if (!edges.current || instant || reducedMotion()) {
      edges.current = [new Spring(l, 'viscous'), new Spring(r, 'viscous')]; draw(); return;
    }
    const [a, z] = edges.current, forward = l > a.target;
    const lead = forward ? z : a, tail = forward ? a : z;
    lead.set({ omega: 22, zeta: 0.55 }).target = forward ? r : l;
    clearTimeout(timer.current);
    const go = () => animate(dt => { const m1 = a.step(dt, 0.05), m2 = z.step(dt, 0.05); draw(); return m1 || m2; });
    timer.current = setTimeout(() => { tail.set({ omega: 18, zeta: 0.42 }).target = forward ? l : r; go(); }, 75);
    go();
  };
  const itemsKey = items.join('|');
  useLayoutEffect(() => { place(false); }, [value, itemsKey]);
  useEffect(() => {
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => place(true)) : null;
    ro?.observe(wrap.current);
    return () => { ro?.disconnect(); clearTimeout(timer.current); };
  }, []);
  return <div className="goo-tabs" ref={wrap} role="group" aria-label={label}>
    <span className="goo-blob" ref={blob} aria-hidden="true" />
    {items.map(c => <button key={c} type="button" className="category-tab" aria-pressed={c === value} onClick={() => onChange(c)}>{render(c)}</button>)}
  </div>;
}

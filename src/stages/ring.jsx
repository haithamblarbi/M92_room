import React, { useEffect, useRef, useState } from 'react';
import { T } from '../ui.jsx';
import { Avatar } from '../avatars.jsx';
import { animate, reducedMotion } from '../motion/spring.js';
import { ringLayout } from './ring-layout.js';

/** حتى هذا العدد من اللاعبين يدور الواقفون حول الكراسي */
const WALKERS = 30;
/** من هذا الحجم فأكبر يُرسم الكرسي كاملًا، ودونه خانة دائرية برقم */
const FULL_CHAIR = 54;
const PAGE_MS = 4000;

function ChairArt() {
  return <svg className="chair-art" viewBox="0 0 64 64" aria-hidden="true">
    <path className="legs" d="M15 40V60M49 40V60M20 38V52M44 38V52" />
    <rect className="back" x="14" y="3" width="36" height="25" rx="9" />
    <path className="posts" d="M20 27V36M44 27V36" />
    <rect className="seat" x="8" y="33" width="48" height="12" rx="6" />
  </svg>;
}

/** الساحة الدائرية: تكبر مع العدد ثم تصغر الكراسي، وما زاد على الصفحة يتناوب */
export function Arena({ d, center, onSit }) {
  const box = useRef(null), count = d.seats.length;
  const [width, setWidth] = useState(0), [page, setPage] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure); watch.observe(el); return () => watch.disconnect();
  }, []);
  const walkers = d.alive.length <= WALKERS;
  const largest = count <= 14 ? 580 : count <= 60 ? 720 : 920;
  const side = Math.min(width || largest, largest);
  const { cell, perView, positions } = ringLayout(count, side, walkers);
  const ordered = [...d.seats].sort((a, b) => a - b);
  const pages = Math.max(1, Math.ceil(count / perView)), at = page % pages;
  useEffect(() => {
    if (pages < 2) return undefined;
    const id = setInterval(() => setPage(p => p + 1), PAGE_MS); return () => clearInterval(id);
  }, [pages]);
  const shown = ordered.slice(at * perView, (at + 1) * perView);
  const spots = positions(shown.length);
  const percent = v => `${v / side * 100}%`;
  const spotOf = new Map(shown.map((n, i) => [n, spots[i]]));

  const walkAt = i => { const a = i / d.alive.length * Math.PI * 2 + (d.spin || 0); return { left: `${50 + 44 * Math.sin(a)}%`, top: `${50 - 44 * Math.cos(a)}%` }; };
  const moving = d.phase === 'music', open = d.phase === 'sit', full = cell >= FULL_CHAIR;
  useEffect(() => {
    if (!moving || !walkers || reducedMotion()) return undefined;
    return animate(dt => {
      d.spin = (d.spin || 0) + dt * 0.9;
      box.current?.querySelectorAll('[data-walk]').forEach(el => Object.assign(el.style, walkAt(Number(el.dataset.walk))));
      return true;
    });
  });

  return <div className="arena-wrap">
    {pages > 1 && <p className="arena-page">الكراسي <b dir="ltr">{shown[0]} – {shown[shown.length - 1]}</b><small>مجموعة {at + 1} من {pages}</small></p>}
    <div ref={box} className={`chair-arena ${moving ? 'spinning' : 'stopped'} ${full ? 'full' : 'compact'}`} style={{ maxWidth: largest, '--cell': `${cell / side * 100}cqi` }}>
      <svg className="floor" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" />{walkers && <circle cx="100" cy="100" r="88" className="track" />}<circle cx="100" cy="100" r="30" /></svg>
      {width > 0 && shown.map(n => {
        const who = d.seatMap[n], spot = spotOf.get(n);
        return <div key={n} className={`chair ${who ? 'occupied' : ''} ${open ? 'open' : 'hidden-number'}`} style={{ left: percent(spot.x), top: percent(spot.y) }} title={who || ''}>
          {who ? <Avatar name={who} /> : full ? <ChairArt /> : null}<b>{open ? n : '?'}</b>{full && cell >= 64 && count <= 14 && <small>{who ? <T>{who}</T> : open ? 'متاح' : ''}</small>}
        </div>;
      })}
      {walkers && d.alive.map((p, i) => (d.sat.has(p) ? null : <button type="button" key={p} className="walker" style={walkAt(i)} data-walk={i} disabled={!open} onClick={() => onSit(p)} title={p}>
        <Avatar name={p} /><small><T>{p}</T></small></button>))}
      <div className="spin-center">{center}</div>
    </div>
  </div>;
}

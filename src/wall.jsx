import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, ChevronLeft, Pause, Play } from 'lucide-react';
import { Avatar } from './avatars.jsx';
import { clean } from './text.js';

/**
 * لوحة اللاعبين: تعرض الجميع بصورهم وأسمائهم، صفحة بعد صفحة.
 * tag(name) يعيد ما يظهر بجانب الاسم (مثل رقم الكرسي).
 */
export function Wall({ names, title, tag, tone = '', rows = 6, seconds = 5 }) {
  const box = useRef(null);
  const [columns, setColumns] = useState(4), [page, setPage] = useState(0), [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!box.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setColumns(Math.max(2, Math.floor(entry.contentRect.width / 150))));
    ro.observe(box.current); return () => ro.disconnect();
  }, []);
  const size = columns * rows, pages = Math.max(1, Math.ceil(names.length / size)), current = page % pages;
  useEffect(() => {
    if (paused || pages < 2) return undefined;
    const id = setTimeout(() => setPage(current + 1), seconds * 1000); return () => clearTimeout(id);
  }, [current, pages, paused, seconds]);
  return <section className={`wall ${tone}`} ref={box} aria-label={title}>
    <header><h4>{title} <b>{names.length}</b></h4>
      {pages > 1 && <div className="wall-pager" dir="ltr">
        <button type="button" aria-label="الصفحة السابقة" onClick={() => setPage((current - 1 + pages) % pages)}><ChevronLeft size={15} /></button>
        <span>{current + 1} / {pages}</span>
        <button type="button" aria-label="الصفحة التالية" onClick={() => setPage(current + 1)}><ChevronRight size={15} /></button>
        <button type="button" aria-label={paused ? 'تشغيل التقليب' : 'إيقاف التقليب'} aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? <Play size={13} /> : <Pause size={13} />}</button>
      </div>}
    </header>
    <ul style={{ '--cols': columns }}>{names.slice(current * size, (current + 1) * size).map(name => <li key={name}>
      <Avatar name={name} /><bdi dir="auto" title={clean(name)}>{clean(name)}</bdi>{tag?.(name)}
    </li>)}</ul>
  </section>;
}

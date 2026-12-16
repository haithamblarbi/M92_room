import React, { useEffect, useRef, useState } from 'react';
import { Shuffle, Square, Play, Pause, X, Trophy } from 'lucide-react';
import { readAutoSettings, writeAutoSettings } from './autoplay-state.js';
import { games } from './catalog.jsx';

/** ألعاب لا يمكن تشغيلها دون مضيف يرسم أو يختار بيده */
const MANUAL = new Set(['drawguess']);
const PLAYABLE = games.filter(g => !MANUAL.has(g.id));
export const pickRandomGame = (currentId, ids = null) => {
  let pool = PLAYABLE.filter(g => !ids || ids.includes(g.id));
  if (!pool.length) pool = PLAYABLE;
  const others = pool.filter(g => g.id !== currentId);
  const list = others.length ? others : pool;
  return list[Math.floor(Math.random() * list.length)] || null;
};

/** يقرر ما يُضغط بحسب نص الزر، دون معرفة داخلية بكل لعبة */
const START = /^(ابدأ|أدر|لعبة جديدة|متاهة جديدة|جولة|إعادة تشغيل|الجولة)/;
const REVEAL = /^(اكشف|كشف)/;
const NEXT = /^(السؤال التالي|الدولة التالية|المرحلة التالية|كلمة جديدة|إنهاء الجولة)/;

export function chooseAction(labels, stableMs) {
  const find = re => labels.find(l => re.test(l.text) && !l.disabled);
  if (stableMs >= 6000) { const s = find(START); if (s && !/^الجولة جارية/.test(s.text)) return s; }
  if (stableMs >= 20000) return find(REVEAL) || find(NEXT) || null;
  return null;
}

export function useAutopilot({ on, inGame, gameId, next, minutes = 5, totalMin = 0, startedAt = 0, onFinish }) {
  const state = useRef({ sig: '', changed: 0, started: 0, id: null });
  const latest = useRef({});
  latest.current = { inGame, gameId, next, onFinish };
  useEffect(() => {
    if (!on) return undefined;
    let lock = null;
    try { navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); } catch {}
    const s = state.current; s.started = Date.now(); s.changed = Date.now(); s.sig = '';
    const limit = minutes * 60000, total = totalMin * 60000, t0 = startedAt || Date.now();
    const tick = () => {
      const { inGame: ig, gameId: gid, next: go, onFinish: fin } = latest.current;
      const now = Date.now();
      if (total && now - t0 > total) { fin?.(); return; }
      if (!ig) return;
      if (s.id !== gid) { s.id = gid; s.started = now; s.changed = now; s.sig = ''; return; }
      const panel = document.querySelector('.play-panel');
      if (!panel) return;
      const sig = panel.textContent;
      if (sig !== s.sig) { s.sig = sig; s.changed = now; }
      const stable = now - s.changed, elapsed = now - s.started;
      if ((elapsed > limit && stable > 4000) || elapsed > limit * 2 || stable > 90000) { go(); return; }
      const labels = [...panel.querySelectorAll('.actions button')].map(b => ({ el: b, text: b.textContent.trim(), disabled: b.disabled }));
      const pick = chooseAction(labels, stable);
      if (pick) { pick.el.click(); s.changed = now; }
    };
    const timer = setInterval(tick, 1000);
    const resume = () => { if (document.visibilityState === 'visible' && !lock) try { navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); } catch {} };
    document.addEventListener('visibilitychange', resume);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', resume); try { lock?.release(); } catch {} };
  }, [on, minutes, totalMin, startedAt]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function AutopilotPill({ game, onStop, onPause, paused, startedAt, totalMin, pausedAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const t = Math.max(0, Math.floor(((paused ? pausedAt : now) - startedAt) / 1000)), left = totalMin ? Math.max(0, totalMin * 60 - t) : null;
  const fmt = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  return <div className="auto-pill" role="status"><Shuffle size={15} aria-hidden="true" /><span>{paused ? 'متوقف مؤقتًا' : 'تشغيل تلقائي'}{game ? ` · ${game.title}` : ''}</span><b dir="ltr">{left == null ? fmt(t) : `-${fmt(left)}`}</b><button type="button" className="pause" onClick={onPause}>{paused ? <><Play size={13} /> استئناف</> : <><Pause size={13} /> إيقاف مؤقت</>}</button><button type="button" onClick={onStop}><Square size={13} /> إنهاء</button></div>;
}

const MINUTES = [3, 5, 10, 15], TOTALS = [[0, 'بلا حد'], [30, '30 دقيقة'], [60, 'ساعة'], [120, 'ساعتان'], [180, '3 ساعات']];

/** نافذة إعداد التشغيل التلقائي: الألعاب والمدة والنقاط */
export function AutoSetup({ onStart, onClose }) {
  const [s, setS] = useState(readAutoSettings);
  const [pickMode, setPickMode] = useState(Boolean(s.games));
  const [chosen, setChosen] = useState(() => new Set(s.games || PLAYABLE.map(g => g.id)));
  const toggle = id => setChosen(old => { const n = new Set(old); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const start = () => {
    const ids = pickMode ? [...chosen] : null;
    const out = { ...s, games: ids && ids.length && ids.length < PLAYABLE.length ? ids : null };
    writeAutoSettings(out); onStart(out);
  };
  const seg = (items, value, set, fmt = x => x) => <div className="opt-seg">{items.map(it => { const v = Array.isArray(it) ? it[0] : it, label = Array.isArray(it) ? it[1] : fmt(it); return <button type="button" key={v} className={value === v ? 'on' : ''} onClick={() => set(v)}>{label}</button>; })}</div>;
  return <div className="rules-backdrop" onClick={onClose}><section className="rules-modal auto-setup" role="dialog" aria-modal="true" aria-label="إعداد التشغيل التلقائي" onClick={e => e.stopPropagation()}>
    <button type="button" className="icon-btn rules-x" aria-label="إغلاق" onClick={onClose}><X size={18} /></button>
    <span className="rules-icon"><Shuffle size={30} aria-hidden="true" /></span>
    <h2>التشغيل التلقائي</h2>
    <p className="rules-desc">يشغّل الجولات بنفسه وأنت بعيد (مثل وقت الصلاة)، ويعرض لك ملخص النتائج عند الإيقاف.</p>
    <h3>الألعاب</h3>
    {seg([[false, 'عشوائي من الكل'], [true, 'أختارها أنا']], pickMode, setPickMode)}
    {pickMode && <div className="auto-games">{PLAYABLE.map(g => { const Icon = g.icon; return <button type="button" key={g.id} aria-pressed={chosen.has(g.id)} className={chosen.has(g.id) ? 'on' : ''} onClick={() => toggle(g.id)}><Icon size={15} aria-hidden="true" />{g.title}</button>; })}</div>}
    <h3>مدة كل لعبة (بالدقائق)</h3>
    {seg(MINUTES, s.minutes, v => setS({ ...s, minutes: v }), m => `${m} دقائق`)}
    <label className="num-field">مدة مخصصة <input type="number" min="1" max="240" inputMode="numeric" value={s.minutes} aria-label="مدة كل لعبة بالدقائق" onChange={e => setS({ ...s, minutes: Math.min(240, Math.max(1, Number(e.target.value) || 1)) })} /> دقيقة</label>
    <h3>مدة التشغيل الكلية (بالدقائق)</h3>
    {seg(TOTALS, s.totalMin, v => setS({ ...s, totalMin: v }))}
    <label className="num-field">مدة مخصصة <input type="number" min="0" max="1440" inputMode="numeric" value={s.totalMin} aria-label="المدة الكلية بالدقائق" onChange={e => setS({ ...s, totalMin: Math.min(1440, Math.max(0, Number(e.target.value) || 0)) })} /> دقيقة (0 = بلا حد)</label>
    <h3>النقاط</h3>
    {seg([[true, 'تُحتسب في المتصدرين'], [false, 'بدون نقاط']], s.points, v => setS({ ...s, points: v }))}
    <button type="button" className="primary-btn big" onClick={start} disabled={pickMode && !chosen.size}><Play size={17} /> ابدأ التشغيل</button>
  </section></div>;
}

/** ملخص نتائج جلسة التشغيل التلقائي */
export function AutoSummary({ data, onClose }) {
  const mins = Math.max(1, Math.round(data.durationMs / 60000));
  return <div className="rules-backdrop" onClick={onClose}><section className="rules-modal auto-setup" role="dialog" aria-modal="true" aria-label="ملخص التشغيل التلقائي" onClick={e => e.stopPropagation()}>
    <button type="button" className="icon-btn rules-x" aria-label="إغلاق" onClick={onClose}><X size={18} /></button>
    <span className="rules-icon"><Trophy size={30} aria-hidden="true" /></span>
    <h2>ملخص التشغيل التلقائي</h2>
    <p className="rules-desc">{mins} دقيقة · {data.games} {data.games === 1 ? 'لعبة' : 'ألعاب'} · {data.wins} {data.wins === 1 ? 'فوز' : 'انتصارات'}</p>
    {data.top.length ? <ol className="auto-top">{data.top.map(([name, n], i) => <li key={name} className={`place-${i + 1}`}><span>{i + 1}</span><b>{name}</b><strong>{n} فوز</strong></li>)}</ol> : <p className="rules-desc">لم يفز أحد خلال هذه الجلسة.</p>}
    <p className="auto-note">{data.points ? 'أُضيفت هذه النقاط إلى المتصدرين.' : 'لم تُضف هذه النقاط إلى المتصدرين بحسب اختيارك.'}</p>
    <button type="button" className="primary-btn big" onClick={onClose}>تم</button>
  </section></div>;
}

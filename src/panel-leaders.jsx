import React, { useState } from 'react';
import { Ban, Minus, Plus, Search, Trash2, Trophy, RotateCcw, Crown } from 'lucide-react';
import { games } from './catalog.jsx';
import { Avatar } from './avatars.jsx';
import { boardKey, BANNED_KEY, readBoard, readBanned, rankBoard, mergeBoards, nameKey, validScore } from './board.js';
import { clean } from './text.js';

const ALL = 'all', SHOWN = 100;

/** إدارة المتصدرين: ترتيب عام ولكل لعبة، تعديل النقاط، حذف، تصفير، وحظر */
export function Leaders({ write }) {
  const readAll = () => Object.fromEntries(games.map(g => [g.id, readBoard(g.id)]));
  const [boards, setBoards] = useState(readAll);
  const [banned, setBanned] = useState(readBanned);
  const [view, setView] = useState(ALL);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState({ name: '', score: '1' });

  const saveBoards = changes => { Object.entries(changes).forEach(([id, board]) => write(boardKey(id), board)); setBoards({ ...boards, ...changes }); };
  const saveBanned = next => { setBanned(next); write(BANNED_KEY, next); };
  const board = view === ALL ? mergeBoards(Object.values(boards)) : boards[view];
  const ranked = rankBoard(board, banned);
  const places = new Map(ranked.map(([name], i) => [name, i + 1]));
  const found = ranked.filter(([name]) => nameKey(name).includes(nameKey(search)));
  const title = view === ALL ? 'الترتيب العام' : games.find(g => g.id === view).title;

  const setScore = (name, score) => saveBoards({ [view]: { ...boards[view], [name]: validScore(score) } });
  const remove = name => {
    const where = view === ALL ? 'من كل الألعاب' : `من «${title}»`;
    if (!window.confirm(`حذف ${name} ${where}؟`)) return;
    const ids = (view === ALL ? games.map(g => g.id) : [view]).filter(id => name in boards[id]);
    saveBoards(Object.fromEntries(ids.map(id => { const next = { ...boards[id] }; delete next[name]; return [id, next]; })));
  };
  const block = name => { if (window.confirm(`حظر ${name}؟ لن تُقبل رسائله ولن يظهر في المتصدرين، ويمكنك فك الحظر لاحقًا.`)) saveBanned([...banned, name]); };
  const reset = () => {
    if (!window.confirm(view === ALL ? 'تصفير متصدري كل الألعاب؟ لا يمكن التراجع.' : `تصفير متصدري «${title}»؟ لا يمكن التراجع.`)) return;
    saveBoards(Object.fromEntries((view === ALL ? games.map(g => g.id) : [view]).map(id => [id, {}])));
  };
  const add = () => {
    const name = clean(draft.name).slice(0, 80); if (!name) return;
    setScore(name, (boards[view][name] || 0) + validScore(draft.score)); setDraft({ name: '', score: '1' });
  };

  return <div className="leaders-page">
    <header className="game-head">
      <span className="game-head-icon"><Trophy size={26} /></span>
      <div><h2>المتصدرون</h2><p>{ranked.length ? `${ranked.length} لاعب في ${title}` : 'لا توجد نتائج بعد'}</p></div>
      <label className="board-pick">اللوحة<select value={view} onChange={e => { setView(e.target.value); setSearch(''); }}><option value={ALL}>الترتيب العام (كل الألعاب)</option>{games.map(g => <option key={g.id} value={g.id}>{g.title} ({rankBoard(boards[g.id], banned).length})</option>)}</select></label>
    </header>

    {ranked.length > 0 && <ol className="top-three" aria-label="الثلاثة الأوائل">{ranked.slice(0, 3).map(([name, score], i) => <li key={name} className={`rank-${i + 1}`}>{i === 0 && <Crown size={22} className="crown" aria-hidden="true" />}<Avatar name={name} /><b dir="auto">{name}</b><strong>{score} فوز</strong><span>{i + 1}</span></li>)}</ol>}

    <section className="board-card">
      <div className="board-tools">
        <label className="side-search"><Search size={15} aria-hidden="true" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث عن لاعب" aria-label="ابحث عن لاعب" /></label>
        <button type="button" className="outline-btn danger" onClick={reset} disabled={!Object.keys(board).length}><RotateCcw size={14} /> {view === ALL ? 'تصفير الكل' : 'تصفير هذه اللعبة'}</button>
      </div>
      {view !== ALL && <div className="compose"><input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} onKeyDown={e => e.key === 'Enter' && add()} placeholder="اسم اللاعب" aria-label="اسم لاعب جديد" /><input type="number" min="0" value={draft.score} onChange={e => setDraft({ ...draft, score: e.target.value })} aria-label="عدد مرات الفوز" /><button type="button" className="primary-btn" onClick={add} disabled={!draft.name.trim()}><Plus size={15} /> إضافة فوز</button></div>}
      <ol className="board-list">{found.slice(0, SHOWN).map(([name, score]) => <li key={name}>
        <span className="place">{places.get(name)}</span><Avatar name={name} /><b dir="auto">{name}</b>
        {view === ALL ? <strong className="score">{score}</strong> : <div className="stepper" dir="ltr">
          <button type="button" aria-label={`إنقاص نقاط ${name}`} disabled={score <= 0} onClick={() => setScore(name, score - 1)}><Minus size={14} /></button>
          <input type="number" min="0" value={score} aria-label={`نقاط ${name}`} onChange={e => setScore(name, e.target.value)} />
          <button type="button" aria-label={`زيادة نقاط ${name}`} onClick={() => setScore(name, score + 1)}><Plus size={14} /></button></div>}
        <button type="button" className="icon-btn" aria-label={`حظر ${name}`} title="حظر" onClick={() => block(name)}><Ban size={15} /></button>
        <button type="button" className="icon-btn" aria-label={`حذف ${name}`} title="حذف" onClick={() => remove(name)}><Trash2 size={15} /></button>
      </li>)}</ol>
      {!found.length && <p className="gm-hint center">{search ? 'لا يوجد لاعب بهذا الاسم.' : 'ستظهر الأسماء هنا بعد أول فوز.'}</p>}
      {found.length > SHOWN && <p className="gm-hint center">يظهر أول {SHOWN}. استخدم البحث للوصول إلى البقية.</p>}
    </section>

    <section className="board-card">
      <h3>المحظورون <small>{banned.length}</small></h3>
      {banned.length ? <ul className="chip-list">{banned.map(name => <li key={name}><bdi>{name}</bdi><button type="button" className="unban" onClick={() => saveBanned(banned.filter(b => b !== name))}>فك الحظر</button></li>)}</ul> : <p className="gm-hint">لا يوجد محظورون. اضغط علامة الحظر بجانب أي لاعب.</p>}
    </section>
  </div>;
}

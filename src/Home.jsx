import { userColor, initialOf } from './userColor.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, LayoutGrid, List, Play, Search, SlidersHorizontal, Trophy, Users, X } from 'lucide-react';
import { Num } from './Num.jsx';
import { GameCard } from './GameCard.jsx';
import { games, categories } from './catalog.jsx';
import { readValidatedStorage } from './storage.js';
import { GooTabs } from './motion/ui.jsx';
import { mountTile } from './motion/tiles.js';
import { play } from './motion/sound.js';
import { U } from './avatars.jsx';
import { rankBoard, readBanned } from './board.js';

const FEATURED = ['feud', 'chairs', 'protection', 'fishing', 'drawguess'];
const byId = id => games.find(g => g.id === id);
const read = (key, kind, fallback) => readValidatedStorage(key, fallback, kind);
const readText = key => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };

/** مجموع الانتصارات عبر كل الألعاب، وآخر النتائج */
function communityStats() {
  const totals = {}; const recent = [];
  for (const game of games) {
    for (const [name, score] of Object.entries(read(`m92_game_leaders_${game.id}`, 'leaderboard', {}))) totals[name] = (totals[name] || 0) + Number(score);
    for (const item of read(`m92_game_history_${game.id}`, 'array', []).slice(0, 4)) if (item?.result && Number.isFinite(item.at)) recent.push({ ...item, game });
  }
  return { champions: rankBoard(totals, readBanned()).slice(0, 5), recent: recent.sort((a, b) => b.at - a.at).slice(0, 4) };
}

function Screen({ game }) {
  const host = useRef(null), svg = useRef(null);
  const cover = read('m92_game_covers', 'cover-map', {})[game.id];
  useEffect(() => (cover || !svg.current ? undefined : mountTile(svg.current, game.id, host.current)), [game.id, cover]);
  return <div className="card-stage screen-art" ref={host}>{cover ? <img className="card-cover" src={cover} alt="" /> : <svg ref={svg} viewBox="0 0 200 140" aria-hidden="true" />}</div>;
}

export function Home({ logo, onOpen, onControl }) {
  const [category, setCategory] = useState('الكل');
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState(() => (readText('m92_home_layout') === 'list' ? 'list' : 'grid'));
  const last = byId(readText('m92_last_game'));
  const queue = useMemo(() => [...new Set([last?.id, ...FEATURED].filter(Boolean))].slice(0, 5).map(byId), [last?.id]);
  const [shown, setShown] = useState(() => queue[0]);
  const [stats] = useState(communityStats);
  const theme = read('m92_game_themes', 'theme-map', {})[shown.id];
  const filtered = games.filter(g => (category === 'الكل' || g.category === category) && `${g.title} ${g.subtitle} ${g.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const everything = filtered.length === games.length;
  // في العرض الكامل: فيود أولًا وجولة M92 بعرض مضاعف
  const ordered = everything ? [byId('feud'), ...filtered.filter(g => g.id !== 'feud')] : filtered;
  const changeLayout = next => { setLayout(next); play('tick'); try { localStorage.setItem('m92_home_layout', next); } catch {} };

  return <main className="home">
    <header className="home-head">
      {logo}
      <div className="home-title"><span className="home-kicker"><i />ألعاب الشات المباشر</span><h1>ماذا يلعب جمهورك <span>الليلة؟</span></h1><p>اختر لعبة، افتح الجولة، ودع الشات يتحدى بعضه. {games.length} لعبة جاهزة للبث.</p></div>
    </header>

    <section className="deck" aria-label="ألعاب مختارة">
      <article className="deck-screen" style={theme ? { '--accent': theme } : undefined}>
        <Screen key={shown.id} game={shown} />
        <div className="deck-info" key={`i-${shown.id}`}>
          <span className="deck-flag">{shown.id === last?.id ? 'آخر لعبة فتحتها' : shown.category}</span>
          <h2>{shown.title}</h2>
          <p>{shown.subtitle}</p>
          <div className="deck-meta"><span><Users size={14} /><Num>{shown.players}</Num> لاعب</span><span><Clock3 size={14} /><Num>{shown.time}</Num></span></div>
          <div className="deck-actions"><button type="button" className="primary-btn big" onClick={() => onOpen(shown)}><Play size={16} /> العب الآن</button>{onControl && <button type="button" className="outline-btn big" onClick={() => onControl(shown.id)}><SlidersHorizontal size={16} /> جهّز الجولة</button>}</div>
        </div>
      </article>
      <div className="deck-queue">{queue.map(g => { const Icon = g.icon; return <button type="button" key={g.id} aria-pressed={shown.id === g.id} onClick={() => { setShown(g); play('tick'); }}><span><Icon size={20} /></span><b>{g.title}</b></button>; })}</div>
    </section>

    <section className="pulse">
      <div className="pulse-card champions"><h2><Trophy size={17} /> أبطال البث</h2>
        {stats.champions.length ? <ol>{stats.champions.map(([name, score], i) => <li key={name} className={`rank-${i + 1}`} style={{ '--uc': userColor(name) }}><em className="rk">{i + 1}</em><span className="av" aria-hidden="true">{initialOf(name)}</span><bdi className="nm"><U>{name}</U></bdi><i style={{ '--w': score / stats.champions[0][1] }} /><strong><Trophy size={12} aria-hidden="true" />{score}</strong></li>)}</ol> : <p>تظهر هنا أسماء الفائزين من كل الألعاب بعد أول جولة.</p>}
      </div>
      <div className="pulse-card"><h2>آخر النتائج</h2>
        {stats.recent.length ? <ul>{stats.recent.map((r, i) => <li key={`${r.at}-${i}`}><button type="button" onClick={() => onOpen(r.game)}><span className="rg" aria-hidden="true">{React.createElement(r.game.icon, { size: 16 })}</span><span className="rt"><b>{r.game.title}</b><bdi>{r.result}</bdi></span></button></li>)}</ul> : <p>لا توجد نتائج بعد. ابدأ أول جولة.</p>}
      </div>
      <div className="pulse-card how"><h2>كيف يشارك الجمهور</h2>
        <ol><li><span>1</span>اختر لعبة وابدأ الجولة</li><li><span>2</span>المشاهد يكتب في الشات، مثل <code>!join</code></li><li><span>3</span>أول إجابة صحيحة تدخل لوحة الشرف</li></ol>
      </div>
    </section>

    <section className="library" id="games">
      <div className="library-bar">
        <h2>كل الألعاب <small>{filtered.length}</small></h2>
        <label className="search-box"><Search size={16} /><input aria-label="ابحث عن لعبة" placeholder="ابحث عن لعبة..." value={search} onChange={e => setSearch(e.target.value)} />{search && <button type="button" onClick={() => setSearch('')} aria-label="مسح البحث"><X size={14} /></button>}</label>
        <div className="layout-switch" role="group" aria-label="طريقة العرض"><button type="button" aria-label="عرض شبكة" aria-pressed={layout === 'grid'} onClick={() => changeLayout('grid')}><LayoutGrid size={17} /></button><button type="button" aria-label="عرض قائمة" aria-pressed={layout === 'list'} onClick={() => changeLayout('list')}><List size={17} /></button></div>
      </div>
      <GooTabs label="تصنيف الألعاب" items={categories} value={category} onChange={c => { setCategory(c); play('tick'); }} />
      {filtered.length ? <div className={`games-grid is-${layout} ${everything ? 'bento' : ''}`}>{ordered.map(g => <GameCard key={g.id} game={g} index={games.indexOf(g)} wide={everything && ['feud', 'm92-round', 'chairs'].includes(g.id)} onOpen={onOpen} />)}</div>
        : <div className="empty-state"><Search size={28} /><strong>ما لقينا لعبة بهذا الاسم</strong><button type="button" className="outline-btn" onClick={() => { setSearch(''); setCategory('الكل'); }}>عرض جميع الألعاب</button></div>}
    </section>
  </main>;
}

import React, { useRef } from 'react';
import { Plus, Play, X, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { readValidatedStorage } from '../storage.js';
import { Shell, Row, Person, T, rnd, shuffle, useForce, useClock, sound, Winner, options, store, hostOnly, useGame } from '../ui.jsx';
import { parseCommand, clean, westernDigits } from '../text.js';
import { createWin } from '../leaderboard.js';
import { Odometer, TideTimer } from '../motion/ui.jsx';
import { startMusic } from '../motion/sound.js';
import { Avatar, U } from '../avatars.jsx';
import { Wall } from '../wall.jsx';
import { Arena } from './ring.jsx';
import { MAX_ROUNDS, survivors, playerCap } from './chairs-rounds.js';

const Equalizer = () => <div className="eq" role="img" aria-label="الموسيقى تعمل"><i /><i /><i /><i /><i /></div>;

/* ================= الكراسي ================= */
const SIT_SECONDS = 20;
/** فوق هذا العدد من الكراسي تكون الأرقام متسلسلة */
const VISIBLE = 30;
const countWord = n => (n === 1 ? 'لاعب واحد' : n === 2 ? 'لاعبان' : n <= 10 ? `${n} لاعبين` : `${n} لاعبًا`);

export function Chairs({ reg, report }) {
  const force = useForce(), clock = useClock(), musicStop = useRef(null), pending = useRef({});
  const d = useGame(() => {
    const cfg = options('chairs'), saved = readValidatedStorage('m92_chairs_players', null, 'string-array');
    const list = saved || ['Majah92', 'Streamer', 'Viewer 01', 'Viewer 02', 'Viewer 03', 'Viewer 04'];
    return { list, listSet: new Set(list), maxPlayers: playerCap(cfg.cap), alive: [], aliveSet: new Set(), phase: 'lobby', chairs: 0, seats: [], seatSet: new Set(), seatMap: {}, sat: new Map(), round: 0, winner: '', out: [], txt: '', left: 0, music: cfg.musicEnabled !== false, musicDuration: Number(cfg.musicDuration) || 5 };
  }, {
    id: 'chairs', active: d => d.phase === 'music' || d.phase === 'sit' || d.phase === 'result', config: ['list', 'listSet', 'maxPlayers', 'music', 'musicDuration', 'txt'],
    resume: d => {
      if (d.phase === 'music') playMusic();
      else if (d.phase === 'sit') clock.countdown(d.left, left => { d.left = left; force(); }, autoSeat);
    }
  });
  const hush = () => { musicStop.current?.(); musicStop.current = null; };
  const save = () => { clearTimeout(pending.current.save); pending.current.save = null; store('m92_chairs_players', d.list); };
  // مع آلاف الرسائل نجمّع الحفظ والرسم بدل تنفيذهما مع كل رسالة
  const persist = () => { if (d.list.length <= VISIBLE) save(); else if (!pending.current.save) pending.current.save = setTimeout(save, 800); };
  const refresh = () => {
    if (Math.max(d.list.length, d.alive.length) <= VISIBLE) force();
    else if (!pending.current.draw) pending.current.draw = setTimeout(() => { pending.current.draw = null; force(); }, 150);
  };
  React.useEffect(() => () => { musicStop.current?.(); clearTimeout(pending.current.draw); if (pending.current.save) save(); }, []);
  const seatNumbers = count => {
    // في الزحام تكون الأرقام متسلسلة؛ وفي الأعداد الصغيرة عشوائية
    if (count > VISIBLE) return Array.from({ length: count }, (_, i) => i + 1);
    const set = new Set(); while (set.size < count) set.add(1 + rnd(rnd(20) ? 100 : 150)); return [...set];
  };
  const waitingList = () => d.alive.filter(name => !d.sat.has(name));
  const take = (name, n) => { d.seatMap[n] = name; d.sat.set(name, n); };
  const resolve = () => {
    clock.stop(); hush();
    const out = shuffle(waitingList()); if (!out.length) return null;
    d.alive = d.alive.filter(name => d.sat.has(name)); d.aliveSet = new Set(d.alive); d.out = out; sound('thump');
    d.phase = d.alive.length <= 1 ? 'end' : 'result';
    d.winner = d.alive.length <= 1 ? d.alive[0] : '';
    force();
    return d.winner ? createWin(`🏆 ${d.winner} فاز بلعبة الكراسي!`, d.winner) : null;
  };
  const autoSeat = () => {
    if (d.phase !== 'sit') return;
    const free = shuffle(d.seats.filter(n => !d.seatMap[n]));
    shuffle(waitingList()).slice(0, free.length).forEach((name, i) => take(name, free[i]));
    const result = resolve(); if (result) report(d.winner, 'انتهت الجولة', result);
  };
  const stopMusic = () => {
    hush(); d.phase = 'sit'; d.left = SIT_SECONDS; sound('thump');
    clock.countdown(SIT_SECONDS, left => { d.left = left; force(); }, autoSeat); force();
  };
  const nextRound = () => {
    clock.stop(); hush();
    d.round += 1; d.phase = 'music'; d.chairs = survivors(d.alive.length, d.round); d.seats = seatNumbers(d.chairs); d.seatSet = new Set(d.seats); d.seatMap = {}; d.sat = new Map(); d.out = [];
    playMusic(); force();
  };
  const playMusic = () => {
    // مدة غير متوقعة (±40%) حتى لا يحفظ الجمهور لحظة التوقف
    const secs = d.musicDuration * (0.6 + rnd(81) / 100);
    if (d.music) musicStop.current = startMusic();
    clock.later(secs * 1000, stopMusic);
  };
  const start = () => {
    const roster = d.list.slice(0, d.maxPlayers); if (roster.length < 3) return 'نحتاج 3 لاعبين على الأقل';
    d.alive = [...roster]; d.aliveSet = new Set(roster); d.round = 0; d.winner = ''; nextRound(); return `بدأت اللعبة بـ ${countWord(roster.length)} 🎵`;
  };
  const add = raw => {
    const name = clean(raw).slice(0, 80); if (!name) return null;
    if (d.phase !== 'lobby' && d.phase !== 'end') return 'اللعبة جارية';
    if (d.listSet.has(name)) return `${name} مسجّل مسبقًا`;
    if (d.list.length >= d.maxPlayers) return `اكتمل الحد الأعلى (${d.maxPlayers} لاعب)`;
    d.list.push(name); d.listSet.add(name); persist(); if (d.list.length <= VISIBLE) sound('drop'); refresh(); return `تم تسجيلك يا ${name} ✅`;
  };
  const remove = name => { d.list = d.list.filter(x => x !== name); d.listSet.delete(name); save(); force(); };
  const sit = (name, n) => {
    if (d.phase !== 'sit') return null;
    if (!d.aliveSet.has(name)) return null;
    if (d.sat.has(name)) return 'أنت جالس بالفعل';
    if (!d.seatSet.has(n)) return `لا يوجد كرسي بالرقم ${n}`;
    if (d.seatMap[n]) return `الكرسي ${n} مأخوذ، اكتب رقمًا آخر`;
    take(name, n); if (d.chairs <= VISIBLE) sound('click');
    const result = d.sat.size >= d.chairs ? resolve() : (refresh(), null);
    return result || `${name} جلس على الكرسي ${n} 🪑`;
  };
  reg.current = {
    handle: (user, text, sender) => {
      const c = parseCommand(text);
      if (c?.cmd === 'join') return add(user);
      // أثناء الجلوس يكفي أن يكتب اللاعب رقم الكرسي
      const typed = westernDigits(clean(text));
      if (/^\d{1,6}$/.test(typed)) return sit(user, Number(typed));
      if (c?.cmd === 'start') return hostOnly(sender, () => (d.phase === 'result' ? (nextRound(), 'الجولة التالية') : d.phase === 'music' || d.phase === 'sit' ? 'اللعبة جارية' : start()));
      return null;
    }
  };
  const toggleMusic = () => {
    d.music = !d.music;
    const all = readValidatedStorage('m92_game_options', {}, 'object'); all.chairs = { ...(all.chairs || {}), musicEnabled: d.music }; store('m92_game_options', all);
    if (!d.music) hush(); else if (d.phase === 'music') musicStop.current = startMusic();
    force();
  };
  const hostSit = name => { const free = d.seats.find(n => !d.seatMap[n]); const r = sit(name, free); if (r?.won) report(r.winner, 'جلوس', r); };
  const people = d.phase === 'lobby' ? d.list : d.alive;
  const side = <>
    <Row k="الجولة" v={d.round || '—'} /><Row k="اللاعبون" v={<Odometer value={people.length} />} /><Row k="الكراسي" v={d.chairs || '—'} />
    <div className="side-divider" />
    {people.slice(0, VISIBLE).map((p, i) => <Person key={p} name={p} i={i} end={d.phase === 'lobby' ? <button className="icon-btn" aria-label={`حذف ${p}`} onClick={() => remove(p)}><X size={13} /></button> : null} />)}
    {people.length > VISIBLE && <p className="gm-hint center">و{countWord(people.length - VISIBLE)} آخرون</p>}
  </>;
  const playing = d.phase === 'music' || d.phase === 'sit';
  const waiting = d.phase === 'sit' ? d.alive.length - d.sat.size : 0;
  const crowdSit = d.chairs > VISIBLE;
  const lost = d.out.length;
  const phase = { lobby: ['جهّز اللاعبين', 'اكتب !join وستظهر صورتك هنا'], music: ['الموسيقى تعمل…', `${countWord(d.alive.length)}، وعدد الكراسي ${d.chairs} — استعدوا`], sit: ['توقفت! اجلس بسرعة', crowdSit ? `اكتب رقم كرسي من 1 إلى ${d.chairs}` : 'اكتب رقم الكرسي الذي تريده'], result: [`خرج ${countWord(lost)}`, `بقي ${countWord(d.alive.length)}`], end: ['النهاية', 'بقي لاعب واحد'] }[d.phase];
  const chairTag = name => (d.sat.has(name) ? <em title="رقم الكرسي">{d.sat.get(name)}</em> : null);
  // آخر من انضم أو جلس: يظهر كبيرًا لحظة كتابته للأمر
  const fresh = d.phase === 'lobby' ? d.list.slice(-6).reverse() : d.phase === 'sit' ? [...d.sat.keys()].slice(-6).reverse() : [];
  const freshStrip = <div className="fresh">
    <span>{d.phase === 'lobby' ? 'انضم الآن' : 'جلس الآن'}</span>
    <ol>{fresh.map(name => <li key={name}><Avatar name={name} /><T>{name}</T>{chairTag(name)}</li>)}</ol>
  </div>;
  return <Shell title="لعبة الكراسي" side={side}>
    <div className={`chairs-stage phase-${d.phase}`}>
      <header className="stage-bar"><div><h3>{phase[0]}</h3><p>{phase[1]}</p></div>
        <button className="outline-btn" aria-pressed={d.music} onClick={toggleMusic}>{d.music ? <Volume2 size={15} /> : <VolumeX size={15} />} {d.music ? 'الموسيقى مفعّلة' : 'بدون موسيقى'}</button></header>
      {d.phase !== 'lobby' && <div className="chairs-stats">
        <span>الجولة <b>{d.round}</b> من {MAX_ROUNDS} كحد أقصى</span><span>اللاعبون <b>{d.alive.length}</b></span>{playing && <span>الكراسي <b>{d.chairs}</b></span>}
      </div>}

      {d.phase === 'lobby' && (d.list.length ? <>{freshStrip}<Wall names={d.list} title="المسجّلون" /></> : <p className="gm-hint center">لا يوجد لاعبون بعد.</p>)}

      {playing && <>
        {d.phase === 'sit' && <p className="sit-count">{crowdSit ? <>جلس <b>{d.sat.size}</b> من <b>{d.chairs}</b> — اكتب رقمًا من <b>1</b> إلى <b>{d.chairs}</b></> : <>بقي <b>{waiting}</b> واقفًا</>}</p>}
        <Arena key={`r${d.round}`} d={d} onSit={hostSit} center={d.phase === 'sit' ? <TideTimer left={d.left} total={SIT_SECONDS} label="للجلوس" /> : <div className="vinyl"><Equalizer /></div>} />
        {d.phase === 'sit' && d.sat.size > 0 && freshStrip}
        {d.phase === 'music' && d.alive.length > VISIBLE && <Wall key={`m${d.round}`} names={d.alive} title="في هذه الجولة" />}
        {d.phase === 'sit' && crowdSit && d.sat.size > 0 && <Wall key={`s${d.round}`} names={[...d.sat.keys()]} title="الجالسون وأرقام كراسيهم" tag={chairTag} tone="safe" rows={5} />}
      </>}

      {d.phase === 'result' && <>
        <Wall key={`a${d.round}`} names={d.alive} title="باقون في اللعبة" tag={chairTag} tone="safe" />
        <Wall key={`o${d.round}`} names={d.out} title="خرجوا من الجولة" tone="out" rows={3} />
      </>}

      {d.phase === 'end' && <div className="spotlight champion"><Avatar name={d.winner || '—'} className="huge" /><Winner>🏆 الفائز: <T>{d.winner || 'لا أحد'}</T></Winner></div>}
    </div>
    {d.phase === 'lobby' && <>
      <div className="gm-row"><input className="gm-input" value={d.txt} placeholder="اسم لاعب" aria-label="اسم لاعب" onChange={e => { d.txt = e.target.value; force(); }} onKeyDown={e => { if (e.key === 'Enter') { add(d.txt); d.txt = ''; force(); } }} /><button className="outline-btn" onClick={() => { add(d.txt); d.txt = ''; force(); }}><Plus size={15} /> إضافة</button></div>
      <div className="gm-row center actions"><button className="primary-btn big" onClick={start} disabled={d.list.length < 3}><Play size={16} /> ابدأ الجولة ({Math.min(d.list.length, d.maxPlayers)} لاعب)</button></div>
    </>}
    {d.phase === 'sit' && <>
      <p className="gm-hint center">عند انتهاء العدّاد تُوزَّع المقاعد الباقية عشوائيًا. {crowdSit ? '' : 'اضغط على اسم لإجلاسه يدويًا.'}</p>
      {!crowdSit && <div className="pill-grid">{waitingList().slice(0, VISIBLE).map(p => <button className="pill" key={p} onClick={() => hostSit(p)}>{p}</button>)}</div>}
      <div className="gm-row center actions"><button className="outline-btn" onClick={autoSeat}><RotateCcw size={14} /> إكمال الجلوس الآن</button></div>
    </>}
    {d.phase === 'result' && <div className="gm-row center actions"><button className="primary-btn big" onClick={nextRound}><Play size={16} /> الجولة التالية ({d.alive.length} متبقٍ)</button></div>}
    {d.phase === 'end' && <div className="gm-row center actions"><button className="primary-btn big" onClick={() => { d.phase = 'lobby'; d.round = 0; d.chairs = 0; force(); }}>لعبة جديدة</button></div>}
  </Shell>;
}

import React, { useRef } from 'react';
import { Plus, Play, X, Trophy, Check, Eye, SkipForward, Lightbulb, Trash2, Pencil, Volume2, VolumeX, RotateCcw, Shield, Fish, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { readValidatedStorage } from './storage.js';
import { Shell, Row, Person, T, HOST, HOST_NAME, rnd, shuffle, useForce, useClock, sound, ranked, Ranking, Winner, options, store, hostOnly, useGame } from './ui.jsx';
import { parseCommand, matchAnswer, splitAnswers, isHost, normalize, clean, bare, westernDigits } from './text.js';
import { TypeRace } from './typerace.jsx';
import { Chairs } from './stages/chairs.jsx';
import { ProtectionGame } from './stages/protection.jsx';
import { FishingGame } from './stages/fishing.jsx';
import { Feud } from './stages/feud.jsx';
import { DrawGuess } from './drawguess.jsx';
import { TrueFalseGame, MinorityGame, RaceGame } from './stages/crowd.jsx';
import { createWin } from './leaderboard.js';
import { celebrate } from './Celebrate.jsx';
import { Odometer, TideTimer } from './motion/ui.jsx';
import { CAPITALS, M92_STAGES, CHALLENGES } from './content.js';
import { loadDecodeWords, loadWordRounds } from './content-bank.js';
import { U, Avatar } from './avatars.jsx';

/*
  كل لعبة تسجّل في reg.current دالة handle(user, text, sender) لرسائل الشات.
  - الحالة كلها داخل ref، وتُقرأ لحظة وصول الرسالة (لا تعتمد على آخر إعادة رسم).
  - report(user, text, result) يسجّل النتائج التي لا تأتي من الشات (مؤقت، أو إدخال المضيف).
*/
export { HOST };

/** يختار عنصرًا دون تكرار حتى تنفد القائمة */
const bag = length => { let left = [], prev = -1; return () => { if (!left.length) { left = shuffle([...Array(length).keys()]); if (left.length > 1 && left[left.length - 1] === prev) left.reverse(); } prev = left.pop(); return prev; }; };

/* ================= الروليت ================= */
function Roulette({ reg }) {
  const force = useForce(), clock = useClock();
  const d = useGame(() => {
    const saved = readValidatedStorage('m92_roulette_items', null, 'string-array'), cfg = options('roulette');
    return { list: [...new Set((saved || ['Majah92', 'Streamer', 'Viewer 01', 'Viewer 02']).map(clean).filter(Boolean))], rot: 0, spinning: false, winner: '', pending: '', hist: [], txt: '', spinSeconds: Math.max(3, Math.min(60, Number(cfg.spin) || 8)), eliminate: cfg.mode === 'eliminate', mode: 'normal', challenge: '', challengeDone: null, challengeRound: 0, champion: '' };
  }, { id: 'roulette', active: d => Boolean(d.spinning || d.winner || d.hist.length), config: ['list', 'spinSeconds', 'eliminate', 'txt'], resume: () => land() });
  const save = () => store('m92_roulette_items', d.list);
  /** تثبيت نتيجة الدوران (تُستدعى أيضًا عند استعادة جولة قُطعت أثناء الدوران) */
  const land = () => {
    const chosen = d.chosen; if (!d.spinning) return;
    d.spinning = false; d.winner = chosen; d.hist = [chosen, ...d.hist].slice(0, 5); sound('thump'); celebrate({ name: chosen, label: 'الفائز' });
    if (d.mode === 'challenge') { let c; do c = CHALLENGES[rnd(CHALLENGES.length)]; while (c === d.lastChallenge); d.challenge = d.lastChallenge = c; d.challengeDone = null; d.challengeRound += 1; }
    else if (d.eliminate) { d.pending = chosen; if (d.list.length === 2) d.champion = d.list.find(x => x !== chosen); }
    force();
  };
  const remove = name => { d.list = d.list.filter(x => x !== name); save(); };
  // المُستبعَد يبقى على العجلة حتى الدورة التالية كي يظل المؤشر على اسمه
  const flush = () => { if (d.pending) { remove(d.pending); d.pending = ''; } };
  const spin = () => {
    if (d.spinning) return 'العجلة تدور الآن…';
    flush();
    const n = d.list.length;
    if (n < 2) { force(); return 'نحتاج مشاركَين على الأقل'; }
    const a = 360 / n, w = rnd(n), chosen = d.list[w], jitter = (rnd(70) - 35) / 100;
    d.rot = (Math.floor(d.rot / 360) + 6) * 360 + (360 - (w + 0.5 + jitter) * a);
    d.spinning = true; d.winner = ''; d.champion = ''; d.challenge = '';
    // نقرات تتباطأ مع العجلة
    let t = 0, gap = 70;
    while (t < d.spinSeconds * 1000 - 300) { t += gap; gap *= 1.09; clock.later(t, () => sound('tick')); }
    d.chosen = chosen;
    clock.later(d.spinSeconds * 1000, land);
    force();
    return 'العجلة تدور… 🎡';
  };
  const setSpeed = v => {
    d.spinSeconds = Math.max(3, Math.min(60, v));
    try { const all = JSON.parse(localStorage.getItem('m92_game_options') || '{}'); all.roulette = { ...(all.roulette || {}), spin: String(d.spinSeconds) }; localStorage.setItem('m92_game_options', JSON.stringify(all)); } catch { /* التخزين غير متاح */ }
    force();
  };
  const add = raw => {
    const name = clean(raw).slice(0, 40);
    if (!name) return null;
    if (d.spinning) return 'السحب جارٍ، حاول بعد قليل';
    flush();
    if (d.list.includes(name)) return `${name} مسجّل مسبقًا`;
    if (d.list.length >= 100) return 'اكتمل العدد الأقصى';
    d.list.push(name); save(); sound('drop'); force();
    return `تم تسجيلك يا ${name} ✅`;
  };
  const addTxt = () => { if (d.txt.trim()) { add(d.txt); d.txt = ''; force(); } };
  const decide = verdict => { if (d.challengeDone) return; d.challengeDone = verdict; if (verdict === 'out') d.pending = d.winner; force(); };
  reg.current = {
    handle: (user, text, sender) => {
      const c = parseCommand(text);
      if (c?.cmd === 'join') return add(user);
      if (c?.cmd === 'spin' || c?.cmd === 'start') return hostOnly(sender, spin);
      return null;
    }
  };
  const n = d.list.length, a = 360 / Math.max(1, n);
  const pt = t => { const r = t * Math.PI / 180; return `${(100 + 94 * Math.sin(r)).toFixed(2)} ${(100 - 94 * Math.cos(r)).toFixed(2)}`; };
  const side = <>
    <Row k="عدد المشاركين" v={<Odometer value={n} />} />
    <Row k="الحالة" v={d.spinning ? 'تدور…' : 'جاهزة'} />
    <div className="speed-ctl" role="group" aria-label="مدة دوران العجلة">
      <span>مدة الدوران</span>
      <div className="stepper" dir="ltr">
        <button type="button" aria-label="تسريع (أقل)" disabled={d.spinning || d.spinSeconds <= 3} onClick={() => setSpeed(d.spinSeconds - 1)}>−</button>
        <b>{d.spinSeconds} ث</b>
        <button type="button" aria-label="إبطاء (أكثر)" disabled={d.spinning || d.spinSeconds >= 60} onClick={() => setSpeed(d.spinSeconds + 1)}>+</button>
      </div>
    </div>
    <div className="side-divider" />
    {d.list.map((p, i) => <Person key={p} name={p} i={i} end={<button className="icon-btn" aria-label={`حذف ${p}`} disabled={d.spinning} onClick={() => { if (d.pending === p) d.pending = ''; remove(p); force(); }}><X size={13} /></button>} />)}
  </>;
  return <Shell title={d.mode === 'challenge' ? 'روليت التحديات' : 'عجلة الحظ'} side={side}>
    <div className="seg roulette-mode-buttons" role="group" aria-label="وضع الروليت">
      {[['normal', 'عادي'], ['challenge', 'تحديات']].map(([k, label]) => <button key={k} type="button" className={d.mode === k ? 'on' : ''} disabled={d.spinning} onClick={() => { flush(); d.mode = k; d.challenge = ''; d.winner = ''; force(); }}>{label}</button>)}
    </div>
    <div className={`rw-box ${d.spinning ? 'spinning' : ''}`} style={{ '--spin': `${d.spinSeconds}s` }}>
      <span className="rw-pin" aria-hidden="true" />
      <svg viewBox="0 0 200 200" role="img" aria-label="عجلة الحظ">
        <circle cx="100" cy="100" r="99" className="rw-rim" />
        <g className="rw-wheel" style={{ transform: `rotate(${d.rot}deg)` }}>
          {n < 2 ? <circle cx="100" cy="100" r="94" className="rw-slice s1" /> :
            d.list.map((p, i) => {
              const cls = i % 2 ? 's1' : i === n - 1 && n % 2 ? 's2' : i % 4 ? 's2' : 's0';
              return <g key={p} className={d.winner === p ? 'rw-hit' : ''}>
                <path d={`M100 100L${pt(i * a)}A94 94 0 0 1 ${pt((i + 1) * a)}Z`} className={`rw-slice ${cls}`} />
                {n <= 24 && <text transform={`rotate(${(i + 0.5) * a - 90} 100 100)`} x="150" y="103" textAnchor="middle" fontSize={n > 14 ? 6 : 8.5} className={`rw-label ${cls}`}>{p.slice(0, 11)}</text>}
              </g>;
            })}
        </g>
        <circle cx="100" cy="100" r="13" className="rw-hub" />
      </svg>
    </div>
    {d.champion && <Winner>🏆 البطل الأخير: <U>{d.champion}</U></Winner>}
    {d.mode === 'challenge' && d.challenge && <div className="challenge-card">
      <small>التحدي {d.challengeRound}</small><h3>{d.challenge}</h3>
      {!d.challengeDone ? <div className="gm-row center"><button className="primary-btn" onClick={() => decide('done')}><Check size={15} /> تم التنفيذ</button><button className="outline-btn danger" onClick={() => decide('out')}><X size={15} /> لم ينفذ</button></div>
        : <p className={d.challengeDone === 'done' ? 'ok' : 'bad'}>{d.challengeDone === 'done' ? 'استمر اللاعب في الجولة 🎉' : 'خرج اللاعب من الجولة'}</p>}
    </div>}
    <div className="gm-row center actions"><button className="primary-btn big" disabled={d.spinning} onClick={spin}><Play size={17} /> أدر العجلة</button>
      <button className="outline-btn" disabled={d.spinning || !n} onClick={() => { if (!window.confirm('مسح كل الأسماء من العجلة؟')) return; d.list = []; d.winner = d.pending = d.champion = ''; save(); force(); }}>مسح القائمة</button></div>
    <div className="gm-row">
      <input className="gm-input" value={d.txt} aria-label="اسم أو خيار" placeholder="أضف اسمًا أو خيارًا" onChange={e => { d.txt = e.target.value; force(); }} onKeyDown={e => e.key === 'Enter' && addTxt()} />
      <button className="outline-btn" onClick={addTxt}><Plus size={15} /> إضافة</button>
    </div>
    {d.hist.length > 0 && <p className="gm-hint">{d.winner && !d.spinning ? <>الفائز الآن: <b><U>{d.winner}</U></b> · </> : null}آخر الفائزين: {d.hist.join(' ← ')}</p>}
  </Shell>;
}

/* ================= خمنها ================= */
const KEY = 'm92-guess-questions';
const SAMPLE = [
  { q: 'ما عاصمة السعودية؟', a: 'الرياض', h: 'تبدأ بحرف الراء' },
  { q: 'كم عدد ألوان قوس قزح؟', a: '7|سبعة|سبع', h: '' },
  { q: 'ما أكبر كوكب في المجموعة الشمسية؟', a: 'المشتري', h: '' }
];
const loadGuess = () => { const v = readValidatedStorage(KEY, [], 'array').filter(x => x && typeof x.q === 'string' && typeof x.a === 'string'); return v.length ? v : SAMPLE.map(x => ({ ...x })); };

function Guess({ reg, report }) {
  const force = useForce();
  const d = useGame(() => ({ qs: loadGuess(), i: 0, tab: 'play', solved: '', reveal: false, hint: false, scores: {}, points: Math.max(0, Number(options('guess').points ?? 1)), who: '', ans: '', msg: '', f: { q: '', a: '', h: '', edit: -1 }, bulk: '' }), { id: 'guess', active: d => d.i > 0 || d.reveal || Object.keys(d.scores).length > 0, config: ['qs', 'points'], fix: d => { d.i = Math.min(d.i, d.qs.length); } });
  const cur = d.qs[d.i], done = d.i >= d.qs.length;
  const check = (user, text) => {
    const q = d.qs[d.i];
    if (!q) return 'لا يوجد سؤال حاليًا';
    if (d.reveal) return 'انتهى هذا السؤال';
    const r = matchAnswer(text, splitAnswers(q.a));
    if (r.ok) {
      d.solved = user; d.reveal = true; d.scores[user] = (d.scores[user] || 0) + d.points; force();
      return createWin(`🏆 ${user} جاوب صح: ${splitAnswers(q.a)[0]} (+${d.points})`, user);
    }
    return r.close ? `${user}: قريب جدًا! 🔥` : null;
  };
  reg.current = {
    handle: (user, text) => {
      const c = parseCommand(text);
      if (c?.cmd === 'answer') return c.args ? check(user, c.args) : 'اكتب إجابتك بعد الأمر';
      return c ? null : check(user, text);
    }
  };
  const manual = () => {
    if (!d.ans.trim()) return;
    const user = d.who.trim() || HOST_NAME, raw = check(user, d.ans);
    if (raw) report(user, d.ans, raw);
    d.msg = (typeof raw === 'string' ? raw : raw?.message) || 'ليست الإجابة، حاول مرة أخرى'; d.ans = ''; force();
  };
  const fresh = () => { d.solved = ''; d.reveal = false; d.hint = false; d.msg = ''; };
  const next = () => { d.i = Math.min(d.qs.length, d.i + 1); fresh(); force(); };
  const persist = () => { store(KEY, d.qs); force(); };
  const submitForm = () => {
    const f = d.f; if (!f.q.trim() || !f.a.trim()) return;
    const item = { q: f.q.trim(), a: f.a.trim(), h: f.h.trim() };
    if (f.edit >= 0) { d.qs[f.edit] = item; if (f.edit === d.i) fresh(); } else d.qs.push(item);
    d.f = { q: '', a: '', h: '', edit: -1 }; persist();
  };
  const addBulk = () => { d.bulk.split('\n').forEach(line => { const [q, a, h] = line.split('::').map(x => (x || '').trim()); if (q && a) d.qs.push({ q, a, h: h || '' }); }); d.bulk = ''; persist(); };
  const removeQ = i => { d.qs.splice(i, 1); if (i < d.i) d.i -= 1; else if (i === d.i) fresh(); d.i = Math.min(d.i, d.qs.length); d.f = { q: '', a: '', h: '', edit: -1 }; persist(); };
  const top = ranked(d.scores)[0];
  const side = <>
    <Row k="السؤال" v={done ? 'انتهت' : `${d.i + 1} / ${d.qs.length}`} />
    <div className="side-divider" />
    <div className="participants-title"><Trophy size={15} /> لوحة النقاط</div>
    <Ranking scores={d.scores} />
    <button className="outline-btn full-btn" onClick={() => { d.i = 0; d.scores = {}; fresh(); force(); }}>جولة جديدة (تصفير النقاط)</button>
  </>;
  const play = done || !cur ? <div className="gq"><small>انتهت الأسئلة</small><h3>{top ? `🏆 الفائز: ${top[0]} (${top[1]} نقطة)` : 'لا توجد نقاط'}</h3></div> : <>
    <div className={`gq ${d.reveal ? 'revealed' : ''}`} key={d.i}>
      <small>السؤال {d.i + 1} من {d.qs.length}</small>
      <h3>{cur.q}</h3>
      {d.hint && cur.h && <p className="gm-hint">💡 {cur.h}</p>}
      {d.reveal && <div className="ans">{splitAnswers(cur.a)[0]}{d.solved && <small>جاوب: <U>{d.solved}</U></small>}</div>}
    </div>
    {!d.reveal && <div className="gm-row">
      <input className="gm-input short" placeholder="اسم اللاعب" value={d.who} onChange={e => { d.who = e.target.value; force(); }} />
      <input className="gm-input" placeholder="إجابته" value={d.ans} onChange={e => { d.ans = e.target.value; force(); }} onKeyDown={e => e.key === 'Enter' && manual()} />
      <button className="outline-btn" onClick={manual}><Check size={15} /> تحقق</button>
    </div>}
    {d.msg && <p className="gm-hint" role="status">{d.msg}</p>}
    <div className="gm-row center actions">
      {cur.h && !d.reveal && <button className="outline-btn" onClick={() => { d.hint = true; force(); }}><Lightbulb size={15} /> تلميح</button>}
      {!d.reveal && <button className="outline-btn" onClick={() => { d.reveal = true; force(); }}><Eye size={15} /> كشف الإجابة</button>}
      <button className="primary-btn" onClick={next}><SkipForward size={15} /> {d.i + 1 >= d.qs.length ? 'إنهاء' : 'السؤال التالي'}</button>
    </div>
  </>;
  const field = (k, label) => <label className="field-label">{label}<input value={d.f[k]} onChange={e => { d.f[k] = e.target.value; force(); }} /></label>;
  const edit = <>
    {field('q', 'السؤال')}{field('a', 'الإجابة (للبدائل افصل بـ | مثل: 7|سبعة)')}{field('h', 'تلميح (اختياري)')}
    <div className="gm-row">
      <button className="primary-btn" disabled={!d.f.q.trim() || !d.f.a.trim()} onClick={submitForm}><Plus size={15} /> {d.f.edit >= 0 ? 'حفظ التعديل' : 'إضافة السؤال'}</button>
      {d.f.edit >= 0 && <button className="outline-btn" onClick={() => { d.f = { q: '', a: '', h: '', edit: -1 }; force(); }}>إلغاء</button>}
    </div>
    <label className="field-label">إضافة جماعية — سطر لكل سؤال: السؤال :: الإجابة :: تلميح<textarea rows="3" value={d.bulk} onChange={e => { d.bulk = e.target.value; force(); }} /></label>
    <button className="outline-btn" disabled={!d.bulk.trim()} onClick={addBulk}>إضافة الأسطر</button>
    <div className="qlist">{d.qs.map((q, i) => <div className="q" key={i}>
      <span>{i + 1}. {q.q}<small>الإجابة: {q.a}</small></span>
      <button className="icon-btn" aria-label="تعديل" onClick={() => { d.f = { q: q.q, a: q.a, h: q.h || '', edit: i }; force(); }}><Pencil size={13} /></button>
      <button className="icon-btn" aria-label="حذف" onClick={() => removeQ(i)}><Trash2 size={13} /></button>
    </div>)}</div>
    <p className="gm-hint">الأسئلة تُحفظ تلقائيًا في هذا المتصفح.</p>
  </>;
  return <Shell title="خمنها" side={side}>
    <div className="seg tabs">
      <button className={d.tab === 'play' ? 'on' : ''} onClick={() => { d.tab = 'play'; force(); }}>اللعب</button>
      <button className={d.tab === 'edit' ? 'on' : ''} onClick={() => { d.tab = 'edit'; force(); }}>الأسئلة ({d.qs.length})</button>
    </div>
    {d.tab === 'play' ? play : edit}
  </Shell>;
}

/* ================= معركة الكلمات ================= */
const WB_SECONDS = 90;
const wordPoints = w => { const n = [...w].length; return n <= 3 ? n : n + (n - 3) * 2; };
const counts = list => list.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {});
function WordBattle({ reg, report }) {
  const force = useForce(), clock = useClock();
  const x = useGame(() => { const rounds = loadWordRounds(), r = rnd(rounds.length); return { rounds, r, cur: rounds[r], phase: 'idle', left: WB_SECONDS, scores: {}, round: {}, words: [], multiplier: Math.max(1, Number(options('words').multiplier) || 1), n: 1 }; }, { id: 'words', active: x => x.phase === 'live' || Object.keys(x.scores).length > 0, config: ['rounds', 'multiplier'], resume: x => { if (x.phase === 'live') clock.countdown(x.left, left => { x.left = left; force(); }, finish); } });
  // الجولة الحالية محفوظة بذاتها، فلا يغيّرها تعديل المحتوى أثناءها
  const current = () => x.cur;
  const isEn = /[a-z]/i.test(current().letters[0]);
  const finish = () => { clock.stop(); x.phase = 'done'; force(); const top = ranked(x.round)[0]; if (top) report(top[0], 'انتهت الجولة', createWin(`🏆 ${top[0]} تصدّر الجولة بـ ${top[1]} نقطة`, top[0])); };
  const start = () => { if (x.phase === 'done') { x.r += 1; x.n += 1; } x.cur = x.rounds[x.r % x.rounds.length]; clock.stop(); x.phase = 'live'; x.words = []; x.round = {}; x.left = WB_SECONDS; clock.countdown(WB_SECONDS, left => { x.left = left; force(); }, finish); force(); };
  const submit = (u, t, explicit) => {
    const raw = normalize(t); if (!raw) return explicit ? 'اكتب كلمة بعد الأمر' : null;
    if (x.phase !== 'live') return explicit ? 'انتظر بدء الجولة' : null;
    const cur = current(), dict = cur.words.map(w => normalize(w)), at = dict.indexOf(raw);
    if (at < 0) {
      if (!explicit) return null;
      const have = counts(cur.letters.map(l => normalize(l)));
      const fits = Object.entries(counts([...raw.replace(/ /g, '')])).every(([c, n]) => (have[c] || 0) >= n);
      return [...raw].length < 3 ? 'الكلمة قصيرة (3 أحرف على الأقل)' : !fits ? 'الكلمة تحتوي حرفًا غير متاح' : 'الكلمة غير موجودة في قاموس الجولة';
    }
    if (x.words.some(z => z.key === raw)) return 'سُجّلت هذه الكلمة من قبل';
    const word = cur.words[at], pts = wordPoints(word) * x.multiplier;
    x.words.push({ user: u, word, key: raw, pts }); x.scores[u] = (x.scores[u] || 0) + pts; x.round[u] = (x.round[u] || 0) + pts;
    sound('drop');
    if (x.words.length === new Set(dict).size) finish(); else force();
    return `✅ ${u}: ${word} (+${pts})`;
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'word' || c?.cmd === 'answer') return submit(u, c.args, true);
      if (c?.cmd === 'start' || c?.cmd === 'next') return hostOnly(sender, () => (start(), 'بدأت جولة الكلمات'));
      if (c) return null;
      return /\s/.test(clean(t)) ? null : submit(u, t, false);
    }
  };
  const cur = current(), total = new Set(cur.words.map(w => normalize(w))).size;
  const side = <><Row k="الجولة" v={x.n} /><Row k="الكلمات" v={`${x.words.length} / ${total}`} /><div className="side-divider" /><Ranking scores={x.scores} /></>;
  return <Shell title="معركة الكلمات" side={side}>
    <div className="center-box"><TideTimer left={x.left} total={WB_SECONDS} running={x.phase === 'live'} urgentAt={10} /></div>
    <div className={`wordbattle-letters ${x.phase}`} dir={isEn ? 'ltr' : 'rtl'}>{cur.letters.map((l, i) => <b key={`${x.n}-${i}`} style={{ '--i': i }}>{x.phase === 'idle' ? '?' : l}</b>)}</div>
    <p className="gm-hint center">اكتب الكلمة في الشات مباشرة أو <code>!word كلمة</code> — الكلمة الأطول نقاطها أعلى.</p>
    <div className="progress" aria-hidden="true"><i style={{ width: `${x.words.length / total * 100}%` }} /></div>
    <div className="wordbattle-log">{x.words.slice().reverse().map(w => <div key={w.key}><b><U>{w.user}</U></b><span dir="auto">{w.word}</span><strong>+{w.pts}</strong></div>)}{!x.words.length && <p className="gm-hint">{x.phase === 'live' ? 'بانتظار أول كلمة من الجمهور.' : 'ابدأ الجولة لكشف الحروف.'}</p>}</div>
    {x.phase === 'done' && <><Winner>{ranked(x.round)[0] ? <>🏆 متصدر الجولة: <U>{ranked(x.round)[0][0]}</U></> : 'انتهت الجولة دون كلمات'}</Winner>
      <p className="gm-hint">كلمات فاتتكم: {cur.words.filter(w => !x.words.some(z => z.key === normalize(w))).slice(0, 12).join('، ') || 'لا شيء!'}</p></>}
    <div className="gm-row center actions">{x.phase === 'live' ? <button className="outline-btn" onClick={finish}>إنهاء الجولة</button> : <button className="primary-btn big" onClick={start}><Play size={15} /> {x.phase === 'done' ? 'جولة بحروف جديدة' : 'ابدأ الجولة'}</button>}</div>
  </Shell>;
}

/* ================= العواصم ================= */
function Capitals({ reg }) {
  const force = useForce();
  const x = useGame(() => ({ order: shuffle(CAPITALS.map((_, i) => i)), p: 0, solved: false, scores: {}, points: Math.max(0, Number(options('capitals').points ?? 1)), winner: '', at: performance.now(), ms: 0 }), { id: 'capitals', active: x => x.p > 0 || x.solved || Object.keys(x.scores).length > 0, config: ['points'], fix: x => { x.at = performance.now(); } });
  const current = () => CAPITALS[x.order[x.p]];
  const answer = (u, t, explicit) => {
    if (x.solved) return explicit ? 'تم تسجيل إجابة هذه الجولة' : null;
    const r = matchAnswer(t, splitAnswers(current()[3]));
    if (r.ok) { x.solved = true; x.winner = u; x.ms = performance.now() - x.at; x.scores[u] = (x.scores[u] || 0) + x.points; force(); return createWin(`إجابة صحيحة يا ${u}! +${x.points}`, u); }
    return r.close ? `${u}: قريب جدًا! 🔥` : (explicit ? 'إجابة غير صحيحة، حاول مرة أخرى' : null);
  };
  const next = () => {
    x.p += 1;
    if (x.p >= x.order.length) { const last = x.order[x.order.length - 1]; x.order = shuffle(CAPITALS.map((_, i) => i)); if (x.order[0] === last) x.order.reverse(); x.p = 0; }
    x.solved = false; x.winner = ''; x.at = performance.now(); force();
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'answer') return answer(u, c.args, true);
      if (c?.cmd === 'next') return hostOnly(sender, () => (next(), 'الدولة التالية'));
      return c ? null : answer(u, t, false);
    }
  };
  const q = current(), shown = splitAnswers(q[3])[0];
  const side = <><Row k="السؤال" v={`${x.p + 1} / ${x.order.length}`} /><Row k="الحالة" v={x.solved ? 'مكشوفة' : 'مفتوح'} /><div className="side-divider" /><Ranking scores={x.scores} /></>;
  return <Shell title="عواصم العالم" side={side}>
    <div className="capital-scene" key={q[1]}>
      <div className="capital-flag" aria-hidden="true">{q[0]}</div><small>ما عاصمة</small>
      <h3 dir="auto">{q[1]}</h3><span className="cap-en" dir="ltr">{q[2]}</span>
      {x.solved ? <div className="capital-answer" dir="auto">{shown}<small>{x.winner ? <>أجاب أولًا: <U>{x.winner}</U> · {(x.ms / 1000).toFixed(1)} ث</> : 'لم يجب أحد'}</small></div>
        : <div className="capital-command">اكتب اسم العاصمة في الشات — بالعربي أو English</div>}
    </div>
    <div className="gm-row center actions">{!x.solved && <button className="outline-btn" onClick={() => { x.solved = true; force(); }}><Eye size={15} /> كشف الإجابة</button>}<button className="primary-btn" onClick={next}><SkipForward size={15} /> الدولة التالية</button></div>
  </Shell>;
}

/* ================= فك الشيفرة ================= */
function DecodeGame({ reg }) {
  const force = useForce(), clock = useClock();
  const scramble = word => { const letters = [...word.replace(/ /g, '')]; let out; let tries = 0; do out = shuffle(letters); while ((out.join('') === letters.join('') || out.join('') === [...letters].reverse().join('')) && ++tries < 30); return out; };
  const x = useGame(() => {
    const seconds = Math.max(10, Math.min(90, Number(options('decode').duration) || 20));
    const words = loadDecodeWords(), draw = bag(words.length), answer = words[draw()];
    return { words, draw, answer, scrambled: scramble(answer), seconds, left: seconds, phase: 'idle', winner: '', scores: {} };
  }, { id: 'decode', active: x => x.phase !== 'idle' || Object.keys(x.scores).length > 0, config: ['draw', 'seconds', 'words'], fix: x => { if (x.phase === 'idle') x.left = x.seconds; }, resume: x => { if (x.phase === 'live') clock.countdown(x.left, left => { x.left = left; force(); }, timeout); } });
  const load = () => { clock.stop(); x.answer = x.words[x.draw()]; x.scrambled = scramble(x.answer); x.left = x.seconds; x.phase = 'idle'; x.winner = ''; force(); };
  const timeout = () => { x.phase = 'timeout'; sound('error'); force(); };
  // لا تُعاد كلمة انكشفت إجابتها
  const start = () => { if (x.phase === 'live') return; if (x.phase !== 'idle') load(); x.phase = 'live'; x.left = x.seconds; clock.countdown(x.seconds, left => { x.left = left; force(); }, timeout); force(); };
  const answer = (u, t) => {
    if (x.phase !== 'live') return x.phase === 'idle' ? 'ابدأ الجولة أولًا' : 'تم حسم الجولة';
    if (!matchAnswer(t, [x.answer], { allowClose: false }).ok) return null;
    clock.stop(); x.winner = u; x.phase = 'won'; x.scores[u] = (x.scores[u] || 0) + 1; force();
    return createWin(`🏆 ${u} فك الشيفرة: ${x.answer}`, u);
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'start') return hostOnly(sender, () => (start(), 'بدأت جولة فك الشيفرة'));
      if (c?.cmd === 'next') return hostOnly(sender, () => (load(), 'كلمة جديدة'));
      if (c?.cmd === 'answer') return answer(u, c.args);
      return c || x.phase !== 'live' ? null : answer(u, t);
    }
  };
  const solved = x.phase === 'won' || x.phase === 'timeout';
  const hint = x.phase === 'live' && x.left <= x.seconds / 2;
  const letters = solved ? [...x.answer.replace(/ /g, '')] : x.scrambled;
  return <Shell title="فك الشيفرة" side={<><Row k="الحالة" v={{ idle: 'جاهزة', live: 'جارية', won: 'محسومة', timeout: 'انتهى الوقت' }[x.phase]} /><div className="side-divider" /><Ranking scores={x.scores} /></>}>
    <div className="newgame decode-game">
      <div className="center-box"><TideTimer left={x.left} total={x.seconds} running={x.phase === 'live'} /></div>
      <div className={`tiles-row ${solved ? 'solved' : ''}`} dir="rtl" aria-label="الحروف المبعثرة">{letters.map((l, i) => <b key={`${x.answer}-${solved}-${i}`} style={{ '--i': i }}>{x.phase === 'idle' ? '?' : l}</b>)}</div>
      {hint && <p className="gm-hint center">💡 تبدأ الكلمة بحرف «{[...x.answer][0]}»</p>}
      {x.phase === 'won' && <Winner>🏆 <U>{x.winner}</U> حلّها: <b>{x.answer}</b></Winner>}
      {x.phase === 'timeout' && <Winner tone="lose">انتهى الوقت — الإجابة كانت <b>{x.answer}</b></Winner>}
      <div className="gm-row center actions"><button className="primary-btn big" onClick={start} disabled={x.phase === 'live'}><Play size={15} /> {x.phase === 'live' ? 'الجولة جارية' : 'ابدأ الجولة'}</button><button className="outline-btn" onClick={load}><SkipForward size={15} /> كلمة جديدة</button></div>
    </div>
  </Shell>;
}

/* ================= فك القنبلة ================= */
function BombGame({ reg }) {
  const force = useForce(), clock = useClock();
  const x = useGame(() => { const seconds = Math.max(10, Math.min(60, Number(options('bomb').duration) || 20)); return { code: '', seconds, left: seconds, phase: 'idle', solved: '', scores: {} }; }, { id: 'bomb', active: x => x.phase !== 'idle' || Object.keys(x.scores).length > 0, config: ['seconds'], resume: x => { if (x.phase === 'live') clock.countdown(x.left, left => { x.left = left; force(); }, boom); } });
  const boom = () => { x.phase = 'boom'; sound('boom'); force(); };
  const reset = () => { clock.stop(); x.code = String(1000 + rnd(9000)); x.left = x.seconds; x.phase = 'live'; x.solved = ''; clock.countdown(x.seconds, left => { x.left = left; force(); }, boom); force(); };
  const check = (u, t) => {
    if (x.phase !== 'live') return x.phase === 'safe' ? 'تم فك القنبلة' : 'القنبلة غير مفعلة';
    if (bare(t) !== x.code) return null;
    clock.stop(); x.solved = u; x.phase = 'safe'; x.scores[u] = (x.scores[u] || 0) + 1; force();
    return createWin(`💥 تم فك القنبلة بواسطة ${u}`, u);
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'start' || c?.cmd === 'reset') return hostOnly(sender, () => (reset(), 'بدأ العد التنازلي'));
      if (c?.cmd === 'answer') return check(u, c.args);
      if (c?.cmd || x.phase !== 'live') return null;
      return check(u, t);   // "!1234" و "١٢٣٤" و "1234"
    }
  };
  const label = { idle: 'ARMED', live: 'ARMED', safe: 'SAFE', boom: 'BOOM' }[x.phase];
  return <Shell title="فك القنبلة" side={<><Row k="الحالة" v={{ idle: 'جاهزة', live: 'مفعّلة', safe: 'تم الفك', boom: 'انفجرت' }[x.phase]} /><div className="side-divider" /><Ranking scores={x.scores} /></>}>
    <div className={`newgame bomb-game ${x.phase}`}>
      <div className="fuse" aria-hidden="true"><i style={{ width: `${x.left / x.seconds * 100}%` }} /></div>
      <div className="bomb-core">
        <strong dir="ltr">{label}</strong>
        {x.phase === 'live' ? <div className="bomb-secret-code" aria-label="رمز التحدي" dir="ltr">{[...x.code].map((c, i) => <span key={`${x.code}-${i}`} style={{ '--i': i }}>{c}</span>)}</div>
          : <div className="bomb-secret-code idle" dir="ltr">{[0, 1, 2, 3].map(i => <span key={i} style={{ '--i': i }}>•</span>)}</div>}
        <small>{x.phase === 'live' ? 'أرسل الرمز في الشات' : x.phase === 'idle' ? 'ابدأ الجولة لعرض الرمز' : ''}</small>
      </div>
      <div className="center-box"><TideTimer left={x.left} total={x.seconds} running={x.phase === 'live'} /></div>
      {x.phase === 'safe' && <Winner>🔓 القنبلة آمنة — الفائز <b><U>{x.solved}</U></b></Winner>}
      {x.phase === 'boom' && <Winner tone="lose">انفجرت القنبلة. الرمز كان <b dir="ltr">{x.code}</b></Winner>}
      <div className="gm-row center actions"><button className="primary-btn big" onClick={reset}><RotateCcw size={15} /> {x.phase === 'live' ? 'إعادة تشغيل' : 'ابدأ القنبلة'}</button></div>
    </div>
  </Shell>;
}

/* ================= المتاهة ================= */
function createMaze() {
  const size = 11, grid = Array.from({ length: size }, () => Array(size).fill('#'));
  const stack = [[9, 5]], visited = new Set(['9,5']); grid[9][5] = '.';
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const next = shuffle([[-2, 0], [2, 0], [0, -2], [0, 2]]).map(([dr, dc]) => [r + dr, c + dc, dr, dc]).find(([nr, nc]) => nr >= 1 && nr <= 9 && nc >= 1 && nc <= 9 && !visited.has(`${nr},${nc}`));
    if (!next) { stack.pop(); continue; }
    const [nr, nc, dr, dc] = next; grid[r + dr / 2][c + dc / 2] = '.'; grid[nr][nc] = '.'; visited.add(`${nr},${nc}`); stack.push([nr, nc]);
  }
  grid[10][5] = '.'; grid[0][5] = '.';
  return grid.map(row => row.join(''));
}
const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const DIR_ALIASES = new Map([['up', 'up'], ['فوق', 'up'], ['اعلي', 'up'], ['down', 'down'], ['تحت', 'down'], ['اسفل', 'down'], ['left', 'left'], ['يسار', 'left'], ['right', 'right'], ['يمين', 'right']]);
const PLAYER_TONES = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];
function MazeGame({ reg, report }) {
  const force = useForce();
  const x = useGame(() => ({ players: {}, winner: '', round: 1, maze: createMaze() }), { id: 'maze', active: x => Object.keys(x.players).length > 0 });
  const move = (user, dir, steps = 1) => {
    if (x.winner) return 'انتهت الجولة بالفعل';
    let { r, c } = x.players[user] || { r: 10, c: 5 }; const [dr, dc] = DIRS[dir]; let walked = 0;
    while (walked < steps && x.maze[r + dr]?.[c + dc] === '.') { r += dr; c += dc; walked += 1; if (r === 0) break; }
    x.players[user] = { r, c };
    if (!walked) { sound('thump'); force(); return 'يوجد جدار أمامك! اختر اتجاهًا آخر.'; }
    sound('tick');
    if (r === 0 && c === 5) x.winner = user;
    force();
    return x.winner ? createWin(`🏆 ${user} وصل إلى المخرج وفاز بالمتاهة!`, user) : `تحرّك ${user} (${walked})`;
  };
  const reset = () => { x.players = {}; x.winner = ''; x.maze = createMaze(); x.round += 1; force(); };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'next' || c?.cmd === 'reset') return hostOnly(sender, () => (reset(), 'متاهة جديدة'));
      const m = bare(t).match(/^(\S+)(?:\s+([1-9]))?$/); if (!m) return null;
      const dir = DIR_ALIASES.get(normalize(m[1]));
      return dir ? move(u, dir, Math.min(5, Number(m[2]) || 1)) : null;
    }
  };
  const hostMove = dir => { const r = move(HOST_NAME, dir); if (r?.won) report(HOST_NAME, dir, r); };
  const players = Object.entries(x.players);
  const dist = p => p.r;
  const side = <><Row k="الجولة" v={x.round} /><Row k="المشاركون" v={<Odometer value={players.length} />} /><div className="side-divider" />{[...players].sort((a, b) => dist(a[1]) - dist(b[1])).map(([name, pos], i) => <Person key={name} name={name} i={i} end={<b>{pos.r === 0 ? '🏁' : `${Math.round((10 - pos.r) * 10)}%`}</b>} />)}{!players.length && <p className="gm-hint">بانتظار أول حركة.</p>}</>;
  return <Shell title="المتاهة" side={side}>
    <div className="newgame maze-game">
      <div className="maze-board" dir="ltr">
        <div className="maze-grid" role="img" aria-label="خريطة المتاهة: البداية أسفل والمخرج أعلى">
          {x.maze.map((line, r) => [...line].map((cell, c) => <div key={`${r}-${c}`} className={`maze-cell ${cell === '#' ? 'wall' : 'path'} ${r === 0 && c === 5 ? 'exit' : ''} ${r === 10 && c === 5 ? 'start' : ''}`} />))}
        </div>
        <div className="maze-players" aria-hidden="true">{players.map(([name, p], i) => { const same = players.slice(0, i).filter(([, q]) => q.r === p.r && q.c === p.c).length; return <span key={`${x.round}-${name}`} className={`maze-dot ${PLAYER_TONES[i % 6]}`} title={name} style={{ '--r': p.r, '--c': p.c, '--off': same % 4 }}><Avatar name={name} /></span>; })}</div>
      </div>
      {x.winner && <Winner>🏆 فاز <U>{x.winner}</U>! وصل إلى المخرج أولًا.</Winner>}
      <p className="gm-hint center">من الشات: <code>!أعلى</code> <code>!أسفل</code> <code>!يمين</code> <code>!يسار</code> — ويمكن إضافة خطوات: <code>!يمين 3</code></p>
      <div className="maze-pad" dir="ltr"><button aria-label="أعلى" onClick={() => hostMove('up')}><ArrowUp size={18} /></button><div><button aria-label="يسار" onClick={() => hostMove('left')}><ArrowLeft size={18} /></button><button aria-label="أسفل" onClick={() => hostMove('down')}><ArrowDown size={18} /></button><button aria-label="يمين" onClick={() => hostMove('right')}><ArrowRight size={18} /></button></div><small>أزرار تجريبية للمضيف</small></div>
      <div className="gm-row center actions"><button className="outline-btn" onClick={reset}><RotateCcw size={14} /> متاهة جديدة</button></div>
    </div>
  </Shell>;
}

/* ================= جولة M92 ================= */
function M92Round({ reg, report }) {
  const force = useForce(), clock = useClock();
  const x = useGame(() => ({ i: 0, phase: 'idle', solved: '', scores: {}, cups: [0, 1, 2], ball: 0, tried: new Set() }), { id: 'm92-round', active: x => x.phase !== 'done' && (x.phase !== 'idle' || x.i > 0), resume: x => { if (x.phase === 'peek' || x.phase === 'shuffle') open(); } });
  const stage = () => M92_STAGES[x.i];
  const open = () => {
    clock.stop(); x.solved = ''; x.tried = new Set();
    if (!stage().cups) { x.phase = 'live'; force(); return; }
    // أكواب حقيقية: كشف ← خلط ← تخمين
    x.cups = [0, 1, 2]; x.ball = rnd(3); x.phase = 'peek';
    clock.later(1300, () => {
      x.phase = 'shuffle'; force(); let n = 0;
      const swap = () => {
        if (n++ >= 8) { x.phase = 'live'; force(); return; }
        const a = rnd(3), b = (a + 1 + rnd(2)) % 3, next = [...x.cups]; [next[a], next[b]] = [next[b], next[a]]; x.cups = next; sound('tick'); force(); clock.later(460, swap);
      };
      clock.later(500, swap);
    });
    force();
  };
  const next = () => {
    if (x.i >= M92_STAGES.length - 1) {
      clock.stop(); x.phase = 'done'; force(); const top = ranked(x.scores)[0];
      if (top) report(top[0], 'نهاية الجولة', createWin(`👑 ${top[0]} بطل جولة M92`, top[0]));
      return;
    }
    x.i += 1; open();
  };
  const restart = () => { clock.stop(); x.i = 0; x.scores = {}; x.solved = ''; x.phase = 'idle'; force(); };
  const answer = (u, t) => {
    if (x.phase !== 'live') return x.phase === 'solved' ? 'انتهت هذه المرحلة' : 'انتظر فتح المرحلة';
    const cups = stage().cups;
    if (cups) {
      const guess = bare(t); if (!/^[1-3]$/.test(guess)) return null;
      if (x.tried.has(u)) return `${u}: لديك اختيار واحد`; x.tried.add(u);
      // x.cups[موضع] = رقم الكوب؛ الكرة تحت الكوب x.ball
      if (x.cups[Number(guess) - 1] !== x.ball) { force(); return `${u}: ليس هذا الكوب`; }
    } else if (!matchAnswer(t, splitAnswers(stage().a), { allowClose: false }).ok) return null;
    x.solved = u; x.phase = 'solved'; x.scores[u] = (x.scores[u] || 0) + 1; force();
    return createWin(`🏆 ${u} حلّ المرحلة: ${stage().type}`, u);
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'start') return hostOnly(sender, () => { if (x.phase === 'done') restart(); if (x.phase !== 'idle') return 'الجولة جارية'; open(); return 'بدأت جولة M92'; });
      if (c?.cmd === 'next') return hostOnly(sender, () => { if (x.phase === 'idle' || x.phase === 'done') return 'ابدأ الجولة أولًا'; next(); return 'المرحلة التالية'; });
      if (c?.cmd === 'answer') return answer(u, c.args);
      return c?.cmd || x.phase !== 'live' ? null : answer(u, t);
    }
  };
  const cur = stage(), top = ranked(x.scores)[0];
  const lifted = x.phase === 'peek' || x.phase === 'solved';
  return <Shell title="جولة M92" side={<><Row k="المرحلة" v={`${x.i + 1} / ${M92_STAGES.length}`} /><Row k="النوع" v={cur.type} /><div className="side-divider" /><Ranking scores={x.scores} /></>}>
    <div className="newgame m92-round-game">
      <ol className="round-progress">{M92_STAGES.map((s, i) => <li key={s.type} className={i === x.i && x.phase !== 'done' ? 'active' : i < x.i || x.phase === 'done' ? 'past' : ''}>{i + 1}</li>)}</ol>
      {x.phase === 'done' ? <div className="stage-card"><div className="stage-icon">👑</div><h3>{top ? <>بطل الجولة: <U>{top[0]}</U> — {top[1]} نقطة</> : 'انتهت الجولة دون نقاط'}</h3></div> :
        <div className="stage-card" key={x.i}><span className="tag">{cur.type}</span>
          {x.phase === 'idle' ? <h3>اضغط «ابدأ» لكشف المرحلة</h3> : <h3>{cur.q}</h3>}
          {cur.cups && x.phase !== 'idle' && <div className="cups" dir="ltr">{[0, 1, 2].map(cup => { const pos = x.cups.indexOf(cup); return <div key={cup} className={`cup ${lifted && cup === x.ball ? 'lifted' : ''}`} style={{ '--pos': pos }}><i className="ball" style={{ opacity: cup === x.ball && lifted ? 1 : 0 }} /><span>{x.phase === 'live' || x.phase === 'solved' ? pos + 1 : ''}</span></div>; })}</div>}
        </div>}
      {x.phase === 'solved' && <Winner>🏆 <U>{x.solved}</U> فاز بهذه المرحلة</Winner>}
      <div className="gm-row center actions">
        {x.phase === 'idle' && <button className="primary-btn big" onClick={open}><Play size={15} /> ابدأ</button>}
        {x.phase !== 'idle' && x.phase !== 'done' && <button className={x.phase === 'solved' ? 'primary-btn' : 'outline-btn'} onClick={next}><SkipForward size={15} /> {x.i >= M92_STAGES.length - 1 ? 'إعلان البطل' : 'المرحلة التالية'}</button>}
        {x.phase !== 'idle' && <button className="outline-btn" onClick={restart}><RotateCcw size={14} /> من البداية</button>}
      </div>
    </div>
  </Shell>;
}

export const RealGames = {
  roulette: Roulette, guess: Guess, chairs: Chairs, typing: TypeRace, drawguess: DrawGuess, words: WordBattle, capitals: Capitals,
  feud: Feud, decode: DecodeGame, bomb: BombGame, protection: ProtectionGame, fishing: FishingGame, maze: MazeGame, 'm92-round': M92Round,
  truefalse: TrueFalseGame, minority: MinorityGame, race: RaceGame
};

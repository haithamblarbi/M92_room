import React, { useEffect, useRef } from 'react';
import { Play, SkipForward, Eye, RotateCcw, Flag } from 'lucide-react';
import { Shell, Row, T, shuffle, rnd, useForce, useClock, sound, Winner, options, hostOnly, useGame, HOST_NAME } from '../ui.jsx';
import { parseCommand } from '../text.js';
import { readValidatedStorage } from '../storage.js';
import { createWin } from '../leaderboard.js';
import { Odometer, TideTimer } from '../motion/ui.jsx';
import { Avatar, U } from '../avatars.jsx';
import { Wall } from '../wall.jsx';
import { readChoice, judgeTruth, judgeMinority, settleRound, fastest, isPush, standings, PUSH_COOLDOWN } from './crowd-rules.js';
import { TRUTH_QUESTIONS, MINORITY_QUESTIONS } from './crowd-content.js';

/** سؤال صالح من التخزين، وإلا القائمة الأصلية */
const bank = (key, valid, fallback) => { const list = (readValidatedStorage(key, null, 'array') || []).filter(valid); return list.length ? list : fallback; };
const text = v => typeof v === 'string' && v.trim().length > 0;

/** رسم مجمّع: آلاف الرسائل لا تعيد الرسم أكثر من عدة مرات في الثانية */
function useThrottle(force) {
  const id = useRef(null);
  useEffect(() => () => clearTimeout(id.current), []);
  return () => { if (!id.current) id.current = setTimeout(() => { id.current = null; force(); }, 150); };
}

/* ================= الإقصاء بالتصويت (صح أو خطأ / الأقلية تنجو) ================= */
const MODES = {
  truefalse: {
    title: 'صح أو خطأ', words: [['صح', 'صحيح', 'true'], ['خطا', 'خطأ', 'غلط', 'false']],
    questions: () => bank('m92_truefalse_questions', x => text(x?.q) && typeof x.a === 'boolean', TRUTH_QUESTIONS),
    labels: () => ['صح', 'خطأ'], judge: judgeTruth, goal: 1,
    intro: 'اكتب 1 للصح أو 2 للخطأ. المخطئ يخرج، وآخر لاعب يفوز.',
    voided: 'لم يجب أحد بشكل صحيح — لا خروج في هذه الجولة'
  },
  minority: {
    title: 'الأقلية تنجو', words: [],
    questions: () => bank('m92_minority_questions', x => text(x?.q) && text(x.one) && text(x.two), MINORITY_QUESTIONS),
    labels: q => [q.one, q.two], judge: judgeMinority, goal: 2,
    intro: 'اكتب 1 أو 2. من يختار الأقل تصويتًا يبقى.',
    voided: 'تعادل أو إجماع — لا خروج في هذه الجولة'
  }
};

function VoteGame({ id, reg, report }) {
  const mode = MODES[id], force = useForce(), clock = useClock(), later = useThrottle(force);
  const d = useGame(() => {
    const cfg = options(id), list = mode.questions();
    return { list, order: shuffle(list.map((_, i) => i)), at: -1, seconds: Number(cfg.duration) || 15, max: Number(cfg.rounds) || 12, phase: 'idle', round: 0, alive: null, aliveSet: null, votes: new Map(), times: new Map(), out: [], counts: [0, 0], keep: null, voided: false, winner: '', left: 0, started: 0, note: '', q: null };
  }, {
    id, active: d => d.phase === 'ask' || d.phase === 'reveal', config: ['list', 'seconds', 'max'],
    fix: d => { d.left = Math.min(d.left, d.seconds); d.started = performance.now() - (d.seconds - d.left) * 1000; },
    resume: d => { if (d.phase === 'ask') clock.countdown(d.left, left => { d.left = left; force(); }, reveal); }
  });
  // إذا تغيّر بنك الأسئلة من اللوحة يُعاد ترتيبه
  const question = () => { if (d.order.length !== d.list.length) d.order = shuffle(d.list.map((_, i) => i)); return d.list[d.order[d.at % d.order.length]]; };
  const ask = () => {
    if (d.phase === 'ask' || d.phase === 'end') return null;
    clock.stop(); d.at += 1; d.round += 1; d.q = question(); d.phase = 'ask'; d.votes = new Map(); d.counts = [0, 0]; d.out = []; d.keep = null; d.note = ''; d.left = d.seconds; d.started = performance.now();
    clock.countdown(d.seconds, left => { d.left = left; force(); }, reveal); force();
    return `السؤال ${d.round}`;
  };
  const finish = winner => { d.phase = 'end'; d.winner = winner || ''; if (winner) report(winner, 'انتهت اللعبة', createWin(`🏆 ${winner} فاز في ${mode.title}`, winner)); };
  function reveal() {
    if (d.phase !== 'ask') return;
    clock.stop(); sound('thump');
    if (d.alive == null && d.votes.size < 2) { d.phase = 'idle'; d.round = 0; d.note = 'نحتاج لاعبَين على الأقل في الجولة الأولى'; force(); return; }
    d.keep = mode.judge(d.counts, d.q);
    const result = settleRound(d.alive, d.votes, d.keep);
    d.alive = result.alive; d.aliveSet = new Set(d.alive); d.out = result.out; d.voided = result.voided; d.phase = 'reveal';
    // نهاية اللعبة: وصلنا للعدد المطلوب، أو انتهت الجولات — ويحسم الأسرع
    if (d.alive.length <= mode.goal || d.round >= d.max) finish(fastest(d.alive, d.times));
    force();
  }
  const vote = (user, choice) => {
    if (d.phase !== 'ask' || user === HOST_NAME) return null;
    if (d.aliveSet && !d.aliveSet.has(user)) return null;
    if (d.votes.has(user)) return null;
    d.votes.set(user, choice); d.counts[choice - 1] += 1; d.times.set(user, (d.times.get(user) || 0) + performance.now() - d.started);
    later(); return null;
  };
  const restart = () => { clock.stop(); d.order = shuffle(d.order); d.at = -1; d.round = 0; d.alive = null; d.aliveSet = null; d.votes = new Map(); d.times = new Map(); d.out = []; d.winner = ''; d.note = ''; d.phase = 'idle'; force(); };
  reg.current = {
    handle: (user, message, sender) => {
      const choice = readChoice(message, mode.words);
      if (choice) return vote(user, choice);
      const c = parseCommand(message);
      if (c?.cmd === 'start' || c?.cmd === 'next') return hostOnly(sender, () => { if (d.phase === 'end') restart(); return ask() || 'الجولة جارية'; });
      return null;
    }
  };
  const q = d.phase !== 'idle' ? d.q : null, labels = q ? mode.labels(q) : null;
  const shown = d.phase === 'reveal' || d.phase === 'end', total = d.counts[0] + d.counts[1];
  const side = <><Row k="الجولة" v={d.round ? `${d.round} / ${d.max}` : '—'} /><Row k="الباقون" v={d.alive ? <Odometer value={d.alive.length} /> : 'مفتوح'} /><Row k="وقت الإجابة" v={`${d.seconds} ث`} /><div className="side-divider" /><p className="gm-hint">{mode.intro} عند انتهاء الجولات يفوز الأسرع إجابةً بين الباقين.</p></>;
  return <Shell title={mode.title} side={side}>
    <div className={`vote-stage ${id} phase-${d.phase}`}>
      {!q ? <div className="vote-intro"><h3>{mode.title}</h3><p>{mode.intro}</p><p>تدخل اللعبة بمجرد إجابتك على السؤال الأول.</p>{d.note && <p className="vote-note" role="alert">{d.note}</p>}</div> : <>
        <div className="vote-question" key={d.round}><small>السؤال {d.round}</small><h3 dir="auto">{q.q}</h3></div>
        {d.phase === 'ask' && <div className="vote-clock"><TideTimer left={d.left} total={d.seconds} /><p>أجاب <b><Odometer value={total} /></b>{d.alive ? <> من <b>{d.alive.length}</b></> : null}</p></div>}
        <div className="vote-options" dir="rtl">{labels.map((label, i) => {
          const share = shown && total ? Math.round(d.counts[i] / total * 100) : 0;
          const state = !shown || d.keep == null ? '' : d.keep === i + 1 ? 'kept' : 'lost';
          return <div key={i} className={`vote-option ${state}`} style={{ '--share': `${share}%` }}><b>{i + 1}</b><span dir="auto">{label}</span>{shown && <strong dir="ltr">{d.counts[i]} · {share}%</strong>}</div>;
        })}</div>
        {shown && d.voided && <p className="vote-note">{mode.voided}</p>}
      </>}
      {d.phase === 'reveal' && <><Wall key={`a${d.round}`} names={d.alive} title="باقون في اللعبة" tone="safe" rows={4} />{d.out.length > 0 && <Wall key={`o${d.round}`} names={d.out} title="خرجوا من الجولة" tone="out" rows={3} />}</>}
      {d.phase === 'end' && <div className="spotlight champion"><Avatar name={d.winner || '—'} className="huge" /><Winner>🏆 الفائز: <T>{d.winner || 'لا أحد'}</T></Winner></div>}
    </div>
    <div className="gm-row center actions">
      {d.phase === 'idle' && <button className="primary-btn big" onClick={ask}><Play size={16} /> ابدأ السؤال الأول</button>}
      {d.phase === 'ask' && <button className="outline-btn" onClick={reveal}><Eye size={15} /> اكشف الآن</button>}
      {d.phase === 'reveal' && <button className="primary-btn big" onClick={ask}><SkipForward size={16} /> السؤال التالي</button>}
      {d.phase !== 'idle' && <button className={d.phase === 'end' ? 'primary-btn big' : 'outline-btn'} onClick={restart}><RotateCcw size={14} /> لعبة جديدة</button>}
    </div>
  </Shell>;
}

export const TrueFalseGame = props => <VoteGame id="truefalse" {...props} />;
export const MinorityGame = props => <VoteGame id="minority" {...props} />;

/* ================= سباق الأفاتار ================= */
const LANES = 8, PACK = 150, MAX_RUNNERS = 5000;

export function RaceGame({ reg, report }) {
  const force = useForce(), clock = useClock(), later = useThrottle(force);
  const goalNow = () => Number(options('race').length) || 30;
  const d = useGame(() => ({ goal: goalNow(), runners: new Map(), phase: 'lobby', count: 0, winner: '', seq: 0 }), {
    id: 'race', active: d => d.phase !== 'end' && d.runners.size > 0,
    fix: d => { d.runners.forEach(r => { r.last = -Infinity; }); if (d.phase === 'lobby') d.goal = goalNow(); },
    resume: d => { if (d.phase === 'count') countdown(); }
  });
  const runner = name => {
    let r = d.runners.get(name);
    if (!r && d.runners.size < MAX_RUNNERS) { r = { name, steps: 0, at: ++d.seq, last: -Infinity, turbo: false }; d.runners.set(name, r); }
    return r;
  };
  const finish = winner => {
    if (d.phase !== 'run') return;
    d.phase = 'end'; d.winner = winner || ''; sound('thump');
    if (winner) report(winner, 'خط النهاية', createWin(`🏁 ${winner} فاز في سباق الأفاتار`, winner));
    force();
  };
  const push = user => {
    if (user === HOST_NAME || d.phase === 'end' || d.phase === 'count') return null;
    const joined = d.runners.has(user), r = runner(user);
    if (!r) return 'اكتمل عدد المتسابقين';
    if (d.phase === 'lobby') { later(); return joined ? null : `انضممت إلى السباق يا ${user} 🏃`; }
    const now = performance.now(); if (now - r.last < PUSH_COOLDOWN) return null;
    r.last = now; r.turbo = rnd(10) === 0; r.steps = Math.min(d.goal, r.steps + (r.turbo ? 2 : 1)); r.at = ++d.seq;
    if (r.steps >= d.goal) finish(user); else later();
    return null;
  };
  const start = () => {
    if (d.phase !== 'lobby') return 'السباق جارٍ';
    if (d.runners.size < 2) return 'نحتاج متسابقَين على الأقل';
    d.phase = 'count'; d.count = 3; force(); countdown(); return 'استعدوا… 🏁';
  };
  const countdown = () => {
    const tick = () => { d.count -= 1; if (d.count > 0) { sound('countdown'); clock.later(1000, tick); } else d.phase = 'run'; force(); };
    clock.later(1000, tick);
  };
  const restart = () => { clock.stop(); d.runners = new Map(); d.phase = 'lobby'; d.winner = ''; d.seq = 0; d.goal = goalNow(); force(); };
  reg.current = {
    handle: (user, message, sender) => {
      const c = parseCommand(message);
      if (c?.cmd === 'start') return hostOnly(sender, () => { if (d.phase === 'end') restart(); return start(); });
      if (c?.cmd === 'join') return d.phase === 'lobby' || d.phase === 'run' ? (runner(user), later(), `انضممت إلى السباق يا ${user} 🏃`) : null;
      return isPush(message) ? push(user) : null;
    }
  };
  const order = standings(d.runners), leaders = order.slice(0, LANES), pack = order.slice(LANES, LANES + PACK);
  const at = r => `${r.steps / d.goal * 100}%`;
  const side = <><Row k="المتسابقون" v={<Odometer value={d.runners.size} />} /><Row k="طول المضمار" v={`${d.goal} خطوة`} /><div className="side-divider" /><p className="gm-hint">اكتب 1 للانضمام، وبعد البدء اكتب 1 لتتقدم خطوة. تُحسب لك خطوة كل {PUSH_COOLDOWN / 1000} ثانية، وقد تحصل على خطوة مضاعفة.</p></>;
  return <Shell title="سباق الأفاتار" side={side}>
    <div className={`race-stage phase-${d.phase}`}>
      <header className="stage-bar"><div><h3>{{ lobby: 'خط البداية', count: 'استعدوا', run: 'اركضوا!', end: 'النهاية' }[d.phase]}</h3><p>{d.phase === 'run' ? 'اكتب 1 لتتقدم' : d.phase === 'lobby' ? 'اكتب 1 وستظهر صورتك على المضمار' : d.phase === 'count' ? 'يبدأ السباق حالًا' : 'وصل أول متسابق'}</p></div>{d.phase === 'count' && <b className="race-count" key={d.count}>{d.count}</b>}</header>
      {d.phase === 'end' && <div className="spotlight champion"><Avatar name={d.winner || '—'} className="huge" /><Winner>🏆 الفائز: <T>{d.winner || 'لا أحد'}</T></Winner>
        <ol className="podium">{order.slice(0, 3).map((r, i) => <li key={r.name}><span>{i + 1}</span><U>{r.name}</U><strong dir="ltr">{r.steps}/{d.goal}</strong></li>)}</ol></div>}
      {d.runners.size === 0 ? <p className="gm-hint center">لا يوجد متسابقون بعد.</p> : <>
        <ol className="race-lanes" aria-label="المتصدرون">{leaders.map((r, i) => <li key={r.name}><span className="lane-rank">{i + 1}</span><div className="lane-track"><div className={`lane-runner ${r.turbo ? 'turbo' : ''}`} style={{ '--x': at(r) }}><Avatar name={r.name} /></div><bdi dir="auto">{r.name}</bdi></div><strong dir="ltr">{r.steps}</strong></li>)}</ol>
        {pack.length > 0 && <section className="race-pack" aria-label="بقية المتسابقين"><h4>بقية المتسابقين <b>{d.runners.size - leaders.length}</b></h4>
          <div className="pack-track">{pack.map(r => <div key={r.name} className="pack-runner" style={{ '--x': at(r), '--y': `${(r.name.length * 37 + [...r.name].reduce((s, c) => s + c.codePointAt(0), 0) * 13) % 100}%` }} title={r.name}><Avatar name={r.name} /></div>)}</div></section>}
      </>}
    </div>
    <div className="gm-row center actions">
      {d.phase === 'lobby' && <button className="primary-btn big" onClick={start} disabled={d.runners.size < 2}><Play size={16} /> ابدأ السباق ({d.runners.size})</button>}
      {d.phase === 'run' && <button className="outline-btn" onClick={() => finish(standings(d.runners)[0]?.steps ? standings(d.runners)[0].name : '')}><Flag size={15} /> إنهاء السباق وإعلان المتصدر</button>}
      {d.phase !== 'lobby' && <button className={d.phase === 'end' ? 'primary-btn big' : 'outline-btn'} onClick={restart}><RotateCcw size={14} /> سباق جديد</button>}
    </div>
  </Shell>;
}

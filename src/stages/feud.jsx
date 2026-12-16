import React from 'react';
import { Play, X, Check, SkipForward, RotateCcw } from 'lucide-react';
import { readValidatedStorage } from '../storage.js';
import { Shell, Row, T, HOST_NAME, useForce, sound, Winner, options, hostOnly, useGame } from '../ui.jsx';
import { parseCommand, normalize, clean, bare, splitAnswers } from '../text.js';
import { createWin } from '../leaderboard.js';
import { Odometer } from '../motion/ui.jsx';
import { FEUD_DEFAULT } from '../content.js';
import { U } from '../avatars.jsx';

/* ================= M92 فيود ================= */
function loadFeud() {
  const saved = (readValidatedStorage('m92_feud_questions', null, 'array') || []).filter(q => q?.q && Array.isArray(q.answers) && q.answers.length).map(q => ({ ...q, answers: q.answers.map(a => [String(a[0]), Number(a[1]) || 0]) }));
  return saved.length ? saved : FEUD_DEFAULT.map(x => ({ ...x, answers: x.answers.map(a => [...a]) }));
}
const feudKey = s => normalize(s).split(' ').map(w => w.replace(/^ال(?=..)/, '')).join('');
export function Feud({ reg, report }) {
  const force = useForce();
  const d = useGame(() => { const cfg = options('feud'); return { questions: loadFeud(), i: 0, revealed: [], answerers: {}, teams: [cfg.teamA || 'Majah92', cfg.teamB || 'المنافسون'], scores: [0, 0], turn: 0, wrong: 0, phase: 'idle', txt: '', msg: '', limit: Number(cfg.strikes) || 3, mult: cfg.double ? 2 : 1 }; }, {
    id: 'feud', active: d => d.phase === 'live', config: ['questions', 'teams', 'limit', 'mult', 'txt'],
    fix: d => { d.i = Math.min(d.i, d.questions.length - 1); d.revealed = d.revealed.filter(i => i < d.questions[d.i].answers.length); d.flash = null; }
  });
  const current = () => d.questions[d.i];
  const reveal = (i, user, award = true) => {
    if (d.revealed.includes(i)) return 0;
    const pts = award ? current().answers[i][1] * d.mult : 0;
    d.revealed.push(i); d.answerers[i] = award ? clean(user) : ''; d.scores[d.turn] += pts; sound(award ? 'click' : 'tick'); force(); return pts;
  };
  const check = (u, t) => {
    const parsed = parseCommand(t);
    if (parsed?.cmd && parsed.cmd !== 'answer') return null;   // !join وغيره ليس خطأً
    const text = parsed?.cmd === 'answer' ? parsed.args : bare(t);
    if (!text) return 'اكتب الإجابة بعد علامة ! مثال: !كرة القدم';
    const q = current(), key = feudKey(text);
    if (!key) return null;
    const i = q.answers.findIndex(a => splitAnswers(a[0]).some(alt => feudKey(alt) === key));
    if (i >= 0) {
      if (d.revealed.includes(i)) return `هذه الإجابة كُشفت بالفعل${d.answerers[i] ? ` بواسطة ${d.answerers[i]}` : ''}`;
      const pts = reveal(i, u);
      return createWin(`إجابة صحيحة: ${splitAnswers(q.answers[i][0])[0]} (+${pts})`, u);
    }
    if (d.revealed.length >= q.answers.length) return 'كُشفت كل الإجابات';
    d.wrong += 1; d.flash = { n: d.wrong, key: (d.flash?.key || 0) + 1 }; sound('error');
    if (d.wrong >= d.limit) { d.turn = 1 - d.turn; d.wrong = 0; force(); return `${d.limit} أخطاء — انتقل الدور إلى ${d.teams[d.turn]}`; }
    force(); return `إجابة غير موجودة (${d.wrong}/${d.limit} أخطاء)`;
  };
  const clear = () => { d.revealed = []; d.answerers = {}; d.wrong = 0; d.msg = ''; d.flash = null; };
  const next = () => {
    if (d.i >= d.questions.length - 1) { d.phase = 'done'; force(); return; }
    d.i += 1; clear(); d.turn = d.i % 2; d.phase = 'live'; force();   // يتناوب الفريقان على البداية
  };
  const reset = () => { d.i = 0; clear(); d.turn = 0; d.scores = [0, 0]; d.phase = 'idle'; force(); };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'start') return hostOnly(sender, () => { if (d.phase === 'done') reset(); d.phase = 'live'; force(); return 'بدأت فعالية M92 فيود 🔥'; });
      if (c?.cmd === 'next') return hostOnly(sender, () => (next(), 'انتقلنا للسؤال التالي'));
      if (c?.cmd === 'reset') return hostOnly(sender, () => (reset(), 'تمت إعادة ضبط الفعالية'));
      if (d.phase !== 'live') return 'لم تبدأ الجولة بعد';
      if (!/^[!！]/.test(clean(t))) return 'أرسل الإجابة مسبوقة بعلامة !';
      return check(u, t);
    }
  };
  const manual = () => {
    if (!d.txt.trim()) return;
    if (d.phase !== 'live') d.phase = 'live';
    const raw = check(HOST_NAME, d.txt.startsWith('!') ? d.txt : '!' + d.txt);
    if (raw) { report(HOST_NAME, d.txt, raw); d.msg = typeof raw === 'string' ? raw : raw.message; }
    d.txt = ''; force();
  };
  const cur = current();
  const champion = d.scores[0] === d.scores[1] ? 'تعادل!' : `🏆 فاز فريق ${d.teams[d.scores[0] > d.scores[1] ? 0 : 1]}`;
  const side = <><Row k="السؤال" v={`${d.i + 1} / ${d.questions.length}`} /><Row k="الدور" v={d.teams[d.turn]} /><Row k="المضاعف" v={`×${d.mult}`} /><div className="side-divider" /><button className="outline-btn full-btn" onClick={() => { d.turn = 1 - d.turn; d.wrong = 0; force(); }}>تبديل الدور</button></>;
  const bank = d.revealed.reduce((s, i) => s + (d.answerers[i] ? cur.answers[i][1] * d.mult : 0), 0);
  return <Shell title="M92 فيود" side={side}><div className={`feud-stage phase-${d.phase}`}>
    <div className="studio">
      <div className="marquee" aria-hidden="true" />
      <div className="feud-score">{[0, 1].map(t => <React.Fragment key={t}>
        {t === 1 && <div className="bank"><small>رصيد السؤال</small><strong><Odometer value={bank} pad={3} /></strong>{d.mult > 1 && <em dir="ltr">×{d.mult}</em>}</div>}
        <div className={`podium ${d.turn === t && d.phase === 'live' ? 'turn' : ''} ${d.phase === 'done' && d.scores[t] > d.scores[1 - t] ? 'champ' : ''}`}><small><T>{d.teams[t]}</T></small><strong><Odometer value={d.scores[t]} pad={3} /></strong><span>{d.turn === t && d.phase === 'live' ? 'دوركم' : ' '}</span></div>
      </React.Fragment>)}</div>
      {d.phase === 'done' && <Winner>{champion}</Winner>}
      <div className="feud-question" key={`${d.i}-${d.phase === 'idle'}`}><span>السؤال {d.i + 1} من {d.questions.length}</span><h3>{d.phase === 'idle' ? 'اضغط «ابدأ» لعرض السؤال' : cur.q}</h3></div>
      <div className="feud-answers">{cur.answers.map(([a, p], i) => { const shown = d.revealed.includes(i); return <button className={shown ? 'feud-answer revealed' : 'feud-answer'} key={`${d.i}-${i}`} disabled={d.phase === 'idle' || shown} onClick={() => reveal(i, '', false)} title="كشف دون نقاط" style={{ '--i': i }}>
        <span className="flipper">
          <span className="face front" aria-hidden={shown}><b>{i + 1}</b></span>
          <span className="face back" aria-hidden={!shown}>{shown && <><span>{splitAnswers(a)[0]}{d.answerers[i] && <small>أجاب: <U>{d.answerers[i]}</U></small>}</span><strong>{p * d.mult}</strong></>}</span>
        </span>
      </button>; })}</div>
      <div className="strikes" aria-label={`${d.wrong} من ${d.limit} أخطاء`}>{Array.from({ length: d.limit }, (_, i) => <i key={i} className={i < d.wrong ? 'on' : ''}><X size={20} strokeWidth={3.5} /></i>)}</div>
      {d.flash && <div className="strike-flash" key={d.flash.key} aria-hidden="true">{Array.from({ length: Math.min(d.flash.n, 5) }, (_, i) => <X key={i} strokeWidth={4} />)}</div>}
    </div>
    <p className="gm-hint center">المشاهد: <code dir="ltr">!كرة القدم</code> — والضغط على لوحة يكشفها <b>دون</b> نقاط.</p>
    <div className="gm-row"><input className="gm-input" value={d.txt} onChange={e => { d.txt = e.target.value; force(); }} onKeyDown={e => e.key === 'Enter' && manual()} placeholder="إجابة الفريق (إدخال المضيف)" /><button className="outline-btn" onClick={manual}><Check size={15} /> تحقق</button></div>
    {d.msg && <p className="gm-hint" role="status">{d.msg}</p>}
    <div className="gm-row center actions">{d.phase === 'idle' && <button className="primary-btn big" onClick={() => { d.phase = 'live'; force(); }}><Play size={15} /> ابدأ</button>}{d.phase === 'live' && <button className="primary-btn" onClick={next}><SkipForward size={15} /> {d.i >= d.questions.length - 1 ? 'إعلان الفائز' : 'السؤال التالي'}</button>}<button className="outline-btn" onClick={reset}><RotateCcw size={14} /> إعادة الفعالية</button></div>
  </div></Shell>;
}

import React from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { Shell, Row, HOST_NAME, rnd, shuffle, useForce, sound, Ranking, Winner, options, hostOnly, useGame } from '../ui.jsx';
import { parseCommand, bare } from '../text.js';
import { createWin } from '../leaderboard.js';
import { Odometer } from '../motion/ui.jsx';
import { U } from '../avatars.jsx';

/* ================= صيد السمك ================= */
const SPOTS = [[12, 30], [33, 22], [55, 34], [80, 24], [20, 66], [43, 74], [66, 62], [86, 74]];
export function FishingGame({ reg, report }) {
  const force = useForce();
  const x = useGame(() => {
    const count = Math.max(4, Math.min(8, Number(options('fishing').fish) || 6));
    const deal = () => { const spots = shuffle(SPOTS); return shuffle([...Array(count).keys()]).map((n, i) => ({ id: n + 1, left: spots[i][0], top: spots[i][1], delay: -rnd(30) / 10 })); };
    return { count, deal, cast: null, fish: deal(), target: 1 + rnd(count), round: 1, winner: '', phase: 'live', tried: new Set(), missed: new Set(), scores: {} };
  }, {
    id: 'fishing', active: x => x.round > 1 || x.tried.size > 0 || x.missed.size > 0 || x.phase === 'done', config: ['count', 'deal'],
    // إذا تغيّر عدد الأسماك من اللوحة تبدأ جولة جديدة مع بقاء النقاط
    fix: x => { x.cast = null; if (x.fish.length !== x.count) Object.assign(x, { fish: x.deal(), target: 1 + rnd(x.count), phase: 'live', winner: '', tried: new Set(), missed: new Set() }); }
  });
  const next = () => { x.fish = x.deal(); x.target = 1 + rnd(x.count); x.round += 1; x.winner = ''; x.phase = 'live'; x.tried = new Set(); x.missed = new Set(); x.cast = null; force(); };
  const cast = (u, n) => {
    if (x.phase !== 'live') return 'انتهت الجولة';
    const num = Number(n); if (num < 1 || num > x.count) return null;
    if (u !== HOST_NAME) { if (x.tried.has(u)) return `${u}: لديك محاولة واحدة في كل جولة`; x.tried.add(u); }
    x.cast = { n: num, user: u, hit: num === x.target, key: (x.cast?.key || 0) + 1 };
    if (num !== x.target) {
      x.missed.add(num); sound('drop');
      // عندما لا يبقى إلا الهدف نفتح جولة محاولات جديدة
      if (x.missed.size >= x.count - 1) x.tried = new Set();
      force(); return `${u}: السمكة ${num} ليست الهدف 💦`;
    }
    x.winner = u; x.phase = 'done'; x.scores[u] = (x.scores[u] || 0) + 1; force();
    return createWin(`🎣 ${u} اصطاد السمكة الصحيحة!`, u);
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'next' || c?.cmd === 'start') return hostOnly(sender, () => (next(), 'جولة صيد جديدة'));
      const m = bare(t).match(/^(?:(?:fish|صيد|سمكة|سمك)\s*)?([1-8])$/i);
      return m ? cast(u, m[1]) : null;
    }
  };
  const px = f => f.left * 8, py = f => 112 + f.top * 4.5;
  const aimed = x.cast && x.fish.find(f => f.id === x.cast.n);
  const revealed = x.phase === 'done';
  return <Shell title="صيد السمك" side={<><Row k="الجولة" v={x.round} /><Row k="المحاولون" v={<Odometer value={x.tried.size} />} /><Row k="سمكات باقية" v={x.count - x.missed.size} /><div className="side-divider" /><Ranking scores={x.scores} /></>}>
    <div className="newgame fishing-game">
      <div className="water-stage">
        <svg viewBox="0 0 800 520" role="img" aria-label={`بحيرة فيها ${x.count} سمكات`} direction="ltr">
          <defs><linearGradient id="m92-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="water-top" /><stop offset="1" className="water-deep" /></linearGradient></defs>
          <rect className="sky" width="800" height="520" />
          <circle className="moon" cx="690" cy="48" r="24" />
          <rect y="104" width="800" height="416" fill="url(#m92-water)" />
          <g className="rays"><path d="M170 108L90 520H190L230 108Z" /><path d="M500 108L520 520H640L560 108Z" /></g>
          <g className="weeds">{[40, 78, 250, 300, 560, 735, 765].map((wx, i) => <path key={wx} style={{ '--i': i }} d={`M${wx} 524C${wx - 22} 490 ${wx + 20} 470 ${wx - 4} ${425 + (i % 3) * 18}`} />)}</g>
          <g className="bubbles">{[90, 210, 370, 460, 610, 720].map((bx, i) => <circle key={bx} cx={bx} cy="500" r={3 + (i % 3) * 2} style={{ '--i': i }} />)}</g>
          {x.fish.map((f, i) => {
            const miss = x.missed.has(f.id), caught = revealed && f.id === x.target;
            return <g key={`${x.round}-${f.id}`} className={`fish-token ${miss ? 'missed' : ''} ${caught ? 'caught' : ''} ${x.cast?.n === f.id ? 'aimed' : ''}`} transform={`translate(${px(f)} ${py(f)})`}>
              <g className="swimmer" style={{ animationDelay: `${f.delay}s`, animationDuration: `${3 + (i % 4) * 0.5}s` }}><g transform={`scale(${i % 2 ? -1 : 1} 1)`}>
                <path className="tail" d="M34 0L62 -22Q55 0 62 22Z" /><path className="fin" d="M-8 -22Q8 -40 24 -18Z" />
                <path className="body" d="M-46 2C-30 -30 20 -30 42 0C20 28 -30 30 -46 2Z" /><circle className="eye" cx="-28" cy="-5" r="5" />
              </g><circle className="badge" cx={i % 2 ? -4 : 4} cy="1" r="16" /><text x={i % 2 ? -4 : 4} y="8">{f.id}</text></g>
            </g>;
          })}
          {aimed && <g key={x.cast.key} className={`cast ${x.cast.hit ? 'hit' : 'miss'}`}>
            <path className="line" pathLength="100" d={`M470 38Q${(470 + px(aimed)) / 2} 40 ${px(aimed)} ${py(aimed) - (x.cast.hit ? 80 : 16)}`} />
            <g transform={`translate(${px(aimed)} ${py(aimed)})`}><circle className="ripple" r="26" /><circle className="ripple late" r="26" /></g>
          </g>}
          <g className="boat"><path className="rod" d="M392 78L470 38" /><circle className="head" cx="378" cy="56" r="13" /><path className="coat" d="M362 94Q364 70 380 70T398 94Z" /><path className="hull" d="M300 90H460L434 118H328Z" /></g>
          <path className="surface" d="M-40 104Q0 94 40 104T120 104T200 104T280 104T360 104T440 104T520 104T600 104T680 104T760 104T840 104T920 104" />
        </svg>
        {x.cast && !revealed && <div className="cast-toast" key={x.cast.key}><U>{x.cast.user}</U> رمى على السمكة {x.cast.n}</div>}
      </div>
      <div className="fish-chips">{Array.from({ length: x.count }, (_, i) => i + 1).map(n => <button key={n} type="button" disabled={revealed || x.missed.has(n)} className={`pill ${revealed && n === x.target ? 'win' : ''}`} onClick={() => { const r = cast(HOST_NAME, n); if (r?.won) report(HOST_NAME, String(n), r); }} title="رمية تجريبية للمضيف">{n}</button>)}</div>
      {revealed ? (x.winner ? <Winner>🎣 اصطادها <b><U>{x.winner}</U></b> — السمكة رقم {x.target}</Winner> : <Winner tone="lose">لم يصدها أحد — كانت رقم {x.target}</Winner>)
        : <p className="gm-hint center">أرسل رقم السمكة <code dir="ltr">1–{x.count}</code> أو <code>!fish 4</code> — محاولة واحدة لكل لاعب.</p>}
      <div className="gm-row center actions">{x.phase === 'live' && <button className="outline-btn" onClick={() => { x.phase = 'done'; x.cast = null; force(); }}><Eye size={15} /> كشف السمكة</button>}<button className="primary-btn" onClick={next}><RotateCcw size={15} /> جولة صيد جديدة</button></div>
    </div>
  </Shell>;
}

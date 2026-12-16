import React from 'react';
import { Play } from 'lucide-react';
import { Shell, Row, HOST_NAME, rnd, useForce, useClock, sound, ranked, Ranking, Winner, options, hostOnly, useGame } from '../ui.jsx';
import { parseCommand, bare } from '../text.js';
import { createWin } from '../leaderboard.js';
import { Odometer } from '../motion/ui.jsx';
import { U, Avatar } from '../avatars.jsx';

const LOGO = `${import.meta.env.BASE_URL}m92-logo.webp`;
const polar = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
const angleOf = i => i * 60 - 90;
/** مسار قطاع حلقي بين نصفي قطر وزاويتين */
function wedge(r0, r1, a0, a1) {
  const [x0, y0] = polar(r1, a0), [x1, y1] = polar(r1, a1), [x2, y2] = polar(r0, a1), [x3, y3] = polar(r0, a0);
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
}
const arc = (r, a0, a1) => { const [x0, y0] = polar(r, a0), [x1, y1] = polar(r, a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
const BANDS = [[80, 108], [112, 140], [144, 172], [176, 204]];

/** القطاع: أربع طبقات، تسقط الخارجية أولًا */
function Sector({ zone, i, wave }) {
  const mid = angleOf(i), a0 = mid - 28, a1 = mid + 28, layers = Math.ceil(zone.hp / 25);
  return <g className={`sector ${zone.status} ${zone.hp <= 0 ? 'down' : ''}`}>
    {BANDS.map(([r0, r1], k) => <path key={k} className={`band ${k < layers ? '' : 'lost'}`} d={wedge(r0, r1, a0, a1)} style={{ '--k': k }} />)}
    {zone.status === 'warn' && <>
      <path className="threat" d={arc(222, a0, a1)} />
      <g transform={`rotate(${mid})`}><g className="missile" key={`m${wave}`}><path className="trail" d="M12 0H120" /><path className="warhead" d="M-18 0L2 -11L18 -6V6L2 11Z" /></g></g>
    </>}
    {zone.status === 'saved' && <g key={`s${wave}`}>
      <path className="shield" d={arc(222, a0 - 1, a1 + 1)} />
      <g transform={`rotate(${mid}) translate(232 0)`}>{[-60, -30, 0, 30, 60].map(d => <circle key={d} className="shard" r="5" style={{ '--a': `${d}deg` }} />)}</g>
    </g>}
    {zone.status === 'hit' && <g key={`h${wave}`} transform={`rotate(${mid}) translate(188 0)`}>
      <circle className="shock" r="26" />{Array.from({ length: 10 }, (_, k) => <circle key={k} className="spark" r="6" style={{ '--a': `${k * 36}deg` }} />)}
    </g>}
  </g>;
}

/* ================= حماية ================= */
const freshZones = () => Array.from({ length: 6 }, (_, i) => ({ id: i + 1, hp: 100, status: '' }));
export function ProtectionGame({ reg, report }) {
  const force = useForce(), clock = useClock();
  const x = useGame(() => ({ zones: freshZones(), scores: {}, phase: 'idle', wave: 0, log: [], logKey: 0, base: Math.max(1200, Number(options('protection').attack) * 1000 || 2400) }), {
    id: 'protection', active: x => x.phase === 'live', config: ['base'],
    // الهجمة التي قُطعت تُلغى، ويستأنف الهجوم بعد لحظة
    fix: x => { x.zones.forEach(z => { z.status = ''; }); }, resume: () => clock.later(1500, attack)
  });
  const log = (kind, text) => { x.logKey += 1; x.log = [{ key: x.logKey, kind, text }, ...x.log].slice(0, 3); };
  const end = () => { clock.stop(); x.phase = 'ended'; force(); const top = ranked(x.scores)[0]; if (top) report(top[0], 'انتهت الجولة', createWin(`🏆 ${top[0]} أفضل مدافع (${top[1]} صدّ)`, top[0])); };
  // الهجوم: تحذير ← ضربة. يمكن الصدّ فقط أثناء التحذير. والفاصل يتسارع.
  const attack = () => {
    const standing = x.zones.filter(z => z.hp > 0); if (!standing.length) { end(); return; }
    const z = standing[rnd(standing.length)]; x.wave += 1;
    const pace = Math.max(900, x.base * Math.max(0.55, 1 - x.wave * 0.015));
    z.status = 'warn'; z.warnMs = Math.round(pace * 0.75); sound('tick');
    clock.later(z.warnMs, () => {
      if (z.status === 'warn') { z.status = 'hit'; z.hp = Math.max(0, z.hp - 25); sound('thump'); log('hit', z.hp ? `أُصيبت المنطقة ${z.id}` : `سقطت المنطقة ${z.id}`); }
      force();
      clock.later(pace * 0.25, () => { z.status = ''; if (x.zones.every(v => v.hp <= 0)) end(); else attack(); });
    });
    force();
  };
  const start = () => { clock.stop(); x.zones = freshZones(); x.scores = {}; x.wave = 0; x.log = []; x.phase = 'live'; clock.later(500, attack); force(); };
  const protect = (u, n) => {
    if (x.phase !== 'live') return x.phase === 'ended' ? 'انتهت الجولة' : 'لم تبدأ الجولة بعد';
    const z = x.zones.find(v => v.id === Number(n)); if (!z) return 'اختر منطقة من 1 إلى 6';
    if (z.hp <= 0) return 'هذه المنطقة سقطت';
    if (z.status !== 'warn') return 'لا يوجد هجوم على هذه المنطقة الآن';
    z.status = 'saved'; z.by = u; x.scores[u] = (x.scores[u] || 0) + 1; sound('click'); log('save', `${u} صدّ الهجوم عن المنطقة ${z.id}`); force();
    return `🛡️ ${u} حمى المنطقة ${z.id} +1`;
  };
  reg.current = {
    handle: (u, t, sender) => {
      const c = parseCommand(t);
      if (c?.cmd === 'start') return hostOnly(sender, () => (start(), 'بدأ الدفاع 🛡️'));
      const m = bare(t).match(/^(?:(?:protect|حماية|احمي|احم)\s*)?([1-6])$/i);
      return m ? protect(u, m[1]) : null;
    }
  };
  const health = Math.round(x.zones.reduce((s, z) => s + z.hp, 0) / x.zones.length);
  const top = ranked(x.scores).slice(0, 3);
  const RING = 2 * Math.PI * 70;
  const title = { idle: 'القاعدة في وضع الاستعداد', live: 'صواريخ قادمة… ارفعوا الدروع!', ended: 'سقطت القاعدة' }[x.phase];
  return <Shell title="حماية" side={<><Row k="الهجمة" v={<Odometer value={x.wave} />} /><Row k="الحالة" v={{ idle: 'جاهزة', live: 'الهجوم مستمر', ended: 'انتهت' }[x.phase]} /><div className="side-divider" /><Ranking scores={x.scores} /></>}>
    <div className={`newgame protection-game phase-${x.phase} ${x.zones.some(z => z.status === 'hit') ? 'quake' : ''}`}>
      <div className="radar-head"><h3>{title}</h3><span>الموجة <b dir="ltr">{String(x.wave).padStart(2, '0')}</b></span></div>
      <div className="radar">
        <div className="radar-field" style={{ '--warn': `${x.zones.find(z => z.status === 'warn')?.warnMs || 1000}ms` }}>
          <svg viewBox="-270 -270 540 540" aria-hidden="true" direction="ltr">
            {[80, 142, 204, 248].map(r => <circle key={r} className="ring" r={r} />)}
            {[0, 1, 2, 3, 4, 5].map(i => { const [px, py] = polar(262, angleOf(i) + 30); return <line key={i} className="spoke" x1="0" y1="0" x2={px} y2={py} />; })}
            {x.phase === 'live' && <path className="sweep" d={wedge(0, 248, -40, 0)} />}
            {x.zones.map((z, i) => <Sector key={z.id} zone={z} i={i} wave={x.wave} />)}
            <circle className="core" r="76" /><circle className="core-track" r="70" />
            <circle className={`core-health ${health <= 35 ? 'low' : ''}`} r="70" transform="rotate(-90)" strokeDasharray={RING} strokeDashoffset={RING * (1 - health / 100)} />
          </svg>
          <div className="core-face"><img src={LOGO} alt="" /><strong dir="ltr">{health}%</strong></div>
          {x.zones.map((z, i) => { const [px, py] = polar(142, angleOf(i)); return <button key={z.id} type="button" disabled={x.phase !== 'live' || z.hp <= 0} className={`zone-card ${z.status} ${z.hp <= 0 ? 'fallen' : ''}`} style={{ left: `${50 + px / 5.4}%`, top: `${50 + py / 5.4}%` }} onClick={() => protect(HOST_NAME, z.id)} aria-label={`منطقة ${z.id}، ${z.hp}%`}>
            {z.status === 'saved' && z.by && <Avatar name={z.by} className="zone-by" />}<b>{z.id}</b><strong dir="ltr">{z.hp}%</strong><small>{z.hp <= 0 ? 'سقطت' : z.status === 'warn' ? 'خطر!' : z.status === 'hit' ? 'أُصيبت' : z.status === 'saved' ? 'صُدّت' : 'آمنة'}</small>
            {z.status === 'warn' && <em className="zone-fuse" key={`f${x.wave}`} />}
          </button>; })}
        </div>
        <ol className="radar-log" aria-live="polite">{x.log.length ? x.log.map(l => <li key={l.key} className={l.kind}><bdi>{l.text}</bdi></li>) : <li>أول من يكتب رقم المنطقة المهددة يصدّ الصاروخ.</li>}</ol>
        <div className="defenders">{[0, 1, 2].map(i => <div key={i} className={top[i] ? 'filled' : ''}><span>{i + 1}</span><b><U>{top[i]?.[0] || '—'}</U></b><strong>{top[i]?.[1] ?? 0}</strong></div>)}</div>
      </div>
      {x.phase === 'ended' && <><Winner>انتهت الجولة! الترتيب النهائي</Winner>{ranked(x.scores).length ? ranked(x.scores).slice(0, 8).map(([name, score], i) => <div className="leader-row" key={name}><span>{i + 1}</span><b><U>{name}</U></b><strong>{score} نقطة</strong></div>) : <p className="gm-hint center">لم يصدّ أحد أي صاروخ في هذه الجولة.</p>}</>}
      {x.phase !== 'live' ? <div className="gm-row center actions"><button className="primary-btn big" onClick={start}><Play size={15} /> {x.phase === 'ended' ? 'ابدأ جولة جديدة' : 'ابدأ الدفاع'}</button></div>
        : <div className="gm-row between actions"><p className="gm-hint">في الشات: <code>!protect 3</code> أو رقم المنطقة وحده.</p><button className="outline-btn" onClick={end}>إنهاء الجولة</button></div>}
    </div>
  </Shell>;
}

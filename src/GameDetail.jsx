import React, { useCallback, useEffect, useRef, useState, Suspense } from 'react';
import { ArrowRight, Check, Clock3, CircleHelp, X, Maximize, Radio, Settings2, Share2, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { Num } from './Num.jsx';
import { GooTabs } from './motion/ui.jsx';
import { DEFAULT_RULES, getSavedContent } from './catalog.jsx';
import { isWinningResult } from './leaderboard.js';
import { readValidatedStorage } from './storage.js';
import { play, soundOn } from './motion/sound.js';
import { U, rememberAvatar } from './avatars.jsx';
import { rankBoard, readBanned, isBanned } from './board.js';
import { Celebration, celebrate } from './Celebrate.jsx';
import { autoLive, recordGame, recordWin, countsPoints } from './autoplay-state.js';

const HOST_NAME = 'المضيف';

function GameDetail({ game, onBack, onSettings, Real }) {
  const Icon = game.icon;
  const saved = getSavedContent()[game.id] || {};
  const gameDescription = saved.description || game.description;
  const gameRules = saved.rules || DEFAULT_RULES[game.id] || 'لم يضف المشرفون قوانين لهذه اللعبة بعد.';
  const reg = useRef(null);
  const theme = readValidatedStorage('m92_game_themes', {}, 'theme-map')[game.id];
  const design = readValidatedStorage('m92_game_designs', {}, 'design-map')[game.id] || 'signature';
  const cover = readValidatedStorage('m92_game_covers', {}, 'cover-map')[game.id] || '';
  const [broadcast, setBroadcast] = useState(design === 'broadcast');
  const [soundEnabled, setSoundEnabled] = useState(soundOn);
  const [historyItems, setHistoryItems] = useState(() => readValidatedStorage(`m92_game_history_${game.id}`, [], 'array'));
  const [leaders, setLeaders] = useState(() => readValidatedStorage(`m92_game_leaders_${game.id}`, {}, 'leaderboard'));
  const [feed, setFeed] = useState([]);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState('chat');
  const [rulesOpen, setRulesOpen] = useState(() => {
    if (autoLive() || design === 'broadcast') return false;
    try { { const seen = JSON.parse(localStorage.getItem('m92_rules_seen') || '[]'); return !seen.includes('*') && !seen.includes(game.id); } } catch { return true; }
  });
  useEffect(() => { recordGame(game.id); }, [game.id]);
  const [hideAgain, setHideAgain] = useState(false);
  const closeRules = () => { setRulesOpen(false); if (!hideAgain) return; try { const seen = JSON.parse(localStorage.getItem('m92_rules_seen') || '[]'); if (!seen.includes(game.id)) localStorage.setItem('m92_rules_seen', JSON.stringify([...seen, game.id])); } catch { /* لا شيء */ } };
  useEffect(() => { if (!rulesOpen) return undefined; const k = e => { if (e.key === 'Escape') closeRules(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [rulesOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.classList.toggle('m92-broadcast', broadcast);
    return () => document.documentElement.classList.remove('m92-broadcast');
  }, [broadcast]);

  /** المسار الوحيد لتسجيل النتائج: من الشات أو من اللعبة نفسها */
  const report = useCallback((user, text, raw) => {
    const structured = raw && typeof raw === 'object' ? raw : { message: raw ?? null, won: false, winner: null };
    const message = structured.message == null ? null : String(structured.message).slice(0, 1000);
    if (!message) return { message, structured };
    const item = { user, text: String(text).slice(0, 500), result: message, at: Date.now() };
    setHistoryItems(old => { const next = [item, ...old].slice(0, 30); try { localStorage.setItem(`m92_game_history_${game.id}`, JSON.stringify(next)); } catch {} return next; });
    if (isWinningResult(structured)) {
      const winner = String(structured.winner || user).slice(0, 80);
      if (winner !== HOST_NAME) recordWin(winner);
      celebrate({ name: winner === HOST_NAME ? '' : winner, label: 'الفائز', text: message });
      if (winner !== HOST_NAME && countsPoints()) setLeaders(old => { const next = { ...old, [winner]: (Number(old[winner]) || 0) + 1 }; try { localStorage.setItem(`m92_game_leaders_${game.id}`, JSON.stringify(next)); } catch {} return next; });
      play('win');
    } else if (/خطأ|غير صحيحة|غير موجودة|لم يتم/i.test(message)) play('error');
    return { message, structured };
  }, [game.id]);

  useEffect(() => {
    const previous = window.M92Play;
    // Public integration point for the future bot adapter. The adapter must
    // pass a trusted sender object; never infer moderator rights from a name.
    window.M92Play = {
      dispatch: (sender, text) => {
        if (!sender || typeof sender !== 'object' || Array.isArray(sender) ||
            typeof sender.name !== 'string' || sender.name.length < 1 || sender.name.length > 80 ||
            (sender.id != null && (typeof sender.id !== 'string' || sender.id.length > 128)) ||
            typeof text !== 'string' || text.length > 500 ||
            (sender.isOwner != null && typeof sender.isOwner !== 'boolean') ||
            (sender.isMod != null && typeof sender.isMod !== 'boolean')) {
          return { ok: false, reason: 'invalid-input', message: 'بيانات المرسل أو الرسالة غير صالحة.' };
        }
        // المحظور لا تصل رسائله إلى اللعبة
        if (!sender.isOwner && !sender.isMod && isBanned(sender.name)) return { ok: false, reason: 'blocked-sender' };
        rememberAvatar(sender.name.trim(), sender.avatar || sender.profile_picture);
        const safeSender = { name: sender.name.trim(), id: sender.id || null, isOwner: sender.isOwner === true, isMod: sender.isMod === true };
        if (!safeSender.name) return { ok: false, reason: 'invalid-sender' };
        // اسم «المضيف» محجوز لأزرار اللوحة
        if (safeSender.name === HOST_NAME && !safeSender.isOwner) return { ok: false, reason: 'invalid-sender' };
        const raw = reg.current?.handle?.(safeSender.name, text, safeSender);
        const { message, structured } = report(safeSender.name, text, raw);
        setFeed(old => [{ key: `${Date.now()}-${Math.random()}`, user: safeSender.name, message, won: isWinningResult(structured) }, ...old].slice(0, 6));
        window.dispatchEvent(new CustomEvent('m92:chat-result', { detail: { user: safeSender.name, text, result: structured, message, won: isWinningResult(structured), winner: structured.winner ?? null } }));
        return message;
      },
      sound: type => play(['win', 'error', 'countdown'].includes(type) ? type : 'win')
    };
    return () => { window.M92Play = previous || { dispatch: () => ({ ok: false, reason: 'no-active-game' }) }; };
  }, [report]);

  const toggleSound = () => { const next = !soundEnabled; setSoundEnabled(next); try { localStorage.setItem('m92_sound_enabled', String(next)); } catch {} if (next) play('click'); };
  const toggleFullscreen = async () => {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); else await document.exitFullscreen?.(); }
    catch (error) { console.warn('Fullscreen is unavailable in this browser/context.', error); }
  };
  const shareGame = async () => { const url = `${location.origin}${location.pathname}${location.search}#game=${encodeURIComponent(game.id)}`; try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt('انسخ رابط اللعبة', url); } };
  // يضبط حجم منطقة اللعب لتتسع في الشاشة بدون نزول (أو تتكبر حتى الحد المسموح)
  useEffect(() => {
    let panel = null, ro = null, raf = 0, tries = 0;
    const apply = () => {
      if (!panel || !panel.isConnected) return;
      if (window.innerWidth <= 900) { panel.style.zoom = ''; return; }
      panel.style.zoom = ''; const cap = Number(getComputedStyle(panel).zoom) || 1;
      const stages = [...panel.querySelectorAll('.water-stage, .dg-board')];
      stages.forEach(n => { n.style.width = ''; n.style.alignSelf = ''; });
      if (stages.length) panel.style.minHeight = '0';
      const top = panel.getBoundingClientRect().top + window.scrollY;
      const avail = window.innerHeight - top - 14;
      let z = cap;
      if (stages.length) {
        // مراحل ارتفاعها تابع لعرضها (السمك والرسم): نجرّب أكبر تكبير يتسع بعد تضييق عرض المرحلة (بحد أدنى 82% من عرضها)
        const st = stages[0];
        for (z = cap; z >= 0.5; z -= 0.05) {
          panel.style.zoom = String(z); st.style.width = ''; st.style.alignSelf = '';
          const over = panel.getBoundingClientRect().height - avail;
          if (over <= 2) break;
          const w = st.offsetWidth, hh = st.offsetHeight;
          if (hh > 80 && over / z < hh * 0.18) { st.style.width = Math.max(160, w * (1 - (over / z) / hh)) + 'px'; st.style.alignSelf = 'center'; if (panel.getBoundingClientRect().height - avail <= 3) break; }
        }
        z = Math.max(0.5, z);
        panel.style.zoom = String(z);
        const left = panel.getBoundingClientRect().height - avail;
        if (left > 3 && st.offsetHeight > 80) { st.style.width = Math.max(140, st.offsetWidth * (1 - (left / z) / st.offsetHeight)) + 'px'; st.style.alignSelf = 'center'; }
      } else {
        // نقيس الارتفاع الفعلي ونعدّل حتى يتسع
        for (let i = 0; i < 8; i++) {
          panel.style.zoom = String(z);
          const h = panel.getBoundingClientRect().height || 1;
          if (Math.abs(h - avail) < 3 || (h < avail && z >= cap)) break;
          z = Math.max(0.5, Math.min(cap, z * (avail / h)));
        }
      }
      panel.style.zoom = String(Math.round(z * 100) / 100);
      panel.style.minHeight = stages.length ? Math.max(0, (avail - 2) / z) + 'px' : '';
    };
    const find = () => {
      panel = document.querySelector('.game-detail .play-panel');
      if (!panel) { if (tries++ < 120) raf = requestAnimationFrame(find); return; }
      apply(); ro = new ResizeObserver(() => apply()); ro.observe(panel);
    };
    find(); window.addEventListener('resize', apply);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener('resize', apply); if (panel) { panel.style.zoom = ''; panel.style.minHeight = ''; } };
  }, [game.id, broadcast]);
  const top = rankBoard(leaders, readBanned()).slice(0, 10);

  const insights = <section className="insights" aria-label="نتائج اللعبة">
    <GooTabs label="أقسام النتائج" items={['chat', 'leaders', 'history', 'rules']} value={tab} onChange={setTab} render={id => ({ chat: 'نشاط الشات', leaders: 'المتصدرون', history: 'سجل الجولات', rules: 'القوانين' })[id]} />
    <div className="insight-panel card">
      {tab === 'chat' && <>
        <p className={feed.length ? 'status on' : 'status'}>{feed.length ? 'يستقبل رسائل الشات' : 'بانتظار البوت'}</p>
        {feed.map(f => <div className={`chat-row ${f.won ? 'won' : ''}`} key={f.key}><b><U>{f.user}</U></b><span>{f.message || 'رسالة'}</span></div>)}
        {!feed.length && <p>ربط البوت يتم من خارج الموقع، وستظهر هنا رسائل اللاعبين ونتائجها.</p>}
      </>}
      {tab === 'leaders' && <>
        {top.map(([name, score], index) => <div className={`leader-row place-${index + 1}`} key={name}><span>{index + 1}</span><b><U>{name}</U></b><strong>{score} فوز</strong></div>)}
        {!top.length && <p>ستظهر أسماء الفائزين هنا بعد أول نتيجة.</p>}
      </>}
      {tab === 'history' && <>
        {historyItems.slice(0, 8).map((item, index) => <div className="history-row" key={`${item.at}-${index}`}><span>{item.result}</span><time>{new Date(item.at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</time></div>)}
        {!historyItems.length && <p>لا توجد نتائج محفوظة بعد.</p>}
      </>}
      {tab === 'rules' && <div className="rules-copy"><p>{gameDescription}</p><p>{gameRules}</p></div>}
    </div>
  </section>;

  return <main className={`game-detail game-${game.id} design-${design} ${broadcast ? 'broadcast-mode' : ''}`} style={theme ? { '--accent': theme } : undefined}>
    <Celebration />
    {rulesOpen && <div className="rules-backdrop" onClick={closeRules}><section className="rules-modal" role="dialog" aria-modal="true" aria-label={`شرح ${game.title}`} onClick={e => e.stopPropagation()}>
      <button type="button" className="icon-btn rules-x" aria-label="إغلاق" onClick={closeRules}><X size={18} /></button>
      <Icon className="rules-icon" size={34} strokeWidth={1.6} aria-hidden="true" />
      <h2>{game.title}</h2>
      <p className="rules-desc">{gameDescription}</p>
      <h3>كيف تلعب؟</h3>
      <ol className="rules-steps">{String(gameRules).split(/(?<=[.!؟])\s+/).filter(Boolean).map((s, i) => <li key={i}>{s}</li>)}</ol>
      <label className="rules-skip"><input type="checkbox" checked={hideAgain} onChange={e => setHideAgain(e.target.checked)} /> لا تعرض الشرح مرة أخرى لهذه اللعبة</label>
      <button type="button" className="primary-btn big" onClick={closeRules}>فهمت، لنبدأ</button>
    </section></div>}
    <header className="stage-header">
      <button type="button" className="icon-btn" onClick={onBack} aria-label="كل الألعاب" title="كل الألعاب"><ArrowRight size={17} /></button>
      <div className="detail-icon">{cover ? <img src={cover} alt="" /> : <Icon size={24} strokeWidth={1.7} />}</div>
      <div className="detail-copy"><h1>{game.title}</h1><p>{game.subtitle}</p></div>
      <div className="detail-pills"><span><Users size={14} /><Num>{game.players}</Num> لاعب</span><span><Clock3 size={14} /><Num>{game.time}</Num></span></div>
      <div className="detail-toolbar-actions">
        <button type="button" className="outline-btn broadcast-toggle" onClick={() => setBroadcast(v => !v)} aria-pressed={broadcast}><Radio size={15} /> {broadcast ? 'إنهاء وضع البث' : 'وضع البث'}</button>
        <button type="button" className="icon-btn" aria-label="شاشة كاملة" title="شاشة كاملة" onClick={toggleFullscreen}><Maximize size={16} /></button>
        <button type="button" className="icon-btn" aria-label={soundEnabled ? 'إيقاف الصوت' : 'تشغيل الصوت'} title={soundEnabled ? 'الصوت يعمل' : 'الصوت متوقف'} onClick={toggleSound} aria-pressed={soundEnabled}>{soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
        <button type="button" className="icon-btn" aria-label="شرح اللعبة وقوانينها" title="شرح اللعبة وقوانينها" onClick={() => setRulesOpen(true)}><CircleHelp size={18} /></button>
        <button type="button" className="icon-btn" aria-label={copied ? 'تم النسخ' : 'مشاركة'} title={copied ? 'تم النسخ' : 'مشاركة'} onClick={shareGame}>{copied ? <Check size={16} /> : <Share2 size={16} />}</button>
        {!broadcast && onSettings && <button type="button" className="icon-btn" aria-label="إعدادات هذه اللعبة" title="إعدادات هذه اللعبة" onClick={onSettings}><Settings2 size={16} /></button>}
      </div>
    </header>
    <div className="play-layout">{Real ? <Suspense fallback={<div className="game-loading" role="status">جارٍ تحميل اللعبة…</div>}><Real reg={reg} report={report} /></Suspense> : <div className="game-loading">لا توجد وحدة تشغيل لهذه اللعبة.</div>}<aside className="top-card" aria-label="متصدرو هذه اللعبة"><div className="top-head"><Trophy size={17} aria-hidden="true" /><h3>التوب</h3><span>{game.title}</span></div>{top.slice(0, 5).map(([name, score], index) => <div className={`leader-row place-${index + 1}`} key={name}><span>{index + 1}</span><b><U>{name}</U></b><strong><Num>{score}</Num></strong></div>)}{!top.length && <p>يظهر هنا أبطال اللعبة بعد أول فوز.</p>}</aside></div>
    {!broadcast && (design === 'minimal' ? <details className="insights-fold"><summary>النتائج والقوانين</summary>{insights}</details> : insights)}
  </main>;
}
export { GameDetail };

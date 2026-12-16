import React, { useEffect, useRef, useState, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { House, SlidersHorizontal, LogOut, Palette, Shuffle, Square, Check } from 'lucide-react';
import { ControlPanel } from './ControlPanel.jsx';
import { Home } from './Home.jsx';
import { GameDetail } from './GameDetail.jsx';
import { games } from './catalog.jsx';
import { SecretWindow } from './drawguess.jsx';
import { installPressPhysics } from './motion/spring.js';
import { play } from './motion/sound.js';
import { Lock, Welcome } from './Lock.jsx';
import { isUnlocked, lock } from './auth.js';
import { passkeySupported, registerPasskey } from './passkey.js';
import { THEMES, normalizeTheme, themeBar } from './themes.js';
import { useAutopilot, AutopilotPill, AutoSetup, AutoSummary, pickRandomGame } from './autopilot.jsx';
import { startSession, endSession } from './autoplay-state.js';
import { Brand, SiteFooter } from './Brand.jsx';
import { clearRounds } from './round-store.js';
import { isRoundActive, endRound } from './ui.jsx';
import './styles.css';
import './stages/stages.css';
import './layout.css';
import './design.css';
import './welcome.css';

const LazyGameComponents = Object.fromEntries(games.map(game => [game.id, lazy(() => import('./games.jsx').then(module => ({ default: module.RealGames[game.id] })))]));

if (typeof window !== 'undefined' && !window.M92Play) {
  window.M92Play = { dispatch: () => ({ ok: false, reason: 'no-active-game', message: 'لا توجد لعبة مفتوحة حاليًا.' }) };
}

const readPaper = () => { try { return normalizeTheme(localStorage.getItem('m92_paper')); } catch { return 'night'; } };

const Logo = () => <Brand />;

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('M92 Player render error', error, info); clearRounds(); }
  render() {
    if (this.state.error) return <main className="error-screen" dir="rtl"><div className="card">
      <h1>حدث خطأ في هذه الصفحة</h1><p>تعذر عرض هذه الشاشة. يمكنك إعادة المحاولة أو إعادة التحميل.</p>
      <p className="error-detail" dir="ltr">{String(this.state.error?.message || this.state.error)}</p>
      <div className="gm-row"><button className="primary-btn" onClick={() => this.setState({ error: null })}>إعادة المحاولة</button><button className="outline-btn" onClick={() => location.reload()}>إعادة تحميل الصفحة</button></div>
    </div></main>;
    return this.props.children;
  }
}

const gameFromHash = () => { const id = new URLSearchParams(location.hash.replace(/^#/, '')).get('game'); return games.find(game => game.id === id) || null; };
const clearHash = () => { if (location.hash.startsWith('#game=')) history.replaceState(null, '', location.pathname + location.search); };

/** سكة التنقّل: جانبية على الشاشات العريضة، وشريط سفلي على الهاتف */
function Rail({ view, current, paper, onHome, onGame, onControl, onPaper, onLogout, auto, onAuto }) {
  const list = useRef(null);
  const [pick, setPick] = useState(false);
  const themeBox = useRef(null), leaveTimer = useRef(0);
  useEffect(() => {
    if (!pick) return undefined;
    const away = e => { if (!themeBox.current?.contains(e.target)) setPick(false); };
    const esc = e => { if (e.key === 'Escape') setPick(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc); window.addEventListener('blur', () => setPick(false), { once: true });
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [pick]);
  useEffect(() => { list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [current]);
  return <nav className="rail" aria-label="التنقل">
    <button type="button" className="rail-btn" aria-current={view === 'home' ? 'page' : undefined} onClick={onHome}><House size={20} /><span>الرئيسية</span></button>
    <div className="rail-games" ref={list}>{games.map(g => { const Icon = g.icon; return <button type="button" key={g.id} className="rail-game" aria-label={`انتقال سريع: ${g.title}`} aria-current={current === g.id ? 'page' : undefined} onClick={() => onGame(g)}><Icon size={19} aria-hidden="true" /><span>{g.title}</span></button>; })}</div>
    <i className="rail-sep" aria-hidden="true" />
    {onAuto && <button type="button" className={`rail-btn${auto ? ' is-live' : ''}`} aria-label="التشغيل التلقائي" aria-pressed={auto} onClick={onAuto}>{auto ? <Square size={20} /> : <Shuffle size={20} />}<span>{auto ? 'إيقاف' : 'تلقائي'}</span></button>}
    {onAuto && onControl && <i className="rail-sep" aria-hidden="true" />}
    {onControl && <button type="button" className="rail-btn" aria-label="لوحة التحكم" aria-current={view === 'control' ? 'page' : undefined} onClick={() => onControl()}><SlidersHorizontal size={20} /><span>التحكم</span></button>}
    <i className="rail-sep" aria-hidden="true" />
    <div className="rail-theme" ref={themeBox} onPointerLeave={e => { if (e.pointerType === 'mouse' && pick) leaveTimer.current = setTimeout(() => setPick(false), 350); }} onPointerEnter={() => clearTimeout(leaveTimer.current)}>
      <button type="button" className="rail-btn" aria-label="الثيم" aria-expanded={pick} onClick={() => setPick(!pick)}><Palette size={20} /><span>الثيم</span><i className="theme-dot" style={{ background: THEMES.find(t => t.id === paper)?.swatch[1] }} aria-hidden="true" /></button>
      {pick && <div className="theme-pop" role="menu" aria-label="اختيار الثيم"><p className="theme-title">اختر لون الموقع</p>{THEMES.map(t => <button type="button" role="menuitemradio" aria-checked={paper === t.id} key={t.id} className={paper === t.id ? 'on' : ''} onClick={() => { onPaper(t.id); setPick(false); }}><i className="sw" style={{ '--sw': t.swatch[1], '--bg': t.swatch[0] }}>{paper === t.id && <Check size={14} strokeWidth={3} aria-hidden="true" />}</i><span>{t.name}</span>{paper === t.id && <em>الحالي</em>}</button>)}</div>}
    </div>
    <i className="rail-sep" aria-hidden="true" />
    <button type="button" className="rail-btn" aria-label="تسجيل خروج" onClick={onLogout}><LogOut size={20} /><span>خروج</span></button>
  </nav>;
}

function App() {
  const [selectedGame, setSelectedGame] = useState(gameFromHash);
  const [control, setControl] = useState(null);
  const [paper, setPaper] = useState(readPaper);
  const [adminOpen, setAdminOpen] = useState(() => isUnlocked('admin'));
  useEffect(() => {
    const syncHash = () => { setSelectedGame(prev => { const n = gameFromHash(); if (prev && (!n || n.id !== prev.id)) endRound(prev.id); return n; }); if (gameFromHash()) setControl(null); };
    const onPaper = e => setPaper(normalizeTheme(e.detail));
    const onSound = e => play(e.detail?.type || 'win');
    const unpress = installPressPhysics();
    window.addEventListener('hashchange', syncHash); window.addEventListener('m92:paper', onPaper); window.addEventListener('m92:game-sound', onSound);
    return () => { unpress(); window.removeEventListener('hashchange', syncHash); window.removeEventListener('m92:paper', onPaper); window.removeEventListener('m92:game-sound', onSound); };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.paper = paper;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeBar(paper));
    try { localStorage.setItem('m92_paper', paper); } catch {}
  }, [paper]);
  useEffect(() => { if (selectedGame) try { localStorage.setItem('m92_last_game', selectedGame.id); } catch {} }, [selectedGame]);
  const openGameRaw = g => { setSelectedGame(g); setControl(null); history.replaceState(null, '', `#game=${encodeURIComponent(g.id)}`); window.scrollTo({ top: 0 }); };
  const goHomeRaw = () => { setSelectedGame(null); setControl(null); clearHash(); window.scrollTo({ top: 0 }); };
  const openControlRaw = id => { if (!adminOpen) return; const target = typeof id === 'string' ? id : selectedGame?.id; setSelectedGame(null); clearHash(); setControl({ game: target || 'feud', key: Date.now() }); window.scrollTo({ top: 0 }); };
  // لعبة جارية: الخروج منها ينهيها بعد تأكيد
  const [leaving, setLeaving] = useState(null);
  const guard = fn => (...a) => {
    if (selectedGame && !auto && isRoundActive(selectedGame.id)) { setLeaving({ run: () => { endRound(selectedGame.id); fn(...a); }, title: selectedGame.title }); return; }
    fn(...a);
  };
  const openGame = guard(openGameRaw), goHome = guard(goHomeRaw), openControl = guard(openControlRaw);
  const choosePaper = id => { setPaper(normalizeTheme(id)); play('click'); };
  const logout = () => { lock('site'); lock('admin'); try { sessionStorage.clear(); } catch {} location.replace(location.pathname); };
  const [notice, setNotice] = useState('');
  const linkPasskey = async () => { const r = await registerPasskey(adminOpen ? 'admin' : 'site'); setNotice(r.ok ? 'تم ربط مفتاح المرور بهذا الجهاز' : r.reason === 'cancelled' ? 'تم إلغاء الربط' : 'تعذّر ربط مفتاح المرور هنا'); setTimeout(() => setNotice(''), 3500); };
  const [auto, setAuto] = useState(null), [setup, setSetup] = useState(false), [summary, setSummary] = useState(null);
  const beginAuto = cfg => { setSetup(false); startSession(cfg); setAuto({ ...cfg, startedAt: Date.now() }); const g = pickRandomGame(selectedGame?.id, cfg.games); if (g) openGameRaw(g); };
  const pauseAuto = () => setAuto(a => a ? (a.pausedAt ? { ...a, startedAt: a.startedAt + (Date.now() - a.pausedAt), pausedAt: 0 } : { ...a, pausedAt: Date.now() }) : a);
  const stopAuto = () => { setAuto(null); setSummary(endSession()); };
  const view = control ? 'control' : selectedGame ? 'game' : 'home';
  useAutopilot({ on: Boolean(auto) && !auto?.pausedAt, startedAt: auto?.startedAt, inGame: view === 'game', gameId: selectedGame?.id, minutes: auto?.minutes || 5, totalMin: auto?.totalMin || 0, onFinish: stopAuto, next: () => { const g = pickRandomGame(selectedGame?.id, auto?.games); if (g) openGameRaw(g); } });

  return <div className={`app-shell view-${view}`}>
    <Rail view={view} current={selectedGame?.id} paper={paper} onHome={goHome} onGame={openGame} onControl={adminOpen ? openControl : undefined} onPaper={choosePaper} onLogout={logout} auto={Boolean(auto)} onAuto={auto ? stopAuto : () => setSetup(true)} />
    <div className="app-body">
      {control && adminOpen ? <ControlPanel key={control.key} initialGame={control.game} onBack={goHome} onOpenGame={openGame} onPasskey={passkeySupported() ? linkPasskey : undefined} />
        : selectedGame ? <GameDetail key={selectedGame.id} game={selectedGame} onBack={goHome} onSettings={adminOpen ? () => openControl(selectedGame.id) : undefined} Real={LazyGameComponents[selectedGame.id]} />
          : <Home logo={<Logo />} onOpen={openGame} onControl={adminOpen ? openControl : undefined} />}
      {notice && <div className="notice-toast" role="status">{notice}</div>}
      {auto && <AutopilotPill game={selectedGame} paused={Boolean(auto.pausedAt)} pausedAt={auto.pausedAt} onPause={pauseAuto} startedAt={auto.startedAt} totalMin={auto.totalMin} onStop={stopAuto} />}
      {leaving && <div className="rules-backdrop" role="presentation" onClick={() => setLeaving(null)}><section className="rules-modal leave-modal" role="alertdialog" aria-modal="true" aria-label="الخروج من اللعبة" onClick={e => e.stopPropagation()}>
        <h2>اللعبة جارية الآن</h2><p className="rules-desc">الخروج من «{leaving.title}» أثناء الجولة ينهيها ولا يمكن استكمالها.</p>
        <div className="leave-actions"><button type="button" className="primary-btn big" autoFocus onClick={() => setLeaving(null)}>البقاء في اللعبة</button><button type="button" className="outline-btn big danger" onClick={() => { const l = leaving; setLeaving(null); l.run(); }}>خروج وإنهاء الجولة</button></div>
      </section></div>}
      {setup && <AutoSetup onStart={beginAuto} onClose={() => setSetup(false)} />}
      {summary && <AutoSummary data={summary} onClose={() => setSummary(null)} />}
      <SiteFooter />
    </div>
  </div>;
}

/** لا يظهر شيء من الموقع قبل إدخال رقم الدخول */
function Gate({ children }) {
  const [open, setOpen] = useState(() => isUnlocked('site'));
  const [welcome, setWelcome] = useState(false);
  if (!open) return <Lock onOpen={() => { setOpen(true); setWelcome(true); }} />;
  return <>{children}{welcome && <Welcome admin={isUnlocked('admin')} onDone={() => setWelcome(false)} />}</>;
}

document.documentElement.dataset.paper = readPaper();
createRoot(document.getElementById('root')).render(<ErrorBoundary><Gate>{location.hash === '#secret-word' ? <SecretWindow /> : <App />}</Gate></ErrorBoundary>);

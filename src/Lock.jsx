import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, ArrowLeft, Fingerprint, ShieldAlert } from 'lucide-react';
import { unlockSite, canVerify } from './auth.js';
import { discordConfigured, startDiscord, readDiscordReturn, loginWithDiscordReturn } from './discord.js';
import { loadLock, saveLock, recordFail, remainingMs, recordSuccess, formatWait } from './lockout.js';
import { passkeySupported, readPasskeys, loginWithPasskey } from './passkey.js';

import { LogoMark } from './LogoMark.jsx';
import { Powered } from './Brand.jsx';
const SPARKS = Array.from({ length: 14 }, (_, i) => ({ left: `${(i * 37 + 8) % 96}%`, delay: `${(i * 0.7) % 6}s`, dur: `${7 + (i % 5)}s`, size: 4 + (i % 4) * 2 }));

/** خلفية حيّة مشتركة بين شاشة الدخول وشاشة الترحيب */
export function Aurora() {
  return <div className="aurora" aria-hidden="true"><i className="orb o1" /><i className="orb o2" /><i className="orb o3" /><div className="aurora-grid" />{SPARKS.map((s, i) => <b key={i} className="spark" style={{ left: s.left, animationDelay: s.delay, animationDuration: s.dur, width: s.size, height: s.size }} />)}</div>;
}

export function Lock({ onOpen, onBack }) {
  const [value, setValue] = useState(''), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [fails, setFails] = useState(0), [lock, setLock] = useState(loadLock), [now, setNow] = useState(Date.now());
  const wait = remainingMs(lock, now), locked = wait > 0;
  React.useEffect(() => { if (!locked) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [locked]);
  const [alt, setAlt] = useState('');
  const hasKey = passkeySupported() && readPasskeys().length > 0;
  React.useEffect(() => {
    const info = readDiscordReturn(); if (!info) return;
    setBusy(true); setAlt('جارٍ التحقق من حساب ديسكورد…');
    loginWithDiscordReturn(info).then(r => {
      if (r.ok) { onOpen(); return; }
      setBusy(false); setAlt('');
      setError(r.reason === 'denied' ? `حساب ${r.name || 'ديسكورد'} غير مصرّح له بالدخول` : r.reason === 'cancelled' ? 'تم إلغاء الدخول بديسكورد' : 'تعذّر الدخول بديسكورد، حاول مرة أخرى');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const viaPasskey = async () => {
    setError(''); setBusy(true);
    const r = await loginWithPasskey();
    if (r.ok) { onOpen(); return; }
    setBusy(false);
    if (r.reason !== 'cancelled') setError('تعذّر الدخول بمفتاح المرور، استخدم الرقم السري');
  };
  const submit = async event => {
    event.preventDefault(); if (busy || locked || !value.trim()) return;
    setBusy(true); setError('');
    let ok = false;
    try { ok = await unlockSite(value); } catch { ok = false; }
    if (ok) { saveLock(recordSuccess()); onOpen(); return; }
    try { fetch('/api/fail', { method: 'POST', keepalive: true }).catch(() => {}); } catch { /* بدون خادم */ }
    const nl = recordFail(lock, Date.now()); saveLock(nl); setLock(nl); setNow(Date.now());
    // تأخير متزايد بعد المحاولات الخاطئة
    await new Promise(resolve => setTimeout(resolve, Math.min(15000, 600 * 2 ** fails)));
    setFails(fails + 1); setValue(''); setError(remainingMs(nl, Date.now()) > 0 ? '' : 'الرقم السري غير صحيح'); setBusy(false);
  };
  return <main className="lock-screen">
    <Aurora />
    <section className="lock-hero">
      <span className="lock-logo"><LogoMark /></span>
      <span className="home-kicker"><i />ألعاب الشات المباشر</span>
      <h1>أهلًا بك في عالم <em>مجه</em></h1>
      <p className="lock-lead">بوابة المتابعين واللاعبين. أدخل الرقم السري وانضم للمرح.</p>
    </section>
    <form className="lock-card" onSubmit={submit}>
      {canVerify() ? <>
        <label className="lock-label" htmlFor="m92-pass"><KeyRound size={15} aria-hidden="true" /> الرقم السري</label>
        <div className="lock-field" dir="ltr">
          <input id="m92-pass" type={show ? 'text' : 'password'} value={value} onChange={e => setValue(e.target.value)} aria-label="الرقم السري" placeholder="••••-••••-••••" disabled={locked} autoFocus autoComplete="off" spellCheck="false" disabled={busy} />
          <button type="button" aria-label={show ? 'إخفاء الرقم' : 'إظهار الرقم'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        {locked && <p className="lock-error lock-ban" role="alert"><ShieldAlert size={16} aria-hidden="true" /> تجاوزت عدد المحاولات المسموح. حاول بعد {formatWait(wait)}</p>}
        {error && !locked && <p className="lock-error" role="alert">{error}</p>}
        <button type="submit" className="primary-btn big" disabled={busy || locked || !value.trim()}>{busy ? 'جارٍ التحقق…' : <>دخول <ArrowLeft size={17} /></>}</button>
        <div className="lock-or"><span>أو</span></div>
        <div className="lock-alt">
          <button type="button" className="alt-btn discord" disabled={busy || !discordConfigured()} onClick={startDiscord} title={discordConfigured() ? '' : 'قيد الإعداد'}>
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" /></svg>
            ديسكورد{!discordConfigured() && <small>قريبًا</small>}
          </button>
          <button type="button" className="alt-btn passkey" disabled={busy || !hasKey} onClick={viaPasskey} title={hasKey ? '' : 'اربط مفتاحًا بعد الدخول مرة بالرقم السري'}>
            <Fingerprint size={19} aria-hidden="true" /> مفتاح المرور{!hasKey && <small>غير مربوط</small>}
          </button>
        </div>
        {alt && <p className="lock-note" role="status">{alt}</p>}
      </> : <p className="lock-error" role="alert">افتح الموقع عبر رابط https أو localhost حتى يمكن التحقق من الرقم السري.</p>}
      {onBack && <button type="button" className="outline-btn" onClick={onBack}>رجوع</button>}
    </form>
    <div className="lock-powered"><Powered /></div>
  </main>;
}


/** افتتاحية سينمائية بعد الدخول: خاصة بمجه إن دخل بكود المشرف، وبالمتابعين إن دخل بالكود العادي */
export function Welcome({ admin, onDone }) {
  const [out, setOut] = useState(false);
  React.useEffect(() => {
    const t1 = setTimeout(() => setOut(true), 1700), t2 = setTimeout(onDone, 2100);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);
  const skip = () => { setOut(true); setTimeout(onDone, 250); };
  return <main className={`qwelcome${out ? ' out' : ''}`} onClick={skip} role="status">
    <Aurora />
    <div className="qw-box">
      <span className="lock-logo big"><LogoMark /></span>
      <h1>{admin ? <>أهلًا بك يا <em>مجه</em></> : <>حياكم الله في عالم <em>مجه</em></>}</h1>
    </div>
  </main>;
}

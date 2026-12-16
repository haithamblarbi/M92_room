import React, { useEffect, useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import { play } from './motion/sound.js';

const CHEERS = ['كفو يا بطل!', 'الله الله على هالفوز!', 'ضربة معلم!', 'أسطورة بلا منازع!', 'ما قصّرت يا وحش!', 'مبروك يا بطل، تستاهل!', 'هذا الكلام، فوز يرفع الراس!', 'يا سلام عليك!', 'ملك الجولة!', 'عاش من لعب يا غالي!'];
const pickCheer = () => CHEERS[Math.floor(Math.random() * CHEERS.length)];
export const celebrate = detail => window.dispatchEvent(new CustomEvent('m92:celebrate', { detail }));

/** أنيميشن فوز موحّد لكل الألعاب: يظهر فوق اللعبة ويختفي وحده */
export function Celebration() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let timer = 0, lastAt = 0;
    const on = e => {
      const d = e.detail || {};
      const text = String(d.text || '').replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 90);
      if (!d.name && !text) return;
      // بانر الفوز وتقرير النتيجة يرسلان الحدث نفسه: نتجاهل المكرر خلال ثانية
      if (Date.now() - lastAt < 1000) { if (d.name) setC(prev => (prev && !prev.name ? { ...prev, name: String(d.name).slice(0, 60) } : prev)); return; }
      lastAt = Date.now();
      clearTimeout(timer);
      setC({ key: Date.now(), name: d.name ? String(d.name).slice(0, 60) : '', label: 'الفائز', text, cheer: pickCheer() });
      play('victory');
      timer = setTimeout(() => setC(null), 5200);
    };
    window.addEventListener('m92:celebrate', on);
    return () => { window.removeEventListener('m92:celebrate', on); clearTimeout(timer); };
  }, []);
  if (!c) return null;
  return <div className="celebrate" key={c.key} onClick={() => setC(null)} role="status" aria-live="polite">
    <div className="cel-rays" aria-hidden="true" />
    <div className="cel-card">
      <i className="cel-ring r1" aria-hidden="true" /><i className="cel-ring r2" aria-hidden="true" />
      <Crown className="cel-crown" size={44} aria-hidden="true" />
      {c.name ? <span className="cel-avatar">{[...c.name][0]}</span> : <Trophy className="cel-trophy" size={64} aria-hidden="true" />}
      <em className="cel-word">{c.label}</em>
      <h2>{c.name || c.text}</h2>
      <p className="cel-cheer">{c.cheer}</p>
      {c.name && c.text && <small className="cel-detail">{c.text}</small>}
    </div>
  </div>;
}

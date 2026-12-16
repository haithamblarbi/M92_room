import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { checkDecodeWord, checkWordRound } from './content-rules.js';
import { clean } from './text.js';

function Head({ title, hint }) { return <div className="panel-head"><h3>{title}</h3><p>{hint}</p></div>; }

/** كلمات فك الشيفرة: إضافة كلمة أو عدة كلمات دفعة واحدة */
export function DecodeManager({ words, save, warn }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const next = [...words], bad = [];
    for (const part of draft.split(/[\n،,]+/).map(clean).filter(Boolean)) {
      const { word, error } = checkDecodeWord(part);
      if (error) bad.push(`${part}: ${error}`); else if (!next.includes(word)) next.push(word);
    }
    if (next.length > words.length) save(next);
    warn(bad.length ? bad.slice(0, 4).join(' — ') : next.length === words.length ? 'الكلمة موجودة بالفعل.' : '');
    setDraft(bad.map(b => b.split(':')[0]).join('، '));
  };
  const remove = i => { if (words.length <= 1) { warn('يجب الاحتفاظ بكلمة واحدة على الأقل.'); return; } save(words.filter((_, j) => j !== i)); };
  return <>
    <Head title="كلمات فك الشيفرة" hint="تُبعثر حروفها أثناء اللعب." />
    <p className="gm-hint">اكتب كلمة، أو الصق عدة كلمات تفصل بينها فاصلة أو سطر جديد.</p>
    <div className="compose"><textarea rows="2" value={draft} onChange={e => { setDraft(e.target.value); warn(''); }} placeholder="مدرسة، طائرة، حديقة" aria-label="كلمات جديدة" /><button className="primary-btn" onClick={add} disabled={!draft.trim()}><Plus size={15} /> إضافة الكلمات</button></div>
    <ol className="chip-list scroll">{words.map((word, i) => <li key={word}><span>{i + 1}</span><bdi>{word}</bdi><button type="button" aria-label={`حذف ${word}`} onClick={() => remove(i)}><Trash2 size={12} /></button></li>)}</ol>
  </>;
}

/** جولات معركة الكلمات: حروف متاحة وكلمات مقبولة */
export function WordsManager({ rounds, save, warn }) {
  const [letters, setLetters] = useState(''), [words, setWords] = useState(''), [editing, setEditing] = useState(-1);
  const reset = () => { setLetters(''); setWords(''); setEditing(-1); };
  const submit = () => {
    const { round, error } = checkWordRound(letters, words);
    if (error) { warn(error); return; }
    save(editing >= 0 ? rounds.map((r, i) => (i === editing ? round : r)) : [...rounds, round]); warn(''); reset();
  };
  const remove = i => { if (rounds.length <= 1) { warn('يجب الاحتفاظ بجولة واحدة على الأقل.'); return; } save(rounds.filter((_, j) => j !== i)); reset(); };
  return <>
    <Head title="جولات معركة الكلمات" hint="لكل جولة حروفها وكلماتها المقبولة." />
    <label className="field-label">الحروف المتاحة (من 3 إلى 12، والحرف المكرر يُكتب مرتين)<input value={letters} onChange={e => { setLetters(e.target.value); warn(''); }} placeholder="م د ر س ة" aria-label="حروف الجولة" /></label>
    <label className="field-label">الكلمات المقبولة (3 أحرف على الأقل، تفصل بينها مسافة أو فاصلة)<textarea rows="3" value={words} onChange={e => { setWords(e.target.value); warn(''); }} placeholder="مدرسة درس رسم" aria-label="كلمات الجولة" /></label>
    <div className="compose"><button className="primary-btn" onClick={submit} disabled={!letters.trim() || !words.trim()}><Plus size={15} /> {editing >= 0 ? 'حفظ التعديل' : 'إضافة الجولة'}</button>{editing >= 0 && <button className="outline-btn" onClick={reset}>إلغاء</button>}</div>
    <ol className="question-list scroll">{rounds.map((r, i) => <li className="question-row" key={`${r.letters.join('')}-${i}`}><span className="q-no">{i + 1}</span><div><b>{r.letters.join(' · ')}</b><small>{r.words.length} كلمة: <bdi>{r.words.slice(0, 8).join('، ')}{r.words.length > 8 ? '…' : ''}</bdi></small></div>
      <button type="button" className="outline-btn" onClick={() => { setEditing(i); setLetters(r.letters.join(' ')); setWords(r.words.join(' ')); warn(''); }}>تعديل</button><button type="button" className="icon-btn" aria-label={`حذف الجولة ${i + 1}`} onClick={() => remove(i)}><Trash2 size={14} /></button></li>)}</ol>
  </>;
}

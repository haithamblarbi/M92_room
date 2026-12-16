import React, { useState } from 'react';
import { clean } from './text.js';

/*
  صور اللاعبين: يرسلها البوت مع كل رسالة (sender.avatar أو sender.profile_picture من كيك).
  نحفظها بالاسم حتى تظهر للاعب في كل الألعاب والنتائج.
*/
const KEY = 'm92_avatars', LIMIT = 3000;
let map = null, timer = null;
const load = () => {
  if (map) return map;
  try { map = new Map(JSON.parse(localStorage.getItem(KEY) || '[]').filter(([n, u]) => typeof n === 'string' && validAvatar(u))); } catch { map = new Map(); }
  return map;
};
/** نقبل صور كيك فقط (https على نطاق kick.com) — وهو نفس ما تسمح به سياسة المحتوى في index.html */
export function validAvatar(url) {
  if (typeof url !== 'string' || url.length > 500) return false;
  try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'kick.com' || u.hostname.endsWith('.kick.com')); } catch { return false; }
}
export function rememberAvatar(name, url) {
  if (!validAvatar(url)) return;
  const all = load(); if (all.get(name) === url) return;
  all.delete(name); all.set(name, url);
  if (all.size > LIMIT) all.delete(all.keys().next().value);
  if (!timer) timer = setTimeout(() => { timer = null; try { localStorage.setItem(KEY, JSON.stringify([...all])); } catch {} }, 1000);
}
export const avatarOf = name => load().get(name) || '';

const tone = name => [...name].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % 6;

/** صورة اللاعب، وعند غيابها أو تعذّر تحميلها يظهر أول حرف من اسمه بلون ثابت له */
export function Avatar({ name, className = '' }) {
  const label = clean(name), url = avatarOf(name);
  const [failed, setFailed] = useState('');
  return <span className={`avatar tone-${tone(label)} ${className}`} aria-hidden="true">
    {url && failed !== url ? <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(url)} /> : [...label][0] || '؟'}
  </span>;
}

/** اسم لاعب مع صورته الصغيرة */
export const U = ({ children }) => {
  const name = String(children ?? '');
  return <span className="u-name">{avatarOf(name) && <Avatar name={name} />}<bdi dir="auto">{clean(name)}</bdi></span>;
};

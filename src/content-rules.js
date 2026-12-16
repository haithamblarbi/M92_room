import { normalize, clean } from './text.js';

/* التحقق من محتوى «فك الشيفرة» و«معركة الكلمات» */
const letterCounts = list => list.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map());

/** يقبل كلمة من 3 إلى 20 حرفًا، فيها حرفان مختلفان على الأقل (حتى يمكن خلطها) */
export function checkDecodeWord(raw) {
  const word = clean(raw), letters = [...word.replace(/ /g, '')];
  if (!/^[\p{L}\p{M}\p{N} ]+$/u.test(word)) return { error: 'اكتب حروفًا فقط' };
  if (letters.length < 3 || letters.length > 20) return { error: 'الكلمة من 3 إلى 20 حرفًا' };
  if (new Set(letters).size < 2) return { error: 'تحتاج حرفين مختلفين على الأقل' };
  return { word };
}

/** الحروف: تُكتب متفرقة أو متصلة. الكلمات: تفصل بينها فاصلة أو سطر أو مسافة */
export function checkWordRound(lettersText, wordsText) {
  const letters = [...clean(lettersText).replace(/[\s،,]+/g, '')];
  if (letters.length < 3 || letters.length > 12) return { error: 'عدد الحروف من 3 إلى 12' };
  const have = letterCounts(letters.map(l => normalize(l)));
  const words = [], bad = [], seen = new Set();
  for (const word of String(wordsText).split(/[\s،,|]+/).map(clean).filter(Boolean)) {
    const key = normalize(word); if (!key || seen.has(key)) continue;
    seen.add(key);
    const chars = [...key.replace(/ /g, '')];
    if (chars.length >= 3 && [...letterCounts(chars)].every(([c, n]) => (have.get(c) || 0) >= n)) words.push(word); else bad.push(word);
  }
  if (bad.length) return { error: `لا يمكن تكوينها من هذه الحروف أو أقصر من 3: ${bad.slice(0, 6).join('، ')}` };
  if (!words.length) return { error: 'أضف كلمة واحدة على الأقل' };
  return { round: { letters, words } };
}

/* قواعد الألعاب الجماعية الثلاث — دوال صافية قابلة للاختبار */

/** يقرأ اختيار اللاعب: 1 أو 2 (بالأرقام العربية أو الإنجليزية)، وفي «صح أو خطأ» تُقبل الكلمتان */
export function readChoice(text, words = []) {
  const t = String(text).replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[​-‏⁦-⁩]/g, '').trim().replace(/^[!！/]\s*/, '');
  if (t === '1' || t === '2') return Number(t);
  const at = words.findIndex(list => list.includes(t));
  return at < 0 ? null : at + 1;
}

/** الاختيار الناجي في «صح أو خطأ»؛ null يعني أن الجولة ملغاة (لم يصب أحد) */
export const judgeTruth = (counts, question) => { const right = question.a ? 1 : 2; return counts[right - 1] > 0 ? right : null; };

/** الأقلية تنجو؛ التعادل أو إجماع الجميع على خيار يلغي الجولة */
export const judgeMinority = counts => { const [a, b] = counts; return !a || !b || a === b ? null : a < b ? 1 : 2; };

/**
 * يحسم جولة. alive = null في الجولة الأولى (الدخول مفتوح لكل من يجيب).
 * votes: Map(name → choice). يعيد الباقين والخارجين.
 */
export function settleRound(alive, votes, keep) {
  const players = alive ?? [...votes.keys()];
  if (keep == null) return { alive: players, out: [], voided: true };
  const stay = [], out = [];
  for (const name of players) (votes.get(name) === keep ? stay : out).push(name);
  return { alive: stay, out, voided: false };
}

/** الأسرع مجموعًا بين مجموعة لاعبين (لفض التعادل) */
export const fastest = (names, times) => names.reduce((best, n) => (best == null || (times.get(n) ?? Infinity) < (times.get(best) ?? Infinity) ? n : best), null);

/* ---------- سباق الأفاتار ---------- */
export const PUSH_COOLDOWN = 1200;
export const isPush = text => /^[!！/]?\s*(1|١|۱|go|جري|اجري|ركض)$/i.test(String(text).replace(/[​-‏⁦-⁩]/g, '').trim());
/** ترتيب المتسابقين: الأبعد أولًا، وعند التساوي من وصل إلى موضعه أولًا */
export const standings = runners => [...runners.values()].sort((a, b) => b.steps - a.steps || a.at - b.at);

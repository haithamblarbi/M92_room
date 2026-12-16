/** قواعد جولات الكراسي: خروج جماعي بنسبة عشوائية، ولا تتجاوز اللعبة MAX_ROUNDS جولات */
export const MAX_ROUNDS = 10;
export const HARD_CAP = 100000;

/** حد اللاعبين من الإعدادات: صفر أو غياب القيمة يعني التسجيل مفتوحًا */
export const playerCap = value => (Number(value) >= 3 ? Math.min(HARD_CAP, Number(value)) : HARD_CAP);

/** عدد الباقين (= عدد الكراسي) في الجولة رقم round عندما يلعب count لاعبًا */
export function survivors(count, round, random = Math.random) {
  const left = MAX_ROUNDS - round + 1;
  if (count <= 2 || left <= 1) return 1;
  const strength = 0.75 + random() * 0.75;
  const next = Math.round(count ** (1 - strength / left));
  // يخرج واحد على الأقل، ويبقى نهائي بين اثنين على الأقل قبل الجولة الأخيرة
  return Math.max(2, Math.min(count - 1, next));
}

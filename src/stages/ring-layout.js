/* توزيع الكراسي في دوائر متداخلة. كل القياسات بالبكسل داخل مربع ضلعه side. */
export const MAX_PER_VIEW = 300;
const MAX_CELL = 74;

/** أصغر خانة يبقى رقمها مقروءًا بحسب عدد خاناته */
export const minCell = highest => Math.max(28, String(highest).length * 8 + 4);

/** أنصاف أقطار الدوائر من الخارج إلى الداخل مع سعة كل دائرة */
function rings(cell, outer, inner) {
  const list = [];
  for (let r = outer - cell / 2; r - cell / 2 >= inner; r -= cell) list.push({ r, cap: Math.floor(2 * Math.PI * r / cell) });
  return list;
}
const capacity = list => list.reduce((sum, ring) => sum + ring.cap, 0);

/**
 * count: عدد الكراسي، side: ضلع الساحة، walkers: هل يوجد مدار خارجي للواقفين.
 * يعيد حجم الخانة وعدد الكراسي في الصفحة ودالة تعطي مواضع صفحة بعدد معين.
 */
export function ringLayout(count, side, walkers = false) {
  const outer = side * (walkers ? 0.37 : 0.5), inner = side < 480 ? 46 : 66;
  const min = minCell(count);
  let cell = MAX_CELL;
  while (cell > min && capacity(rings(cell, outer, inner)) < Math.min(count, MAX_PER_VIEW)) cell -= 1;
  const perView = Math.max(1, Math.min(MAX_PER_VIEW, capacity(rings(cell, outer, inner))));
  const positions = shown => {
    let list = rings(cell, outer, inner);
    if (!list.length) list = [{ r: inner + cell / 2, cap: shown }];
    // عدد قليل يتسع في دائرة واحدة: نقرّبها من الوسط
    const snug = Math.max(inner + cell / 2, shown * cell * 1.35 / (2 * Math.PI));
    if (shown <= list[0].cap && snug <= list[0].r) list = [{ r: Math.max(snug, Math.min(list[0].r, side * 0.27)), cap: shown }];
    // نستخدم الدوائر الخارجية اللازمة فقط، ونوزّع الكراسي عليها بالتناسب
    let used = 0, room = 0;
    while (used < list.length && room < shown) room += list[used++].cap;
    let left = shown;
    return list.slice(0, used).flatMap(({ r, cap }) => {
      const here = Math.min(cap, left, Math.ceil(left * cap / room));
      left -= here; room -= cap;
      return Array.from({ length: here }, (_, i) => {
        const angle = i / here * Math.PI * 2;
        return { x: side / 2 + r * Math.sin(angle), y: side / 2 - r * Math.cos(angle) };
      });
    });
  };
  return { cell, perView, positions };
}

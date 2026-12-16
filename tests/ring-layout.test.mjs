import test from 'node:test';
import assert from 'node:assert/strict';
import { ringLayout, MAX_PER_VIEW } from '../src/stages/ring-layout.js';

test('كل الكراسي داخل الساحة دون تداخل بكل الأعداد والمقاسات', () => {
  for (const side of [300, 340, 580, 720, 920]) for (const walkers of [false, true]) for (let count = 1; count <= 1500; count += count < 60 ? 1 : 37) {
    const { cell, perView, positions } = ringLayout(count, side, walkers);
    assert.ok(perView >= 1 && perView <= MAX_PER_VIEW);
    const shown = Math.min(count, perView), spots = positions(shown);
    assert.equal(spots.length, shown, `${count}@${side}`);
    for (const p of spots) assert.ok(p.x >= cell / 2 - 1 && p.x <= side - cell / 2 + 1 && p.y >= cell / 2 - 1 && p.y <= side - cell / 2 + 1, `outside ${count}@${side}`);
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) >= cell * 0.9, `overlap ${count}@${side} ${walkers}`);
  }
});

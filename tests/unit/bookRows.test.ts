// BACKLOG 275 (playtest 273): the sums of 时停's books stand clear of one another and of the hero's face.
import { expect, it } from 'vitest';
import { bookRows } from '../../src/render/bookRows';

it('one alone stays where it is; two side by side stand one above the other', () => {
  expect(bookRows([{ x: 100, y: 80, w: 20 }], null)).toEqual([80]); const [a, b] = bookRows([{ x: 100, y: 80, w: 20 }, { x: 110, y: 82, w: 20 }], null); expect(Math.abs(a - b)).toBeGreaterThanOrEqual(11);
});
it('ten in a heap about the hero: none over the face, none over another', () => {
  const l = Array.from({ length: 10 }, (_, i) => ({ x: 100 + (i % 5) * 7 - 14, y: 160 - 38 + (i % 3), w: 26 })), ys = bookRows(l, { x: 100, y: 160 });
  for (const y of ys) expect(y).toBeLessThanOrEqual(160 - 41 - 11); for (let i = 0; i < 10; i++) for (let j = 0; j < i; j++) if (Math.abs(l[i].x - l[j].x) < 26) expect(Math.abs(ys[i] - ys[j])).toBeGreaterThanOrEqual(11 - 1e-9);
  expect(bookRows([{ x: 160, y: 122, w: 26 }], { x: 100, y: 160 })).toEqual([122]); // one off to the side does not move
});

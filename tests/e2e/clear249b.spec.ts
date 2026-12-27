import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 249b (SPEC M9 验收·画面让路): four crowded pictures, each one frozen moment looked at twice, without 画面让路 (`dbg.noClear`, as it
// was before) and with it: 发条师's whole troop and 超载 round the hero, 星光炮 through a boss, three numbers of four digits at once,
// a warning on the dark floor of 观星台 under machines. Looked at in the canvas itself, pixel by pixel.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const GUN = (JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { cls?: string; slot: string; lv: number; tier: number }[]).findIndex((q) => q.cls === 'gunner' && q.slot === 'weapon' && q.lv === 40 && q.tier === 1);
/** A 枪手 of `branch` in the boss's room of dungeon `at`, the boss standing still, the hero unhurt and never out of MP. */
async function arena(browser: Browser, branch: string, at: number): Promise<{ page: Page; done: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page); await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, cls: 'gunner', branch, bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)) });
  await page.goto('./?seed=249'); await page.waitForFunction(() => !!window.__game); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.evaluate((d) => { const G = window.__game; G.awaken(); G.goto('play', d); G.room(G.state().rooms - 1); G.game.god = true; }, at);
  await page.waitForFunction(() => { const G = window.__game; return G.game.mode === 'play' && G.game.boss && G.game.boss.state !== 'spawn'; }, undefined, { timeout: 15_000 });
  await page.evaluate(() => { const G = window.__game, hold = (): void => { const b = G.game.boss, h = G.hero; if (b && !b.dead) { b.hp = b.maxHp; if (!b.keep) Object.assign(b, { cd: 99, state: 'idle', mv: '', st: 0, vx: 0 }); } h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; }; setInterval(hold, 8); });
  return { page, done: async () => { expect(errors).toEqual([]); await ctx.close(); } };
}
/** The hero `gap` px left of the boss, `row` px in front of it. */
const stand = (page: Page, gap: number, row = 0): Promise<void> => page.evaluate(([d, y]) => { const G = window.__game, b = G.game.boss, h = G.hero; b.x = 560; b.y = 225; b.face = -1; Object.assign(h, { x: b.x - d, y: b.y + y, z: 0, face: 1 }); }, [gap, row]);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state), { timeout: 8000 }).toBe('idle');
const cast = async (page: Page, k: string): Promise<void> => { await pressSkill(page, k, false); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBe(k); await idle(page); };
/** Stops everything the moment `f` holds. */
const freeze = (page: Page, f: string): Promise<void> => page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'b', `return ${src}`) as (g: E, h: E, b: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.game.boss)) { G.game.frozen = true; G.game.shake = 0; done(); } else requestAnimationFrame(look); }; look(); }), f);
/** The same moment before and after, a picture of each. */
async function twice<T>(page: Page, name: string, look: () => Promise<T>): Promise<{ was: T; is: T }> {
  const out: T[] = [];
  for (const off of [true, false]) { await page.evaluate(async (v) => { window.__game.dbg.noClear = v; await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))); }, off); await page.screenshot({ path: `${SHOTS}/249b_${name}_${off ? 'was' : 'is'}.png` }); out.push(await look()); }
  return { was: out[0], is: out[1] };
}
/** How many logical pixels in the box round (x, y) of the world are of colour `col`, give or take `near` a channel. */
const count = (page: Page, box: { x: number; y: number; w: number; h: number }, col: [number, number, number], near: number): Promise<number> => page.evaluate(([q, c, n]) => {
  const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / G.view.w, x0 = q.x - G.game.camX - G.view.x0, top = G.view.top + q.y, d = cv.getContext('2d')!; let m = 0;
  for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const p = d.getImageData(Math.floor((x0 + u + 0.5) * S), Math.floor((top + v + 0.5) * S), 1, 1).data; if (c.every((k, i) => Math.abs(p[i] - k) <= n)) m++; }
  return m;
}, [box, col, near] as const);

/** The picture's logical pixels round the hero's head, one colour each. */
const face = (page: Page): Promise<number[][]> => page.evaluate(() => {
  const G = window.__game, h = G.hero, cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / G.view.w, x0 = Math.round(h.x) - 11 - G.game.camX - G.view.x0, y0 = G.view.top + Math.round(h.y - h.z) - 41, d = cv.getContext('2d')!, out: number[][] = [];
  for (let v = 0; v < 18; v++) for (let u = 0; u < 22; u++) out.push([...d.getImageData(Math.floor((x0 + u + 0.5) * S), Math.floor((y0 + v + 0.5) * S), 1, 1).data].slice(0, 3)); return out;
});
/** Every pixel of the canvas within 60 px of the hero, once with 画面让路 and once without: how many are not the same. */
const changed = (page: Page): Promise<number> => page.evaluate(async () => {
  const G = window.__game, h = G.hero, cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / G.view.w, d = cv.getContext('2d')!, x = Math.round((h.x - 60 - G.game.camX - G.view.x0) * S), y = Math.round((G.view.top + h.y - 80) * S), w = Math.round(120 * S), t = Math.round(95 * S), l: Uint8ClampedArray[] = [];
  for (const off of [true, false]) { G.dbg.noClear = off; await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))); l.push(d.getImageData(x, y, w, t).data); }
  let n = 0; for (let i = 0; i < l[0].length; i += 4) if ([0, 1, 2].some((c) => Math.abs(l[0][i + c] - l[1][i + c]) > 6)) n++; return n;
});
/** How many of them are not the same in both. */
const apart = (a: number[][], b: number[][]): number => a.filter((p, i) => p.some((c, j) => Math.abs(c - b[i][j]) > 24)).length;

test('d: 发条师\'s fifteen machines and 超载: the hero\'s head shows through it, behind the boss and with gold at his feet too', async ({ browser }) => {
  const { page, done } = await arena(browser, 'clock', 9);
  for (const k of ['muster', 'ironGuard', 'turret', 'turret', 'turret', 'bees', 'bees', 'bees', 'bees', 'bees', 'windup']) { await stand(page, 60, -6); await cast(page, k); }
  const n = await page.evaluate(() => window.__game.state().machines.length); console.log('[249b] machines', n); expect(n).toBeGreaterThanOrEqual(15);
  // he stands a row behind the troop and the boss, right where the machines are thickest
  await freeze(page, 'true'); await page.evaluate(() => { const G = window.__game, m = G.state().machines.filter((q: E) => q.kind === 'turret' || q.kind === 'guard'), h = G.hero; h.x = m.reduce((a: number, q: E) => a + q.x, 0) / m.length; h.y = 206; h.z = 0; });
  const r = await twice(page, 'troop', () => face(page)); console.log('[249b] head, the troop', apart(r.was, r.is)); expect(apart(r.was, r.is)).toBeGreaterThan(40);
  await page.evaluate(() => { const G = window.__game, h = G.hero; h.x = G.game.boss.x - 60; h.y = 214; G.game.frozen = false; }); await pressSkill(page, 'overload', false); await freeze(page, `h.mkey === 'overload' && h.mt > 0.27`); await twice(page, 'overload', async () => 0);
  // one thing of his own right on his face, wherever he stands: just as much of it is gone
  const over = async (o: { dx: number; y: number; gold?: boolean }, name: string): Promise<number> => {
    await page.evaluate((q) => { const G = window.__game, h = G.hero, b = G.game.boss; b.x = 560; b.y = 225; Object.assign(h, { x: b.x - q.dx, y: q.y, z: 0, state: 'idle', mkey: null, move: null }); G.projs.length = 0; G.items.length = 0;
      for (let i = -2; i <= 2; i++) G.projs.push({ isProj: true, k: 'gwave', x: h.x + i * 7, y: h.y + 1, z: 0, vx: 0, face: 1, life: 9, h: {}, hit: new Set(), t: 0, src: 'x', cast: 0, big: 4 });
      if (q.gold) G.items.push({ isItem: true, k: 'gold', v: 1, x: h.x + 10, y: h.y + 12, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); }, o);
    const q = await twice(page, name, () => face(page)); return apart(q.was, q.is);
  };
  const far = await over({ dx: 230, y: 225 }, 'far'), front = await over({ dx: 60, y: 240 }, 'front'), behind = await over({ dx: 60, y: 211 }, 'behind'), gold = await over({ dx: 230, y: 225, gold: true }, 'gold');
  console.log('[249b] head', { far, front, behind, gold }); for (const v of [far, front, behind, gold]) expect(v).toBeGreaterThan(60); await page.evaluate(() => { window.__game.projs.length = 0; }); await done();
});

test('d: nothing of the hero\'s own about: the same picture to the pixel, before the boss, behind it, rolling, with gold about', async ({ browser }) => {
  for (const at of [0, 9]) {
    const { page, done } = await arena(browser, 'clock', at); await page.waitForTimeout(2600); await stand(page, 60); await page.waitForTimeout(700); await freeze(page, 'true'); const out: Record<string, number> = {};
    for (const [name, dx, dy, inv] of [['behind', 12, -8, 0], ['behind, white', 12, -8, 1], ['behind, beside', 40, -14, 0], ['before', 12, 8, 0], ['before, white', 12, 8, 1], ['clear', 150, 0, 0]] as const) {
      await page.evaluate(([x, y, v]) => { const G = window.__game, b = G.game.boss, h = G.hero; Object.assign(h, { x: b.x - x, y: b.y + y, inv: v }); G.items.length = 0; G.items.push({ isItem: true, k: 'gold', v: 1, x: h.x + 8, y: h.y + 10, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); }, [dx, dy, inv] as const);
      out[name] = await changed(page); if (name === 'behind') await twice(page, `same${at}`, async () => 0);
    }
    console.log('[249b] changed', at, out); expect(Object.values(out)).toEqual([0, 0, 0, 0, 0, 0]); await done();
  }
});

test('d: 星光炮 through a boss: its outline and weak spot over the light', async ({ browser }) => {
  const { page, done } = await arena(browser, 'cannon', 8); await stand(page, 150);
  const code = await page.evaluate(() => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf('starCannon')][0] as string; });
  await page.keyboard.down(code); await expect.poll(() => page.evaluate(() => window.__game.state().charge?.p ?? 0), { timeout: 8000 }).toBeGreaterThan(0.9); await page.keyboard.up(code);
  await freeze(page, `h.mkey === 'starCannon' && h.mt > 0.07`);
  const at = await page.evaluate(() => { const b = window.__game.game.boss, h = window.__game.hero; return { x: Math.round(b.x) - 45, y: Math.round(h.y) - 40, w: 90, h: 24 }; });
  const first = await twice(page, 'beam', () => count(page, at, [16, 20, 42], 40)); console.log('[249b] ink in the beam', first); expect(first.was).toBeLessThan(5); expect(first.is).toBeGreaterThan(first.was + 15);
  await page.evaluate(() => { window.__game.game.frozen = false; }); await freeze(page, `h.mkey === 'starCannon' && h.mt > 0.19`); await twice(page, 'beam2', async () => 0); await done();
});

test('d: three numbers of four digits at once', async ({ browser }) => {
  const { page, done } = await arena(browser, 'pistol', 9); await stand(page, 120); await page.waitForTimeout(2600); await freeze(page, 'true'); // the big words gone, the camera there
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.nums.length = 0; for (const [dx, v] of [[-16, '8977'], [2, '6767'], [20, '9058']] as const) G.nums.push({ x: b.x + dx, y: b.y, z: 60, v, kind: 'dmg', t: 0.1, ref: {} }); });
  await twice(page, 'nums', async () => 0); await done();
});

test('d: 观星台\'s dark floor: the edge of a warning shows on the machines standing on it', async ({ browser }) => {
  const { page, done } = await arena(browser, 'clock', 9);
  for (const k of ['ironGuard', 'turret', 'bees', 'windup']) { await stand(page, 90, 4); await cast(page, k); }
  await page.evaluate(() => { const b = window.__game.game.boss; b.keep = true; Object.assign(b, { state: 'wind', st: 0, mv: 'pluck', hitDone: false, jumped: false, mk: [], cdir: b.face, phase: 1, brkCd: 0, z: 0 }); });
  await freeze(page, `b.state === 'wind' && b.st > 0.8`);
  const at = await page.evaluate(() => { const b = window.__game.game.boss; return { x: Math.round(b.x) - 150, y: 200, w: 160, h: 60 }; });
  const red = async (): Promise<number> => page.evaluate((q) => { const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / G.view.w, d = cv.getContext('2d')!; let m = 0; for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const p = d.getImageData(Math.floor((q.x - G.game.camX - G.view.x0 + u + 0.5) * S), Math.floor((G.view.top + q.y + v + 0.5) * S), 1, 1).data; if (p[0] > 130 && p[0] > p[1] * 1.7 && p[0] > p[2] * 1.7) m++; } return m; }, at);
  const r = await twice(page, 'floor', red); console.log('[249b] red lines', r); expect(r.is).toBeGreaterThan(r.was); await done();
});

import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, pressSkill, press, SHOTS, VIEWPORTS } from './helpers';
import { strip, yard } from './strips';

// BACKLOG 275, on the desktop: how a 魔法师 plays, and the pictures playtests 273 and 274 asked for. The pictures (`275_*`) are for looking at; checked here: no console error, the 精灵 do not
// all change sides at once, a 冰墙 leaves nobody near on the hero's side, the 石魔像 is what 替身 picks and drops.
type E = any;
const frames = (p: Page, n: number): Promise<void> => p.evaluate(async (n) => { const g = window.__game.game; g.stepN = n; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const picture = async (page: Page, name: string): Promise<void> => { await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/275_${name}.png` }); };
async function ready(page: Page, cls: string, branch: string, bar: string[], sets: string[] = []): Promise<void> {
  await page.evaluate(({ cls, branch, bar, sets }) => {
    const G = window.__game; if (G.cls() !== cls) G.cls(cls); G.branch(branch); G.dojo.set({ lv: 45, hero: { learnAll: true, noCd: true, infMp: true } }); G.awaken(); G.bar([...bar, ...Array(14 - bar.length).fill(null)]);
    const gear: Record<string, number> = {}; G.D.equipment.forEach((q: E, i: number) => { if (q.set && sets.includes(q.set)) gear[q.slot] = i; }); if (sets.length) G.dojo.set({ gear });
  }, { cls, branch, bar, sets });
}
const use = async (page: Page, k: string): Promise<void> => { await page.waitForFunction(() => window.__game.hero.state === 'idle' || window.__game.hero.state === 'walk'); await pressSkill(page, k, false); await page.waitForTimeout(120); };
const pack = (page: Page, n: number, dx: number, gap = 9): Promise<void> => page.evaluate(({ n, dx, gap }) => {
  const G = window.__game; for (const e of G.ents as E[]) if (e.kind === 'post') e.x = 60; for (let i = 0; i < n; i++) G.dojo.spawn('skeleton', { act: false });
  (G.ents as E[]).filter((e) => e.kind === 'skeleton').forEach((e, i) => Object.assign(e, { x: G.hero.x + dx + (i % 5) * gap, y: G.hero.y - 4 + (i % 3) * 5, hp: 1e9, maxHp: 1e9, state: 'idle', inv: 0 }));
}, { n, dx, gap });

test('剑士, 枪手, the sets of a 魔法师, frame by frame', async ({ browser }) => {
  test.setTimeout(90_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'swordsman', 'blood', ['meteor'], ['nightwatch']); await strip(page, 'set', { name: 'stomp', n: 80, has: ['meteor'], keys: async (p) => { await pressSkill(p, 'meteor', false); await frames(p, 46); await pressSkill(p, 'meteor', false); await frames(p, 16); await pressSkill(p, 'meteor', false); } }, 275);
  await ready(page, 'gunner', 'cannon', ['scatter'], ['brass']); await strip(page, 'gun', { name: 'brass', n: 40, has: ['scatter'], keys: (p) => pressSkill(p, 'scatter', false) }, 275);
  await ready(page, 'mage', 'element', ['blink'], ['brass']); await strip(page, 'mage', { name: 'brass', n: 60, has: ['blink'], keys: (p) => pressSkill(p, 'blink', false) }, 275);
  await ready(page, 'mage', 'summon', ['resonate', 'salamander', 'iceWolf']); await page.evaluate(() => { window.__game.game.frozen = false; }); for (const k of ['resonate', 'salamander', 'iceWolf']) await use(page, k);
  await strip(page, 'mage', { name: 'stag', n: 420, every: 6, has: ['resonate'], keys: (p) => pressSkill(p, 'resonate', false) }, 275);
  expect(errors).toEqual([]); await page.context().close();
});

test('召唤师: they change sides one after another; 替身 drops the 石魔像 on whoever is at him', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await ready(page, 'mage', 'summon', ['stoneGolem', 'iceWolf', 'salamander', 'trade', 'thunderbird']);
  for (const k of ['iceWolf', 'salamander', 'iceWolf']) await use(page, k); await pack(page, 1, 50); await page.evaluate(() => { Object.assign(window.__game.hero, { face: 1 }); }); await page.keyboard.down('KeyX'); await page.waitForTimeout(1500);
  const sides = await page.evaluate(async () => { // the hero is put on the other side of it; how many are over at each moment
    const G = window.__game, h = G.hero, m = (G.ents as E[]).find((e) => e.kind === 'skeleton'), out: number[] = [], x = m.x, over = (): number => (G.state() as E).spirits.filter((q: E) => q.x < x).length;
    // his blows pushed it past some of them: held where it is, they are all beyond it first
    for (let n = 0, t0 = performance.now(); n < 6;) { if (performance.now() - t0 > 6000) throw new Error('never all on one side'); await new Promise((r) => requestAnimationFrame(r)); m.x = x; Object.assign(h, { x: x - 50, face: 1 }); n = over() ? 0 : n + 1; }
    Object.assign(h, { x: x + 60, face: -1 }); for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); m.x = x; out.push(over()); } return out;
  }); await page.keyboard.up('KeyX'); expect(new Set(sides).size, sides.join('')).toBeGreaterThan(2);
  await page.waitForTimeout(400); await page.evaluate(() => { const G = window.__game; for (const e of G.ents as E[]) if (e.kind === 'skeleton') e.x = 60; G.hero.face = 1; }); await use(page, 'stoneGolem'); await page.waitForTimeout(700);
  const x0 = await page.evaluate(() => { const G = window.__game, h = G.hero; h.x -= 90; h.face = 1; const m = (G.ents as E[]).find((e) => e.kind === 'skeleton'); Object.assign(m, { x: h.x + 25, y: h.y, state: 'idle' }); return h.x as number; }); await picture(page, 'golem_before'); await pressSkill(page, 'trade', false); await page.waitForTimeout(180); await picture(page, 'golem_drop');
  expect(await page.evaluate((x) => (window.__game.state() as E).spirits.some((q: E) => /olem/.test(q.src ?? q.k ?? q.kind) && Math.abs(q.x - x) < 12), x0)).toBe(true);
  expect(errors).toEqual([]); await page.context().close();
});

test('奇术师: ten in a book about him, the sums clear of his face; 元素师: a 冰墙 at the feet of the nearest', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await ready(page, 'mage', 'chrono', ['halt', 'gust', 'ray']); await pack(page, 10, -4, 11); await use(page, 'halt'); await use(page, 'ray'); await page.waitForTimeout(250); await page.evaluate(() => { window.__game.game.frozen = true; }); await picture(page, 'books');
  await page.evaluate(() => { const G = window.__game; G.game.frozen = false; }); await ready(page, 'mage', 'element', ['iceWall', 'strike']); await page.waitForTimeout(2500);
  await page.evaluate(() => { const G = window.__game; (G.ents as E[]).filter((e) => e.kind === 'skeleton').forEach((e, i) => Object.assign(e, { x: G.hero.x + 45 + (i % 5) * 16, y: 200 + (i % 4) * 14, state: 'idle', vx: 0 })); G.hero.face = 1; }); await use(page, 'iceWall'); await page.waitForTimeout(150); await picture(page, 'wall');
  const near = await page.evaluate(() => { const G = window.__game, w = (G.projs as E[]).find((p) => p.k === 'wall'); return { d: w.x - G.hero.x, left: (G.ents as E[]).filter((e) => e.kind === 'skeleton' && e.x > G.hero.x && e.x < w.x - 6).length }; }); expect(near.d).toBeLessThan(70); expect(near.left).toBe(0);
  expect(errors).toEqual([]); await page.context().close();
});

test('a boss struck again at once: the weak spot stays gold and inked', async ({ browser }) => {
  const FIX = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')), ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page);
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIX);
  await openGame(page); await press(page, '#tCont', false); await press(page, '#ovTown button[data-act="depart"]', false); await page.locator('#dgList button[data-dg="2"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="2"]', false);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play'); await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(G.D.dungeons[2].rooms.length - 1); });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.bid === 'harold' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  for (const [i, set] of ([[0], [0, 0.1]] as const).entries()) for (const t of set) { await page.evaluate(async (t) => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.frozen = true; G.game.talk = []; Object.assign(b, { state: 'idle', st: 0, flash: 0.12 }); Object.assign(h, { x: b.x - 70, y: b.y }); if (t) { G.game.stepN = 6; while (G.game.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); b.flash = 0.12; } await new Promise((r) => requestAnimationFrame(r)); }, t); await picture(page, `boss_white_${i}`); }
  expect(errors).toEqual([]); await ctx.close();
});

test('the 行星 staff in the bag', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await ready(page, 'mage', 'element', ['strike']); const n = await page.evaluate(() => { const G = window.__game, i = G.D.equipment.findIndex((q: E) => q.fx === 'orbit' && q.cls === 'mage'); if (i >= 0) G.dojo.set({ gear: { weapon: i } }); return i; }); expect(n).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('KeyI'); await page.waitForTimeout(300); await picture(page, 'orbit_bag'); expect(errors).toEqual([]); await page.context().close();
});

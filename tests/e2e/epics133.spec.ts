import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 133 (SPEC M5 7., docs/ART.md 套装和史诗的特效): in the 修炼场, 流星雨 worn: 挑天斩 by the real key (the touch
// button on a phone), and when it ends five white-gold swords fall one by one in front of the hero onto the skeletons;
// 回旋 worn: two skills one after the other, two blades of light go round the hero at once. The numbers are checked in
// tests/unit/epics133.test.ts; the screenshots are for looking at.

const foes = (page: Page): Promise<{ hp: number; maxHp: number; state: string }[]> => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).map((m: { hp: number; maxHp: number; state: string }) => ({ hp: m.hp, maxHp: m.maxHp, state: m.state })));
type Epics = { ends: number; rain: { x: number; y: number; at: number; age: number }[]; orbit: { a: number }[] };
const epics = (page: Page): Promise<Epics> => page.evaluate(() => window.__game.state().epics as Epics);

/** Wears the 史诗 named `name` and puts down skeletons at `dx` px from the hero, standing still. */
async function setUp(page: Page, name: string, dx: number[]): Promise<void> {
  await page.evaluate(([n, xs]) => {
    const G = window.__game, i = G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    G.dojo.set({ lv: 40, gear: { weapon: i } }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['rise', 'meteor', 'spin', 'arc', ...Array(10).fill(null)]);
    G.dojo.clearFoes(); for (let j = 0; j < (xs as number[]).length; j++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 480; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, [name, dx] as const);
  await expect.poll(async () => { const f = await foes(page); return f.length === dx.length && f.every((m) => m.state !== 'spawn'); }).toBe(true);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number }, i: number) => { m.x = h.x + xs[i]; m.y = h.y; m.vx = 0; });
  }, dx);
}
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);
/** Waits (by game time) until the rain's first sword is `age` s old, or two blades go round, then freezes in that step. */
const freezeWhen = (page: Page, what: 'rain' | 'orbit') => expect.poll(() => page.evaluate((w) => {
  const E = window.__game.state().epics as Epics, ok = w === 'rain' ? E.rain.length > 0 && E.rain[0].age >= 0.27 : E.orbit.length === 2 && E.orbit[0] !== undefined;
  if (ok) window.__game.game.frozen = true; return ok;
}, what), { timeout: 4000, intervals: [5] }).toBe(true);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 流星雨's sword rain and 回旋's blades on 收招`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&seed=133'); // the swords' depth offsets are random: a fixed seed
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 流星雨: 挑天斩 by the real key; when it ends the swords fall from 60 to 200 px in front
    await setUp(page, '流星雨', [-60, -90, -120]); // out of 挑天斩's reach; moved under the swords below
    const n0 = (await epics(page)).ends;
    await pressSkill(page, 'rise', tap);
    await expect.poll(async () => (await epics(page)).ends, { timeout: 3000, intervals: [10] }).toBe(n0 + 1);
    // the skeletons onto the last three swords' spots before those land (each sword's depth is random, ±20)
    await page.evaluate(() => {
      const G = window.__game, sw = (G.state().epics as { rain: { x: number; y: number }[] }).rain.slice(-3), fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
      fs.forEach((m: { x: number; y: number; vx: number; vy: number }, i: number) => { m.x = sw[i].x; m.y = sw[i].y; m.vx = 0; m.vy = 0; });
    });
    // the third sword falling, the first two landed (their rings flashing)
    await freezeWhen(page, 'rain');
    await page.screenshot({ path: `${SHOTS}/${name}_133_rain.png` });
    await freeze(page, false);
    await expect.poll(async () => (await epics(page)).rain.length, { timeout: 3000 }).toBe(0);
    for (const f of await foes(page)) expect(f.hp).toBeLessThan(f.maxHp);
    expect((await page.evaluate(() => window.__game.stats().gear['流星雨']?.n)) ?? 0).toBeGreaterThanOrEqual(3);

    // 回旋: 挑天斩 then 弧光斩: two blades going round at once
    await setUp(page, '回旋', [-30, 36]);
    const n1 = (await epics(page)).ends;
    await pressSkill(page, 'rise', tap);
    await expect.poll(async () => (await epics(page)).ends, { timeout: 3000, intervals: [10] }).toBe(n1 + 1);
    await pressSkill(page, 'arc', tap);
    await expect.poll(async () => (await epics(page)).ends, { timeout: 3000, intervals: [10] }).toBe(n1 + 2);
    await freezeWhen(page, 'orbit');
    await page.screenshot({ path: `${SHOTS}/${name}_133_orbit.png` });
    await freeze(page, false);
    await expect.poll(async () => (await epics(page)).orbit.length, { timeout: 4000 }).toBe(0);
    expect((await page.evaluate(() => window.__game.stats().gear['回旋']?.n)) ?? 0).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

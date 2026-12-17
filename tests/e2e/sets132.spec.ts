import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 132 (SPEC M5 6., docs/ART.md 套装和史诗的特效): in the 修炼场, the whole 黄铜 set worn: 弧光斩 by the real key (the
// touch button on a phone) goes out as three white-gold waves in a fan; each bursts in brass sparks and cog shards at the
// first skeleton on its path. The whole 晨曦 set: 挑天斩 raises a white-gold pillar in front of the hero, a ring of light
// closing in drags the skeletons to it, then it flares and throws them up. The numbers are checked in
// tests/unit/sets132.test.ts; the screenshots are for looking at.

const foes = (page: Page): Promise<{ x: number; y: number; z: number; hp: number; maxHp: number; state: string }[]> => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).map((m: { x: number; y: number; z: number; hp: number; maxHp: number; state: string }) => ({ x: m.x, y: m.y, z: m.z, hp: m.hp, maxHp: m.maxHp, state: m.state })));

/** Wears the five pieces of `set` (sets.json id) and puts down skeletons at [dx, dy] from the hero, standing still. */
async function setUp(page: Page, set: string, at: [number, number][]): Promise<void> {
  await page.evaluate(([s, n]) => {
    const G = window.__game, gear: Record<string, number> = {};
    G.D.equipment.forEach((q: { set?: string; slot: string }, i: number) => { if (q.set === s) gear[q.slot] = i; });
    G.dojo.set({ lv: 40, gear }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['rise', 'meteor', 'spin', 'arc', ...Array(10).fill(null)]);
    G.dojo.clearFoes(); for (let i = 0; i < (n as number); i++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 420; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, [set, at.length] as const);
  await expect.poll(async () => { const f = await foes(page); return f.length === at.length && f.every((m) => m.state !== 'spawn'); }).toBe(true);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number }, i: number) => { m.x = h.x + xs[i][0]; m.y = h.y + xs[i][1]; m.vx = 0; });
  }, at);
  expect((await page.evaluate(() => window.__game.state().sets))[set]).toEqual({ n: 5, on: 5 });
}
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);
/** Freezes the game the moment `cond` holds (checked in the page every few ms). */
async function freezeWhen(page: Page, cond: string): Promise<void> {
  await expect.poll(() => page.evaluate((c) => { const ok = new Function('G', `return ${c}`)(window.__game) as boolean; if (ok) window.__game.game.frozen = true; return ok; }, cond), { timeout: 3000, intervals: [5] }).toBe(true);
  await freeze(page, true);
}

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 黄铜 5 件's three waves and bursts, 晨曦 5 件's pillar`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 黄铜: three waves; a skeleton on each path (the outer two ≈32 px off the row, 146 px out; the middle one 266 out)
    await setUp(page, 'brass', [[146, -32], [266, 0], [146, 32]]);
    await pressSkill(page, 'arc', tap);
    await freezeWhen(page, "G.projs.filter((p) => p.k === 'wave').length === 3 && G.projs.some((p) => p.k === 'wave' && Math.abs(p.x - G.hero.x) > 90)");
    await page.screenshot({ path: `${SHOTS}/${name}_132_fan.png` });
    await freeze(page, false);
    await freezeWhen(page, "G.projs.filter((p) => p.k === 'wave').length < 3");
    await page.evaluate(() => { window.__game.game.stepN = 4; }); // a few frames into the burst (stepping while frozen)
    await expect.poll(() => page.evaluate(() => window.__game.game.stepN), { timeout: 2000 }).toBe(0);
    await page.screenshot({ path: `${SHOTS}/${name}_132_burst.png` });
    await freeze(page, false);
    await expect.poll(async () => (await foes(page)).every((f) => f.hp < f.maxHp), { timeout: 3000 }).toBe(true);

    // 晨曦: the pillar drags in one 90 px ahead of it and one 60 px behind the hero, then throws them up
    await setUp(page, 'dawn', [[130, 0], [-60, 10]]);
    await pressSkill(page, 'rise', tap);
    await freezeWhen(page, "G.hero.mkey === 'rise' && G.hero.mt >= 0.08");
    await page.screenshot({ path: `${SHOTS}/${name}_132_pillar_pull.png` });
    await freeze(page, false);
    await freezeWhen(page, "G.hero.mkey === 'rise' && G.hero.mt >= 0.2");
    await page.screenshot({ path: `${SHOTS}/${name}_132_pillar_lift.png` });
    await freeze(page, false);
    await expect.poll(async () => (await foes(page)).every((f) => f.hp < f.maxHp), { timeout: 3000 }).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 136 (SPEC M5 9., docs/ART.md 套装和史诗的特效): 灵阵师 in the 修炼场 in 守墓人 and 剑冢, by the real keys (the touch
// buttons on a phone): three circles with 镇魂 — a small ghost out of each; 降灵 with 守墓人 5 件 — every circle runs in at
// once and the three buffs show together; with 剑冢 3 件 — no buff, soul fire round the sword and "×N" on the HUD; 不眠 —
// the knight's small 镇魂斩 and the circles' low pillars at a 降灵; 镇魂斩 — 剑冢 2 件's ghost slash after its cut. The numbers
// are checked in tests/unit/sets136.test.ts; the screenshots are for looking at.

const GRAVE = ['守墓人的长袍', '守墓人的裹腿', '守墓人的兜帽', '守墓人的墓土靴', '守墓人的刻符手套'];
const TOMB = ['剑冢的断剑环', '剑冢的魂灯坠', '剑冢的锈剑戒'];
type St = { circles: unknown[]; buffs: { possessAll: { kind: string }[]; tomb: number }; hero: { move: string | null }; summons: unknown[]; epics: { requiem: unknown[] } };
const st = (page: Page): Promise<St> => page.evaluate(() => window.__game.state() as St);
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);
const gearN = (page: Page, name: string): Promise<number> => page.evaluate((n) => window.__game.stats().gear[n]?.n ?? 0, name);

/** Wears `names` (and `weapon`) as 灵阵师 Lv40, the bar set, and puts down skeletons at (dx, dy) from the hero, standing still. */
async function setUp(page: Page, weapon: string, names: string[], at: [number, number][]): Promise<void> {
  await page.evaluate(([w, ns]) => {
    const G = window.__game, idx = (n: string) => G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    const gear: Record<string, number> = { weapon: idx(w as string) };
    for (const n of ns as string[]) gear[G.D.equipment[idx(n)].slot] = idx(n);
    G.branch('rune'); G.dojo.set({ lv: 40, gear }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['iceCircle', 'fireCircle', 'plagueCircle', 'possess', 'requiem', 'deathKnight', ...Array(8).fill(null)]);
  }, [weapon, names] as const);
  await placeFoes(page, at);
}
/** Clears the yard and puts down skeletons at (dx, dy) from the hero (at x 420), standing still. */
async function placeFoes(page: Page, at: [number, number][]): Promise<void> {
  await page.evaluate((n) => {
    const G = window.__game; G.dojo.clearFoes(); for (let j = 0; j < n; j++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 420; h.y = 222; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, at.length);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean; state: string }) => m.foe && !m.remove && m.state !== 'spawn').length)).toBe(at.length);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number; vy: number }, i: number) => { m.x = h.x + xs[i][0]; m.y = h.y + xs[i][1]; m.vx = 0; m.vy = 0; });
  }, at);
}
const idle = (page: Page) => expect.poll(async () => (await st(page)).hero.move, { timeout: 3000 }).toBeNull();
/** Lays circle `k` with its key and waits until it is on the ground and the hero is free again. */
async function lay(page: Page, k: string, tap: boolean): Promise<void> {
  const n = (await st(page)).circles.length;
  await pressSkill(page, k, tap);
  await expect.poll(async () => (await st(page)).circles.length, { timeout: 3000 }).toBe(n + 1);
  await idle(page);
}
/** Steps the hero to x and back to facing right (circles go 50 px in front: three side by side). */
const moveTo = (page: Page, x: number) => page.evaluate((x0) => { const h = window.__game.hero; h.x = x0; h.face = 1; }, x);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 守墓人's one take, 剑冢's soul fire and ghost slash, 镇魂's small ghosts, 不眠's knight`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&seed=136');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 镇魂 and 守墓人 5 件: three circles, a small ghost out of each
    await setUp(page, '镇魂', GRAVE, [[110, 0], [200, -14], [290, 10]]);
    for (const [k, x] of [['iceCircle', 340], ['fireCircle', 400], ['plagueCircle', 460]] as const) {
      await moveTo(page, x); await lay(page, k, tap);
    }
    await expect.poll(async () => (await st(page)).epics.requiem.length, { timeout: 3000 }).toBe(3);
    await page.waitForTimeout(400); // risen
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_ghosts.png` });
    await freeze(page, false);
    // 降灵: all three run in at once; the three buffs together
    await pressSkill(page, 'possess', tap);
    await expect.poll(() => page.evaluate(() => { const ok = (window.__game.state() as St).buffs.possessAll.length === 3; if (ok) window.__game.game.frozen = true; return ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_take.png` });
    await freeze(page, false);
    expect(await gearN(page, '守墓人')).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_auras.png` });
    await freeze(page, false);

    // 不眠 and 剑冢 3 件: the knight, two circles, 降灵 — the knight's cut, the low pillars, soul fire round the sword
    await setUp(page, '不眠', [...GRAVE, ...TOMB], [[60, 0], [140, -10]]);
    await pressSkill(page, 'deathKnight', tap);
    await expect.poll(async () => (await st(page)).summons.length, { timeout: 3000 }).toBe(1);
    await idle(page);
    await moveTo(page, 420); await lay(page, 'iceCircle', tap);
    await moveTo(page, 480); await lay(page, 'fireCircle', tap);
    await moveTo(page, 420);
    await pressSkill(page, 'possess', tap);
    await expect.poll(() => page.evaluate(() => { const ok = (window.__game.state() as St).buffs.tomb === 2; if (ok) window.__game.game.frozen = true; return ok; }), { timeout: 3000, intervals: [5] }).toBe(true);
    await freeze(page, false); await page.waitForTimeout(80); await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_sleepless.png` });
    await freeze(page, false);
    expect((await st(page)).buffs.possessAll).toEqual([]);
    await idle(page);
    await page.waitForTimeout(300);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_tomb.png` });
    await freeze(page, false);
    // 镇魂斩: the stacks go into it; 剑冢 2 件's ghost slash 0.1 s after its cut
    await placeFoes(page, [[40, 0], [70, 8]]); // the blasts knocked them away or down: fresh ones in 镇魂斩's reach
    const g0 = await gearN(page, '剑冢');
    await pressSkill(page, 'requiem', tap);
    await expect.poll(() => page.evaluate((g) => { const ok = (window.__game.stats().gear['剑冢']?.n ?? 0) > g; if (ok) window.__game.game.frozen = true; return ok; }, g0), { timeout: 3000, intervals: [5] }).toBe(true);
    await freeze(page, false); await page.waitForTimeout(50); await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_136_ghost.png` });
    await freeze(page, false);
    expect((await st(page)).buffs.tomb).toBe(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

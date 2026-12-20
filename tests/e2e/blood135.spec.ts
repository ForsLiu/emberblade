import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 135 (SPEC M5 8., docs/ART.md 套装和史诗的特效): 血刃 in the 修炼场 in 血誓部 and 狼牙, by the real keys (the touch
// buttons on a phone): 暴走 three times — three layers, "×3" right of the maw; 鲜血链接 — three blood lines, a sip running
// back along each; 夺血 with 饿狼 — three hands; 夺血 with 饮血者 — the ring of blood. The numbers are checked in
// tests/unit/sets135.test.ts; the screenshots are for looking at.

const OATH = ['血誓部的熊皮甲', '血誓部的毛皮裤', '血誓部的骨盔', '血誓部的雪地靴', '血誓部的缠血绷带'];
const FANG = ['狼牙手串', '头狼的牙坠', '狼牙骨戒'];
type St = { buffs: { frenzy: { n: number } | null }; link: { all: number[] } | null; hero: { move: string | null }; epics: { drinker: { n: number; bursts: number; age: number } } };
const st = (page: Page): Promise<St> => page.evaluate(() => window.__game.state() as St);
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);

/** Wears `names` (and `weapon`) as 血刃 Lv40, the bar set, and puts down skeletons at (dx, dy) from the hero, standing still. */
async function setUp(page: Page, weapon: string, names: string[], at: [number, number][]): Promise<void> {
  await page.evaluate(([w, ns]) => {
    const G = window.__game, idx = (n: string) => G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    const gear: Record<string, number> = { weapon: idx(w as string) };
    for (const n of ns as string[]) gear[G.D.equipment[idx(n)].slot] = idx(n);
    G.branch('blood'); G.dojo.set({ lv: 40, gear }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['frenzy', 'bloodLink', 'drain', ...Array(11).fill(null)]);
  }, [weapon, names] as const);
  await placeFoes(page, at);
}
async function placeFoes(page: Page, at: [number, number][]): Promise<void> {
  await page.evaluate((n) => {
    const G = window.__game; G.dojo.clearFoes(); for (let j = 0; j < n; j++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 480; h.y = 222; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, at.length);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean; state: string }) => m.foe && !m.remove && m.state !== 'spawn').length)).toBe(at.length);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number; vy: number }, i: number) => { m.x = h.x + xs[i][0]; m.y = h.y + xs[i][1]; m.vx = 0; m.vy = 0; });
  }, at);
}
const idle = (page: Page) => expect.poll(async () => (await st(page)).hero.move, { timeout: 3000 }).toBeNull();

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 血誓部's three layers, 狼牙's three lines, 饿狼's three hands, 饮血者's ring`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&seed=135');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 暴走 ×3: three layers
    await setUp(page, '饿狼', [...OATH, ...FANG], [[50, 0], [90, -16], [130, 16], [170, 0]]);
    for (let i = 1; i <= 3; i++) {
      await pressSkill(page, 'frenzy', tap);
      await expect.poll(async () => (await st(page)).buffs.frenzy?.n ?? 0, { timeout: 3000 }).toBe(i);
      await idle(page);
    }
    // 鲜血链接: three lines to the nearest three (the roars dragged them in: spread them out again); a sip (each second) runs back along them
    await placeFoes(page, [[60, 0], [110, -22], [160, 22], [220, 0]]);
    await pressSkill(page, 'bloodLink', tap);
    await expect.poll(async () => (await st(page)).link?.all.length ?? 0, { timeout: 3000 }).toBe(3);
    await idle(page);
    const g0 = (await page.evaluate(() => window.__game.stats().gear['狼牙']?.n)) ?? 0;
    await expect.poll(async () => (await page.evaluate(() => window.__game.stats().gear['狼牙']?.n)) ?? 0, { timeout: 3000, intervals: [5] }).toBeGreaterThan(g0);
    await page.waitForTimeout(120); // the sip motes halfway back along the lines
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_135_frenzy_links.png` });
    await freeze(page, false);

    // 夺血 with 饿狼: three caught, three hands
    await placeFoes(page, [[14, 0], [24, 26], [34, -26]]); // spread over the box (twice as deep with 饿狼) so the three hands show apart
    await pressSkill(page, 'drain', tap);
    await expect.poll(async () => (await st(page)).hero.move, { timeout: 3000 }).toBe('drain');
    await page.waitForTimeout(350);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_135_wolf.png` });
    await freeze(page, false);
    // BACKLOG 142 (Q146): 饿狼's effect went off (caught two or more) with real keys; fullrun5 checks it again since BACKLOG 145
    expect((await page.evaluate(() => window.__game.stats().gear['饿狼']?.n)) ?? 0, '饿狼 went off').toBeGreaterThanOrEqual(1);
    await idle(page);

    // 夺血 with 饮血者: the mouthfuls and their 饮血 make rings of blood
    await setUp(page, '饮血者', [...OATH, ...FANG], [[20, 0], [60, 14], [-50, -10]]);
    await page.evaluate(() => { window.__game.hero.hp = window.__game.hero.maxHp * 0.5; });
    const b0 = (await st(page)).epics.drinker.bursts;
    await pressSkill(page, 'drain', tap);
    await expect.poll(() => page.evaluate((b) => { const d = (window.__game.state() as St).epics.drinker, ok = d.bursts > b && d.age >= 0.12; if (ok) window.__game.game.frozen = true; return ok; }, b0), { timeout: 4000, intervals: [5] }).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${name}_135_drinker.png` });
    await freeze(page, false);
    expect((await page.evaluate(() => window.__game.stats().gear['饮血者']?.n)) ?? 0).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

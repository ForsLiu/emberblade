import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 131 (SPEC M5 6., docs/ART.md 套装和史诗的特效): in the 修炼场, the whole 巡夜者 set worn: 坠星斩 lands, then the
// real key (the touch button on a phone) twice more: two white-gold rings grow along the floor and strike the skeletons;
// the whole 灰烬 set: 旋刃 walks with the ash under it, and when it ends the ash curls in, pulls the skeletons in front and
// one cut follows. The numbers are checked in tests/unit/sets131.test.ts; the screenshots are for looking at.

const foes = (page: Page): Promise<{ x: number; hp: number; maxHp: number; state: string }[]> => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).map((m: { x: number; hp: number; maxHp: number; state: string }) => ({ x: m.x, hp: m.hp, maxHp: m.maxHp, state: m.state })));
/** The kind of set move the hero is in ('stomp', 'finish'), its stomp number, or null. */
const setFx = (page: Page): Promise<{ kind: string; i?: number } | null> => page.evaluate(() => (window.__game.hero.move?.setFx ?? null) as { kind: string; i?: number } | null);

/** Wears the five pieces of `set` (sets.json id) and puts down skeletons at `dx` px from the hero, standing still. */
async function setUp(page: Page, set: string, dx: number[]): Promise<void> {
  await page.evaluate(([s, xs]) => {
    const G = window.__game, gear: Record<string, number> = {};
    G.D.equipment.forEach((q: { set?: string; slot: string }, i: number) => { if (q.set === s) gear[q.slot] = i; });
    G.dojo.set({ lv: 40, gear }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['rise', 'meteor', 'spin', 'arc', ...Array(10).fill(null)]);
    G.dojo.clearFoes(); for (let i = 0; i < (xs as number[]).length; i++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 520; h.face = 1; h.state = 'idle'; h.vx = 0;
  }, [set, dx] as const);
  await expect.poll(async () => { const f = await foes(page); return f.length === dx.length && f.every((m) => m.state !== 'spawn'); }).toBe(true);
  await page.evaluate((xs) => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
    fs.forEach((m: { x: number; y: number; vx: number }, i: number) => { m.x = h.x + xs[i]; m.y = h.y; m.vx = 0; });
  }, dx);
  expect((await page.evaluate(() => window.__game.state().sets))[set]).toEqual({ n: 5, on: 5 });
}
const freeze = (page: Page, on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 巡夜者 5 件's two rings, 灰烬 5 件's walk, pull and cut`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);

    // 巡夜者: 坠星斩, then two stomps
    await setUp(page, 'nightwatch', [60, 105, -100, 140]);
    await pressSkill(page, 'meteor', tap);
    await expect.poll(() => page.evaluate(() => window.__game.hero.slammed), { timeout: 3000, intervals: [20] }).toBe(true);
    // the second press straight after the first ring's picture (a stomp can be cancelled into the next from 0.24 s; the
    // window is 0.8 s from the landing, and the picture is taken with the game frozen)
    for (const i of [0, 1]) {
      await pressSkill(page, 'meteor', tap);
      await expect.poll(async () => (await setFx(page))?.i, { timeout: 2000, intervals: [10] }).toBe(i);
      // the ring starts 0.08 s into the stomp and grows for 0.2 s: freeze once it is well out (by game time, not a guess)
      await expect.poll(() => page.evaluate(() => { const h = window.__game.hero; if (h.mt >= 0.2) window.__game.game.frozen = true; return h.mt >= 0.2 || !h.move?.setFx; }), { timeout: 2000, intervals: [5] }).toBe(true);
      await freeze(page, true);
      await page.screenshot({ path: `${SHOTS}/${name}_131_ring${i + 1}.png` });
      await freeze(page, false);
    }
    await expect.poll(() => setFx(page), { timeout: 2000 }).toBeNull();
    // every skeleton within 150 px took a hit
    for (const f of await foes(page)) expect(f.hp).toBeLessThan(f.maxHp);

    // 灰烬: 旋刃 walking right (the ash under it), then once more standing: the pull and the cut
    await setUp(page, 'ash', [150, -90, 200]);
    if (!tap) await page.keyboard.down('ArrowRight');
    await pressSkill(page, 'spin', tap);
    await expect.poll(() => page.evaluate(() => window.__game.hero.mkey), { timeout: 2000, intervals: [10] }).toBe('spin');
    await page.waitForTimeout(500);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_131_ash_walk.png` });
    await freeze(page, false);
    if (!tap) await page.keyboard.up('ArrowRight');
    await expect.poll(async () => (await setFx(page))?.kind, { timeout: 3000, intervals: [10] }).toBe('finish');
    await expect.poll(() => setFx(page), { timeout: 2000 }).toBeNull();
    // standing: one 80 px behind (out of 旋刃's box, inside the pull's 90 px, BACKLOG 138), one 200 px in front (out of both)
    await setUp(page, 'ash', [-80, 200]);
    await pressSkill(page, 'spin', tap);
    await expect.poll(async () => (await setFx(page))?.kind, { timeout: 3000, intervals: [10] }).toBe('finish');
    await page.waitForTimeout(80);
    await freeze(page, true);
    await page.screenshot({ path: `${SHOTS}/${name}_131_ash_pull.png` });
    await freeze(page, false);
    await expect.poll(() => setFx(page), { timeout: 2000 }).toBeNull();
    const [behind, far] = await foes(page);
    expect(behind.hp).toBeLessThan(behind.maxHp); // pulled in front and cut
    expect(far.hp).toBe(far.maxHp);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

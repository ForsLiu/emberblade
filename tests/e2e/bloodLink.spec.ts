import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 94: 血刃's branch skills in the 修炼场 (学会全部技能 on, Lv 30), with the real keys (the touch buttons on a phone).
// 鲜血链接 ties the skeleton in front with a blood line; then 裂骨斩's HP cost sends 40 % of it down the line (a blood-red
// 转嫁 number over the skeleton's head). 断头台 on the skeleton under half its HP: the leap, the blood-red seam, the
// kill. The numbers are checked in tests/unit/bloodLink.test.ts; the screenshots are for looking at.

const st = (page: Page) => page.evaluate(() => { const G = window.__game, s = G.state(); return { move: s.hero.move, link: s.link, transfer: G.stats().ways.transfer }; });
const foe = (page: Page) => page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); return m ? { hp: m.hp, max: m.maxHp, dead: !!m.dead } : null; });
/** The hero `dx` px left of the skeleton, facing it, at full HP. */
const place = (page: Page, dx: number) => page.evaluate((d) => {
  const G = window.__game, h = G.hero, m = G.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove);
  h.x = m.x - d; h.y = m.y; h.face = 1; h.hp = h.maxHp;
}, dx);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 鲜血链接 and 断头台 in the 修炼场`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&learn=all&branch=blood');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30 }); G.dojo.set({ hero: { infMp: true, noCd: true } }); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.bar(); return b.includes('bloodLink') && b.includes('guillotine'); })).toBe(true);
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((m: { kind: string; state: string }) => m.kind === 'skeleton' && m.state !== 'spawn'))).toBe(true);
    await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); m.hp = m.maxHp = 100000; });
    // the training posts stand behind the hero (the link ties the nearest one in front)
    await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 30; });

    // 鲜血链接: the skeleton 120 px in front is tied
    await place(page, 120);
    await pressSkill(page, 'bloodLink', tap);
    await expect.poll(async () => (await st(page)).link).not.toBeNull();
    await expect.poll(async () => (await st(page)).move).toBeNull();
    // 裂骨斩 from out of its reach: only its HP cost, 40 % of it down the line onto the skeleton
    await place(page, 150);
    const t0 = (await st(page)).transfer, hp0 = (await foe(page))!.hp;
    await pressSkill(page, 'cleave', tap);
    await expect.poll(async () => (await st(page)).transfer).toBeGreaterThan(t0);
    expect((await foe(page))!.hp).toBeLessThan(hp0);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${name}_link_transfer.png` });
    await expect.poll(async () => (await st(page)).move).toBeNull();

    // 断头台 on the skeleton under half its HP: it falls; the line snaps
    await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); m.maxHp = 300; m.hp = 100; }); // under half; the 转嫁 from 断头台's HP cost (about 23) does not fell it, the slam does
    await place(page, 80);
    await pressSkill(page, 'guillotine', tap);
    await expect.poll(async () => (await st(page)).move, { intervals: [10] }).toBe('guillotine');
    await expect.poll(async () => (await foe(page))?.dead ?? true, { intervals: [10] }).toBe(true);
    expect(await page.evaluate(() => window.__game.stats().moves.guillotine?.dmg ?? 0)).toBeGreaterThan(0); // the slam felled it
    await expect.poll(() => page.evaluate(() => window.__game.hero.z), { intervals: [10] }).toBeLessThanOrEqual(0);
    await page.waitForTimeout(60); // landed: the blood-red seam in front
    await page.screenshot({ path: `${SHOTS}/${name}_guillotine.png` });
    await expect.poll(async () => (await st(page)).link).toBeNull();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

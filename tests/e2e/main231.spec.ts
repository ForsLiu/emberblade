import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, fastFights, openGame, press, SHOTS, VIEWPORTS } from './helpers';
import { lakeByHand } from './lakeHand';

// BACKLOG 231, 主线不会卡住 (docs/PILLARS.md 叙事清单): a hero so strong that every enemy falls to one hit, 维克多 before his
// first 处刑斩, so nobody ever interrupts him. From 审判庭地牢 by the real buttons, the 剑士 and the 枪手: 玛格's chains break as
// he falls (d8.mag, then d8.yield), 落星镇 has the 镜湖 button, 星阶's lock says where to go, the 镜湖 by hand, 星阶 opens and is
// beaten. And 黄铜大厅 beaten with the gate left half-way: 玛格 says who waits there, 出发 leads to it, chapter two opens.
type E = any;
const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')), CH3 = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const EQ = JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { cls?: string; slot: string; lv: number; tier: number }[], GUN = EQ.findIndex((q) => q.cls === 'gunner' && q.slot === 'weapon' && q.lv === 30);
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state());
const lockOf = (page: Page, i: number) => page.locator(`#dgList button[data-dg="${i}"]`).getAttribute('data-lock');
async function open(page: Page, save: object): Promise<void> {
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page); await press(page, '#tCont', false); await expect(page.locator('#ovTown')).toHaveClass(/show/);
}
/** Clears the dungeon the hero is in: every enemy one hit from falling, all the way through its rooms. */
async function rush(page: Page, seen?: () => Promise<void>): Promise<void> {
  await page.evaluate(() => { const G = window.__game, w = window as E; w.__weak = true; G.game.god = true; const f = (): void => { if (!w.__weak) return; for (const e of G.ents as E[]) if (e.kind !== 'prop' && e.hp > 1) e.hp = 1; requestAnimationFrame(f); }; f(); G.auto(true, { style: 'fast' }); });
  await seen?.();
  await expect.poll(async () => (await st(page)).mode, { timeout: 180_000, intervals: [200] }).toBe('result');
  await page.evaluate(() => { (window as E).__weak = false; window.__game.auto(false); window.__game.game.god = false; });
}

for (const [cls, branch] of [['swordsman', 'blood'], ['gunner', 'cannon']] as const) {
  test(`d: ${cls} — 维克多 beaten before he ever lifts his sword: 玛格 is free, the 镜湖 opens, on to 星阶`, async ({ browser }) => {
    test.setTimeout(400_000);
    const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, `${cls} `);
    const base = cls === 'gunner' ? { ...CH3, cls, bag: CH3.bag.map((b: object, i: number) => (i === CH3.worn.weapon ? { ...b, id: GUN } : b)) } : CH1;
    await open(page, { ...base, branch, cleared: 7, lv: 36, exp: 0, beat: false, over: false, finished: true, flags: { ...CH1.flags, awakened: false, seen: [], rescued: { hock: true, bruno: true, tilly: true, amy: true } } });
    await press(page, '#ovTown button[data-act="depart"]', false); expect(await lockOf(page, 8)).toBe('先救出玛格（审判庭地牢）'); await page.screenshot({ path: `${SHOTS}/231_${cls}_lock.png` }); await press(page, '#ovSelect button[data-act="town"]', false);

    await departTo(page, 7); await fastFights(page);
    await rush(page, async () => {
      // the step he falls: frozen, she is let go already
      await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, w = (): void => { if (G.game.boss?.dead) { G.game.frozen = true; done(); } else requestAnimationFrame(w); }; w(); }));
      expect(await page.evaluate(() => { const G = window.__game; return [!!G.save.flags.rescued.mag, Object.entries(G.stats().bossMoves as Record<string, { interrupts: number }>).filter(([k]) => k.startsWith('victor.')).reduce((n, [, m]) => n + m.interrupts, 0)]; })).toEqual([true, 0]);
      // at the usual speed until her line is up and the camera has gone over to her
      const both = page.evaluate(() => new Promise<string>((done, fail) => { const G = window.__game, t0 = performance.now(), w = (): void => {
        const m = (G.ents as E[]).find((e) => e.prop?.who === 'mag'), key = G.state().bubble?.key;
        if (key === 'd8.mag' && m && m.x - 12 >= G.game.camX && m.x + 12 <= G.game.camX + 480) { G.game.frozen = true; done(key); } else if (performance.now() - t0 > 8000) fail(new Error(`玛格 never in view as she speaks: ${key}, x ${m?.x}, camera ${G.game.camX}`)); else requestAnimationFrame(w); };
        G.auto(false); G.speed(1); G.game.frozen = false; w(); }));
      expect(await both).toBe('d8.mag'); await page.screenshot({ path: `${SHOTS}/231_${cls}_free.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
      await expect.poll(async () => (await st(page)).bubble?.key, { timeout: 8000 }).toBe('d8.yield'); await page.screenshot({ path: `${SHOTS}/231_${cls}_yield.png` });
      await page.evaluate(() => window.__game.auto(true, { style: 'fast' })); await fastFights(page);
    });
    await press(page, '#rNext', false); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#bLake')).toBeEnabled(); await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d8'); await page.screenshot({ path: `${SHOTS}/231_${cls}_town.png` });
    await press(page, '#ovTown button[data-act="depart"]', false); expect(await lockOf(page, 8)).toBe('先去落星镇的「镜湖」'); await press(page, '#ovSelect button[data-act="town"]', false);

    await press(page, '#bLake', false); await lakeByHand(page, `231_${cls}`, false, false); expect(await page.evaluate(() => window.__game.save.flags.awakened)).toBe(true);
    await departTo(page, 8); await fastFights(page); await rush(page); expect(await page.evaluate(() => window.__game.save.cleared)).toBe(9);
    expect(errors).toEqual([]); await ctx.close();
  });
}

test('d: the gate left half-way: 玛格 points there, 出发 leads to it again, then chapter two', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'gate ');
  await open(page, { ...CH1, finished: false, flags: { ...CH1.flags, invitation: null } });
  await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.gate'); await expect.poll(async () => (await st(page)).bubble?.key).toBe('town.gate'); await page.screenshot({ path: `${SHOTS}/231_gate_town.png` });
  await press(page, '#ovTown button[data-act="depart"]', false); await expect.poll(async () => !!(await st(page)).gate).toBe(true); await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/231_gate.png` });
  // shut in the middle of it: the same again, then to its end
  await page.reload(); await openGame(page); await press(page, '#tCont', false); await press(page, '#ovTown button[data-act="depart"]', false); await expect.poll(async () => !!(await st(page)).gate).toBe(true);
  await page.evaluate(() => { const G = window.__game, p = (G.ents as E[]).find((e) => e.prop?.kind === 'pole'); G.hero.x = p.x - 26; G.hero.y = p.y; G.hero.face = 1; });
  await expect.poll(async () => { await page.keyboard.press('x'); await page.waitForTimeout(300); return (await st(page)).gate?.choice ?? null; }, { timeout: 15_000 }).toBe('cut');
  for (let i = 0; i < 2; i++) { await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 }); await page.waitForTimeout(450); await press(page, '#ovStory', false); }
  await expect(page.locator('#ovTown')).toHaveClass(/show/); await press(page, '#ovTown button[data-act="depart"]', false); await expect(page.locator('#dgList button[data-dg="5"]')).toBeEnabled();
  expect(errors).toEqual([]); await ctx.close();
});

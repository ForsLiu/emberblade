import { test, expect } from '@playwright/test';
import { collectErrors, departTo, openGame } from './helpers';

// BACKLOG 74 (SPEC M3.5 验收 “旧存档迁移”, e2e): an M3 roster as it was stored before BACKLOG 61/63 (no level or EXP, the
// three old slots weapon / armor / trinket) loads into M3.5: character 1 (three first clears, 血刃, all three old slots
// worn, ten pieces with enhances) is Lv13 with EXP 0, the pieces sit in the right slots with the same bag indices and
// enhances, and the real 出发 button goes into 发条矿场 and the fight goes on; character 2 (five first clears) is Lv20.

const flags = (who: string[]) => ({ rescued: Object.fromEntries(who.map((w) => [w, true])), cage_broken: false, sat_down: false, invitation: null, seen: [] });
// bag ids 0–9: the M1–M3 ten (守灯人的旧剑, 巡夜者长剑, 星铁大剑, 流星雨, 补丁皮甲, 巡夜者斗篷, 晨曦卫士胸甲, 玛格的灯笼坠, 矿工的幸运币, 星屑戒指)
const BAG = Array.from({ length: 10 }, (_, i) => ({ id: i, lv: i === 1 ? 4 : i === 5 ? 2 : 0, fails: i === 1 ? 1 : 0 }));
const OLD3 = { gold: 900, bag: BAG, worn: { weapon: 1, armor: 5, trinket: 7 }, cleared: 3, best: '', mute: false, forgot: [], forgotLog: [], started: true, finished: false,
  name: '老星', cls: 'swordsman', branch: 'blood', flags: flags(['hock', 'bruno', 'tilly', 'harold']) };
const OLD5 = { ...OLD3, name: '老灯', bag: BAG.slice(0, 1), worn: { weapon: 0, armor: -1, trinket: -1 }, cleared: 5, finished: true, branch: 'rune',
  flags: flags(['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby']) };

test('an M3 roster moves to M3.5: Lv13 with the old slots placed, into 发条矿场; five clears are Lv20', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  await page.evaluate(([a, b]) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [a, b, null, null, null, null], at: [2, 1, 0, 0, 0, 0], last: 0, mute: false }));
  }, [OLD3, OLD5]);
  await openGame(page);
  await page.click('#tCont');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  const s = await page.evaluate(() => { const G = window.__game; return { lv: G.save.lv, exp: G.save.exp, worn: G.save.worn, bag: G.save.bag, name: G.save.name, branch: G.save.branch }; });
  expect([s.name, s.branch, s.lv, s.exp]).toEqual(['老星', 'blood', 13, 0]);
  // weapon → weapon, armor → top, trinket 玛格的灯笼坠 → necklace; every other slot empty
  expect(s.worn).toEqual({ weapon: 1, top: 5, bottom: -1, head: -1, shoes: -1, gloves: -1, bracelet: -1, necklace: 7, ring: -1 });
  expect(s.bag.map((b: { id: number; lv: number; fails: number }) => [b.id, b.lv, b.fails])).toEqual(BAG.map((b) => [b.id, b.lv, b.fails]));
  expect(await page.evaluate(() => window.__game.state().lv)).toBe(13);

  // 发条矿场 (Lv13) opens with the real buttons, and the fight goes on: the auto-fighter clears the first room
  await departTo(page, 3);
  expect(await page.evaluate(() => window.__game.state().dungeon)).toBe(3);
  await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
  await expect.poll(() => page.evaluate(() => window.__game.state().room), { timeout: 120_000, intervals: [500] }).toBeGreaterThanOrEqual(1);
  await page.evaluate(() => window.__game.auto(false));
  expect(await page.evaluate(() => window.__game.state().hero.dead)).toBe(false);

  // character 2 (five first clears): Lv20, through the real 选择角色 card
  await page.evaluate(() => window.__game.goto('town'));
  await page.click('#ovTown button[data-act="title"]');
  await page.click('#ovTitle button[data-act="new"]');
  await page.click('#rsCards [data-slot="1"] b');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  expect(await page.evaluate(() => [window.__game.save.name, window.__game.save.lv, window.__game.save.exp])).toEqual(['老灯', 20, 0]);
  expect(errors).toEqual([]);
});

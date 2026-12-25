import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, openGame, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 235, on the desktop: every choice says what it does. 换剑's and 换弹's panels: the mouse over each cell in turn, then each
// key held, and the info box is that cell's; let go, it is picked. Then the skill info, the 拜师 and 转职 cards, the class cards,
// 难度, 百星井 and the forge. The numbers: tests/unit/choice235.test.ts.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
type Cell = { id: string; x: number; y: number };
const tip = (page: Page) => page.locator('#skillTip');
const isOpen = (page: Page): Promise<boolean> => page.evaluate(() => window.__game.state().swapOpen);

for (const [branch, cls, skill, cells] of [
  ['saint', 'swordsman', 'swap', [['tachi', 'KeyA', '太刀', '暴击让敌人流血'], ['dual', 'KeyS', '双刀', '拔刀术：4 刀'], ['light', 'KeyD', '光剑', '当前生命 2% 的掉血'], ['great', 'KeyW', '巨剑', '三样都是重击']]],
  ['pistol', 'gunner', 'ammo', [['glue', 'ArrowLeft', '黏胶弹', '叠满 5 层'], ['burst', 'ArrowDown', '爆裂弹', '旁边的敌人挨 45%'], ['pierce', 'ArrowRight', '穿甲弹', '穿过一排敌人'], ['bounce', '', '跳弹', '弹向最近的另一个敌人'], ['fire', 'ArrowUp', '燃烧弹', '打中就灼烧']]],
] as const) {
  test(`${skill}: each cell pointed at says what it does, by mouse and by key`, async ({ page }) => {
    const errors = collectErrors(page); await page.setViewportSize(VIEWPORTS.desktop);
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
    await page.evaluate(([c, b]) => { const G = window.__game; G.cls(c); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); const h = G.hero; h.x = 240; h.y = 224; h.face = 1; }, [cls, branch] as const);
    await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.mouse.move(5, 700);
    const at = async (id: string): Promise<{ x: number; y: number }> => page.evaluate((k) => { const c = (window.__game.swapCells() as Cell[]).find((q) => q.id === k)!; return { x: c.x, y: c.y }; }, id);
    await pressSkill(page, skill, false); await expect.poll(() => isOpen(page)).toBe(true);
    await expect(tip(page)).toContainText(skill === 'swap' ? '巨剑（手里这把）' : '燃烧弹（现在装着）'); // nothing pointed at: what is in hand
    for (const [id, , name, words] of cells) {
      const p = await at(id); await page.mouse.move(p.x + 3, p.y); await page.mouse.move(p.x, p.y);
      await expect(tip(page).locator('b')).toContainText(name); await expect(tip(page)).toContainText(words); await expect(tip(page)).not.toContainText('{');
      await page.screenshot({ path: `${SHOTS}/235-${skill}-${id}.png` });
    }
    await page.waitForTimeout(1500); expect(await isOpen(page), 'it waits while the mouse is on a cell').toBe(true);
    const box = (await tip(page).boundingBox())!; expect(box.y + box.height).toBeLessThanOrEqual(720); const mid = await at(cells[0][0]); expect(box.x).toBeGreaterThan(mid.x + 20);
    await page.mouse.move(5, 700); await expect.poll(() => isOpen(page)).toBe(false); await expect(tip(page)).toBeHidden(); // off the cells it shuts by itself, nothing picked
    for (const [id, key, name, words] of cells) {
      const now = (): Promise<string> => page.evaluate(() => { const s = window.__game.state(); return s.weapon ?? s.ammo; }), was = await now();
      const code = key || await page.evaluate((k) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(k)][0] as string; }, skill);
      await page.waitForFunction((k) => { const h = window.__game.hero; return !h.move && (h.cds[k] ?? 0) === 0; }, skill); // the last pick's cooldown is off (the 修炼场 clears it on the next step)
      await pressSkill(page, skill, false); await expect.poll(() => isOpen(page)).toBe(true);
      await page.keyboard.down(code); await expect(tip(page).locator('b')).toContainText(name); await expect(tip(page)).toContainText(words); expect(await now()).toBe(was);
      await page.keyboard.up(code); await expect.poll(now).toBe(id); expect(await isOpen(page)).toBe(false);
    }
    await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover(`#skList [data-row="${skill}"] .tipName`);
    await expect(tip(page).locator('.opts > div')).toHaveCount(cells.length); await page.screenshot({ path: `${SHOTS}/235-${skill}-skill.png` });
    const t = (await tip(page).boundingBox())!; expect(t.y).toBeGreaterThanOrEqual(0); expect(t.y + t.height, 'all of it on the screen').toBeLessThanOrEqual(720);
    if (skill === 'ammo') { // every piece, 残光 and the 觉醒 that says something under a kind, all at once: still all of it on the screen
      await page.keyboard.press('KeyK'); await page.evaluate(() => {
        const G = window.__game, S = G.save, wear = (want: (q: { set?: string; fx?: string }) => boolean): void => { (G.D.equipment as { set?: string; fx?: string; slot: string }[]).forEach((q, id) => { if (want(q)) { S.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); S.worn[q.slot] = S.bag.length - 1; } }); };
        wear((q) => q.set === 'frontier'); wear((q) => q.set === 'gambler'); wear((q) => q.fx === 'comeBack'); G.dojo.set({ hero: { infMp: true, noCd: true } });
      });
      await pressSkill(page, 'twinChamber', false); await expect.poll(() => page.evaluate(() => !!window.__game.state().awake)).toBe(true); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
      await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="ammo"] .tipName'); for (const w of ['荒野：', '赌徒：', '回头客：', '双弹舱：']) await expect(tip(page)).toContainText(w);
      const f = (await tip(page).boundingBox())!; await page.screenshot({ path: `${SHOTS}/235-ammo-full.png` }); expect(f.y + f.height).toBeLessThanOrEqual(690); // (满膛 adds a line more, down the well)
    }
    expect(errors).toEqual([]);
  });
}

test('the class cards, 转职, 难度, 百星井 and the forge say what a choice changes', async ({ page }) => {
  const errors = collectErrors(page); await page.setViewportSize(VIEWPORTS.desktop);
  await page.goto('./'); await page.evaluate((s) => localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })), FIXTURE);
  await openGame(page, '?dev'); await page.click('#ovTitle [data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName [data-act="nameOk"]');
  await expect(page.locator('#clsCards [data-cls="gunner"]')).toContainText('能拜师：重炮手、发条师、双枪客'); await expect(page.locator('#clsCards [data-cls="swordsman"]')).toContainText('开局会：'); await page.screenshot({ path: `${SHOTS}/235-class.png` });
  await openGame(page, '?dev'); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.click('#ovTown [data-act="depart"]'); await expect(page.locator('#dgFx')).toBeVisible();
  for (const [d, words] of [['normal', '怪物和金币照常。'], ['adventure', '生命 ×1.8'], ['king', '怪物出招的间隔短 25%。']] as const) { await page.click(`#dgTabs [data-diff="${d}"]`); await expect(page.locator('#dgFx')).toContainText(words); }
  expect(await page.locator('#ovSelect .panel').evaluate((e) => e.scrollHeight - e.clientHeight), 'nothing to scroll').toBeLessThanOrEqual(1);
  await page.screenshot({ path: `${SHOTS}/235-diff.png` }); await page.click('#ovSelect [data-act="town"]');
  await page.click('#ovTown [data-act="change"]'); await expect(page.locator('#chCards [data-branch="saint"] .fxLine')).toHaveText('连着放不同的技能，每层伤害 +8%。'); await expect(page.locator('#chCards [data-branch="blood"] .fxLine')).toHaveText(/生命低于一半，伤害 \+\d+%，低于四分之一 \+\d+%。/);
  await page.screenshot({ path: `${SHOTS}/235-change.png` }); await page.click('#ovChange [data-act="town"]');
  await page.click('#bWell'); await expect(page.locator('.wlRow[data-mode="abyss"]')).toBeVisible(); await page.screenshot({ path: `${SHOTS}/235-well.png` }); await page.click('#ovWell [data-act="town"]');
  await page.evaluate(() => { const S = window.__game.save; S.gold = 1e6; S.bag[S.worn.weapon].lv = 3; }); await page.click('#bForgePanel'); await expect(page.locator('#fGain')).toHaveText(/^成功：物理攻击 \d+ → \d+。不成，等级不掉，下次更容易。$/); await page.screenshot({ path: `${SHOTS}/235-forge.png` });
  expect(errors).toEqual([]);
});

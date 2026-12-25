import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 236, on the desktop: the mouse over a status of the hero's on the HUD says what it is, in the skill info's place; off it, the
// box goes. Every status on is drawn with a box of its own (none that is on is missed). The words and numbers: tests/unit/status236.test.ts.
type Mark = { id: string; who?: string; x: number; y: number; w: number; h: number };
const tip = (page: Page) => page.locator('#skillTip');
const ids = (l: { id: string }[]): string[] => l.map((s) => s.id).sort();
const marks = (page: Page): Promise<Mark[]> => page.evaluate(() => window.__game.hudStates as Mark[]);
async function dojo(page: Page, cls: string, branch: string): Promise<void> {
  await page.setViewportSize(VIEWPORTS.desktop); await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(([c, b]) => { const G = window.__game; G.cls(c); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); const h = G.hero; h.x = 240; h.y = 224; h.face = 1; }, [cls, branch] as const);
}
/** Wears the pieces of these sets and 史诗 (the last one for a slot stays). */
const wear = (page: Page, sets: string[], fx: string): Promise<void> => page.evaluate(([l, e]) => {
  const G = window.__game, S = G.save; (G.D.equipment as { set?: string; fx?: string; slot: string }[]).forEach((q, id) => { if ((q.set && l.includes(q.set)) || q.fx === e) { S.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); S.worn[q.slot] = S.bag.length - 1; } });
}, [sets, fx] as const);
const cast = async (page: Page, k: string): Promise<void> => {
  await page.waitForFunction((q) => { const h = window.__game.hero; return h.state === 'idle' && !((h.cds[q] ?? 0) > 0); }, k); const n = await page.evaluate(() => window.__game.hero.cast);
  await pressSkill(page, k, false); await page.waitForFunction((c) => { const h = window.__game.hero; return h.cast > c && h.state === 'idle'; }, n); // it did start, then ended
};
/** The mouse over the middle of mark `id`: its box, at the top right. */
async function over(page: Page, id: string, words: string[], shot?: string): Promise<void> {
  const m = (await marks(page)).find((s) => s.id === id)!; expect(m, id).toBeTruthy();
  await page.mouse.move(m.x + m.w / 2, m.y + m.h / 2); await expect.poll(() => page.evaluate(() => window.__game.tip.st?.id)).toBe(id);
  for (const w of words) await expect(tip(page)).toContainText(w); await expect(tip(page)).not.toContainText('{');
  const b = (await tip(page).boundingBox())!; expect(b.y + b.height, id).toBeLessThanOrEqual(720); expect(b.x, `${id}: clear of the HUD's rows`).toBeGreaterThan(m.x + m.w);
  if (shot) await page.screenshot({ path: `${SHOTS}/236-${shot}.png` });
}

for (const [branch, cls, sets, fx, casts, want] of [
  ['blood', 'swordsman', ['bloodOath', 'wolfFang'], 'bloodDrinker', ['frenzy', 'frenzy', 'bloodStar'], { rage: ['血怒', '生命低于 50%'], frenzy: ['暴走', '叠了 2 层'], awake: ['血星', '再按一次'], armor: ['血誓部', '5 件：'], acc: ['狼牙'], epic: ['身边炸开血浪'] }],
  ['rune', 'swordsman', ['gravekeeper'], 'sleepless', ['iceCircle', 'fireCircle', 'possess', 'iceCircle', 'plagueCircle'], { circles: ['场上 2 个'], ice: ['受到的伤害 -'], fire: ['攻击速度 +'], armor: ['守墓人'], epic: ['亡灵骑士'] }],
  ['saint', 'swordsman', ['academy', 'whiteCrown'], 'swordCase', ['draw', 'slash', 'draw', 'slash'], { chain: ['连斩心得', '技能伤害 +'], weapon: ['巨剑（手里这把）', '拔刀术：'], armor: ['剑术院'], acc: ['白冠'], epic: ['飞剑'] }],
  ['cannon', 'gunner', ['siege'], 'pentThunder', [], { mag: ['弹巢', '一共 6 发'], heat: ['过热', '满了是 100'], armor: ['攻城营'], epic: ['炮膛'] }],
  ['clock', 'gunner', ['clockwork', 'keyring'], 'clockHeart', ['turret', 'bees'], { mag: ['弹巢'], machines: ['机械', '机械的伤害 +'], armor: ['发条工坊'] }],
  ['pistol', 'gunner', ['frontier', 'gambler'], 'comeBack', ['twinChamber'], { mag: ['一共 12 发'], ammo: ['燃烧弹（现在装着）'], awake: ['双弹舱', '觉醒还剩'], acc: ['赌徒'], armor: ['荒野'] }],
] as const) {
  test(`${branch}: the mouse over each status on the HUD says what it is`, async ({ page }) => {
    const errors = collectErrors(page); await dojo(page, cls, branch); await wear(page, [...sets], fx); await page.mouse.move(5, 700);
    if (branch === 'blood') await page.evaluate(() => { const h = window.__game.hero; h.hp = h.maxHp * 0.4; });
    for (const k of casts) await cast(page, k);
    if (branch === 'cannon') await page.evaluate(() => { window.__game.heat(60); });
    await expect.poll(() => page.evaluate(() => { const G = window.__game, l = (q: { id: string }[]): string => q.map((s) => s.id).sort().join(); return l(G.statusesOn()) === l(G.hudStates); }), 'every status on has its place on the HUD, and nothing else does').toBe(true);
    expect(ids(await marks(page))).toEqual(expect.arrayContaining(Object.keys(want)));
    for (const [id, words] of Object.entries(want)) await over(page, id, words as string[], `${branch}-${id}`);
    await page.mouse.move(5, 700); await expect(tip(page)).toBeHidden(); expect(await page.evaluate(() => window.__game.tip.st)).toBeNull();
    expect(errors).toEqual([]);
  });
}

test('cannon: fired until it overheats, the bar says how long it is locked, and lets go of it after', async ({ page }) => {
  const errors = collectErrors(page); await dojo(page, 'gunner', 'cannon'); await page.evaluate(() => { window.__game.heat(95); });
  await pressSkill(page, 'bigShot', false); await expect.poll(() => page.evaluate(() => window.__game.state().heat.lock)).toBeGreaterThan(0);
  await over(page, 'heat', ['过热了：重火器锁住，还剩', '锁住时，热量不加伤害。'], 'cannon-locked');
  await expect(tip(page)).toContainText('满了是 100：伤害 +0%'); expect(errors).toEqual([]); // the box follows it
});

test('down the well, each 残光 taken says what it does', async ({ page }) => {
  const errors = collectErrors(page); await page.setViewportSize(VIEWPORTS.desktop); await page.goto('./?dev'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { started: true, cleared: 11, lv: 40, branch: 'saint' }); G.well({ mode: 'rogue', seed: 7 }); for (const id of ['starTail', 'shatter', 'beads']) G.boon(id); });
  await expect.poll(async () => (await marks(page)).filter((s) => s.id === 'boon').map((s) => s.who)).toEqual(['starTail', 'shatter', 'beads']);
  for (const m of (await marks(page)).filter((s) => s.id === 'boon')) {
    await page.mouse.move(m.x + m.w / 2, m.y + m.h / 2); await expect.poll(() => page.evaluate(() => window.__game.tip.st?.who)).toBe(m.who);
    await expect(tip(page).locator('b')).toHaveText(await page.evaluate((k) => window.__game.D.well.boons[k].name, m.who!)); await expect(tip(page)).toContainText('出井就散。');
  }
  await page.screenshot({ path: `${SHOTS}/236-boon.png` }); expect(errors).toEqual([]);
});

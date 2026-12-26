import { test, expect, type Page } from '@playwright/test';
import { pressSkill, SHOTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 242: what changed to look at, frame by frame in the 修炼场 (`242_<who>_<action>.png`), by the real keys: 散弹's fire, 滞空射击's cape,
// a charge broken off, 总装巨像's key, 双弹舱's lit keys, 流光连斩, 轮斩, 坠星斩, 灰烬 5 件's last cut; and the 觉醒 skill infos, whole on the screen.
async function ready(page: Page, branch: string, bar: string[]): Promise<void> {
  await page.evaluate(({ branch, bar }) => { const G = window.__game, cls = ['cannon', 'clock', 'pistol'].includes(branch) ? 'gunner' : 'swordsman'; if (G.cls() !== cls) G.cls(cls); G.branch(branch); G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); G.awaken(); G.bar([...bar, ...Array(14 - bar.length).fill(null)]); }, { branch, bar });
}
const cast = (k: string, n: number, more: Partial<Act> = {}): Act => ({ name: k, n, has: [k], keys: (p) => pressSkill(p, k, false), ...more });
const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (n) => { const g = window.__game.game; g.stepN = n; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const keyOf = (p: Page, k: string): Promise<string> => p.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k);

test('d: 枪手: 散弹, 滞空射击, a charge broken off, the lit keys, the giant', async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'pistol', ['scatter', 'hover', 'deadeye', 'ammo', 'twinChamber', 'gunDance', 'kick']);
  await strip(page, 'pistol', cast('scatter', 20, { every: 1 }), 242); await strip(page, 'pistol', cast('hover', 60), 242);
  const c = await keyOf(page, 'deadeye');
  await strip(page, 'pistol', { name: 'aim', n: 10, has: ['charge'], keys: hold(c), up: c }, 242); await strip(page, 'pistol', { name: 'broken', n: 30, has: ['roll'], keys: async (p) => { await p.keyboard.down(c); await steps(p, 20); await tap('KeyC')(p); }, up: c }, 242);
  await pressSkill(page, 'twinChamber', false); await page.waitForTimeout(1200); await pressSkill(page, 'ammo', false); await page.waitForTimeout(150); await page.keyboard.press('KeyS'); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/242_pistol_lit.png` });
  await ready(page, 'clock', ['muster', 'turret', 'bees', 'ironGuard', 'kick']); for (const k of ['turret', 'bees', 'ironGuard', 'muster']) { await pressSkill(page, k, false); await page.waitForTimeout(900); }
  await pressSkill(page, 'muster', false); await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/242_clock_giant.png` }); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/242_clock_giant2.png` });
  expect(errors).toEqual([]); await page.context().close();
});

test('d: the skill infos with the new lines, whole on the screen', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''), rows = { cannon: { exosuit: '重火器的冷却只剩 60%。', starCannon: '蓄到一半以上，才算重击。' }, clock: { muster: '齐射、超载的冷却只剩 35%。' }, pistol: { twinChamber: '换弹后的第一个枪术，冷却只剩 40%。', deadeye: '后跳、翻滚能断掉瞄准。' } };
  for (const [b, l] of Object.entries(rows)) for (const [k, line] of Object.entries(l)) {
    await ready(page, b, [k]); await page.waitForFunction((k) => !!window.__game.keyRects[k], k); const r = await page.evaluate((k) => window.__game.keyRects[k], k); await page.mouse.move(5, 5); await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2); const tip = page.locator('#skillTip'); await expect(tip).toContainText(line);
    const box = (await tip.boundingBox())!; expect(box.y, k).toBeGreaterThanOrEqual(0); expect(box.y + box.height, k).toBeLessThanOrEqual(720); await page.screenshot({ path: `${SHOTS}/242_tip_${k}.png` });
  }
  expect(errors).toEqual([]); await page.context().close();
});

test('d: 剑士: 流光连斩, 轮斩, 坠星斩, 灰烬 5 件', async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'saint', ['flurry', 'wheel', 'meteor']); await page.evaluate(() => window.__game.swap('dual')); await strip(page, 'saint', cast('flurry', 60), 242); await strip(page, 'saint', cast('wheel', 80), 242); await strip(page, 'saint', cast('meteor', 44), 242);
  await ready(page, 'blood', ['spin']); await page.evaluate(() => { const G = window.__game, gear: Record<string, number> = {}; G.D.equipment.forEach((q: { set?: string; slot: string }, i: number) => { if (q.set === 'ash') gear[q.slot] = i; }); G.dojo.set({ gear }); });
  await strip(page, 'set', cast('spin', 40, { name: 'ashes', keys: async (p) => { await pressSkill(p, 'spin', false); await steps(p, 70); } }), 242);
  expect(errors).toEqual([]); await page.context().close();
});

import { test, expect, type Page } from '@playwright/test';
import { pressSkill } from './helpers';
import { hold, strip, yard, type Act } from './strips';

// BACKLOG 239: every skill of the 剑士 on its new 动作卡 frame by frame in the 修炼场 (`239_<who>_<skill>.png`), by its real key
// on the skill bar: the common ones before 转职 and as each branch does them, the six basic ones, 血刃's, 血星 and its 解放. The pictures are for people; what the poses must keep to
// is tests/draw/sword239.test.ts.
/** Every skill known, no cooldown, and these on the bar. */
async function ready(page: Page, branch: string | null, bar: string[]): Promise<void> {
  await page.evaluate(({ branch, bar }) => { const G = window.__game; G.branch(branch); G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); G.bar([...bar, ...Array(14 - bar.length).fill(null)]); }, { branch, bar });
}
const cast = (k: string, n: number, more: Partial<Act> = {}): Act => ({ name: k, n, has: [k], keys: (p) => pressSkill(p, k, false), ...more });
const COMMON = [cast('rise', 34), cast('meteor', 56), cast('spin', 84), cast('arc', 28)];
const BASIC = [cast('cleave', 40), cast('iceCircle', 28), cast('fireCircle', 28), cast('drain', 24, { name: 'drainMiss' }), cast('slash', 24)];
const BLOOD = [cast('frenzy', 40), cast('bloodRush', 30), cast('bloodLink', 30), cast('guillotine', 52)];
/** A skeleton that does nothing, `x` px along the hero's row. */
async function still(page: Page, x: number): Promise<void> {
  await page.evaluate(() => { window.__game.dojo.spawn('skeleton', { act: false }); }); await page.waitForFunction(() => window.__game.ents.some((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn'));
  await page.evaluate((to) => { for (const m of window.__game.ents) if (m.foe) Object.assign(m, { x: to, y: 224, vx: 0, hp: 1e7, maxHp: 1e7 }); }, x);
}
const keyOf = (p: Page, k: string): Promise<string> => p.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k);
/** `k` held for `n` steps, then let go. */
async function held(page: Page, who: string, k: string, n: number, state: string, name: string): Promise<void> { const code = await keyOf(page, k); await strip(page, who, { name, n, has: [state], keys: hold(code), up: code }, 239); }

test("d: the 剑士's common and basic skills frame by frame", async ({ browser }) => {
  const { page, errors } = await yard(browser, '');
  await ready(page, null, ['rise', 'meteor', 'spin', 'arc', 'cleave', 'iceCircle', 'fireCircle', 'drain', 'slash', 'draw', 'guard']); for (const a of [...COMMON, ...BASIC]) await strip(page, 'sword', a, 239);
  await held(page, 'sword', 'guard', 24, 'guard', 'guard'); await held(page, 'sword', 'draw', 70, 'charge', 'charge');
  await strip(page, 'sword', cast('draw', 34, { keys: async (p) => { const c = await keyOf(p, 'draw'); await p.keyboard.down(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 40; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.up(c); } }), 239);
  // 夺血 with somebody to hold
  await still(page, 268); await strip(page, 'sword', cast('drain', 80), 239);
  expect(errors).toEqual([]); await page.context().close();
});
test("d: 血刃's skills frame by frame, 血星 and 血星坠", async ({ browser }) => {
  const { page, errors } = await yard(browser, '');
  await page.evaluate(() => { window.__game.branch('blood'); window.__game.awaken(); });
  await ready(page, 'blood', ['frenzy', 'bloodRush', 'bloodLink', 'guillotine', 'bloodStar', 'cleave', 'rise', 'meteor', 'spin']);
  for (const a of [cast('cleave', 40), BLOOD[0], BLOOD[1], BLOOD[3], COMMON[0], COMMON[1], COMMON[2]]) await strip(page, 'blood', a, 239);
  await still(page, 320); await strip(page, 'blood', BLOOD[2], 239);
  await strip(page, 'blood', cast('bloodStar', 42), 239); await strip(page, 'blood', cast('bloodStar', 90, { name: 'starFall' }), 239);
  expect(errors).toEqual([]); await page.context().close();
});
test("d: the common skills as 灵阵师 and 剑圣 do them", async ({ browser }) => {
  const { page, errors } = await yard(browser, '');
  for (const b of ['rune', 'saint']) { await ready(page, b, ['rise', 'meteor', 'spin', 'arc', 'iceCircle', 'slash']); for (const a of [...COMMON, b === 'rune' ? BASIC[1] : BASIC[4]]) await strip(page, b, a, 239); }
  expect(errors).toEqual([]); await page.context().close();
});

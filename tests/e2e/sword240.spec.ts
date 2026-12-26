import { test, expect, type Page } from '@playwright/test';
import { pressSkill } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 240: 灵阵师's and 剑圣's skills, their 觉醒 and 解放, the four weapons and the moves the sets add on their 动作卡,
// frame by frame in the 修炼场 (`240_<who>_<action>.png`), by the real keys. The pictures are for people; what the poses must
// keep to is tests/draw/sword240.test.ts.
async function ready(page: Page, branch: string, bar: string[]): Promise<void> {
  await page.evaluate(({ branch, bar }) => { const G = window.__game; G.branch(branch); G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); G.awaken(); G.bar([...bar, ...Array(14 - bar.length).fill(null)]); }, { branch, bar });
}
const cast = (k: string, n: number, more: Partial<Act> = {}): Act => ({ name: k, n, has: [k], keys: (p) => pressSkill(p, k, false), ...more });
const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (n) => { const g = window.__game.game; g.stepN = n; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const keyOf = (p: Page, k: string): Promise<string> => p.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k);
/** Three 普攻 one out of the other. */
const chain = (n: number): Act => ({ name: 'atk', n, has: ['atk1'], keys: hold('KeyX'), up: 'KeyX' });

test("d: 灵阵师's skills frame by frame, 统领降临 and 全军冲锋", async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'rune', ['iceCircle', 'possess', 'requiem', 'deathKnight', 'plagueCircle', 'commander']);
  await strip(page, 'rune', cast('iceCircle', 28), 240);
  for (const a of [cast('possess', 24), cast('plagueCircle', 28), cast('requiem', 40), cast('deathKnight', 40), cast('commander', 42), cast('commander', 54, { name: 'lordCharge' })]) await strip(page, 'rune', a, 240);
  expect(errors).toEqual([]); await page.context().close();
});
test("d: 剑圣's skills frame by frame, 剑域 and 万剑齐发", async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'saint', ['rift', 'flurry', 'wheel', 'swordField', 'swap', 'guard']); await page.evaluate(() => window.__game.swap('tachi'));
  for (const a of [cast('rift', 46), cast('flurry', 72), cast('wheel', 112), cast('swordField', 42), cast('swordField', 66, { name: 'swordRain' })]) await strip(page, 'saint', a, 240);
  await page.evaluate(() => window.__game.swap('great')); await page.waitForTimeout(400);
  await strip(page, 'saint', { name: 'swap', n: 30, has: ['idle'], keys: async (p) => { await pressSkill(p, 'swap', false); await steps(p, 6); await p.keyboard.press('KeyS'); } }, 240);
  expect(errors).toEqual([]); await page.context().close();
});
for (const w of ['great', 'tachi', 'dual', 'light'] as const) test(`d: ${w}: standing, 普攻, 冲刺斩, 拔刀术, 剑气斩, and the moves every weapon shares`, async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'saint', ['draw', 'slash', 'guard', 'rise', 'meteor', 'spin']); await page.evaluate((w) => window.__game.swap(w), w);
  await strip(page, w, { name: 'idle', n: 8, has: ['idle'] }, 240); await strip(page, w, chain(80), 240);
  await strip(page, w, { name: 'dash', n: 34, has: ['dash'], keys: async (p) => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); await steps(p, 12); await p.keyboard.press('KeyX'); }, up: 'ArrowRight' }, 240);
  await strip(page, w, cast('slash', 40), 240);
  const c = await keyOf(page, 'draw'); await strip(page, w, { name: 'charge', n: 20, has: ['charge'], keys: hold(c), up: c }, 240);
  await strip(page, w, { name: 'draw', n: 44, has: ['draw'], keys: async (p) => { await p.keyboard.down(c); await steps(p, 40); await p.keyboard.up(c); } }, 240);
  for (const a of [cast('rise', 24), cast('meteor', 44), cast('spin', 40), { name: 'air', n: 30, has: ['air'], set: { state: 'jump', z: 40, vz: 150 }, keys: tap('KeyX') }]) await strip(page, w, a, 240);
  await strip(page, w, { name: 'guard', n: 14, has: ['guard'], keys: hold(await keyOf(page, 'guard')), up: await keyOf(page, 'guard') }, 240);
  expect(errors).toEqual([]); await page.context().close();
});
test('d: the three moves the sets add', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''), bar = ['meteor', 'spin', 'draw'];
  const wear = (branch: string, set: string): Promise<void> => page.evaluate(({ branch, set }) => {
    const G = window.__game, gear: Record<string, number> = {}; G.D.equipment.forEach((q: { set?: string; slot: string }, i: number) => { if (q.set === set) gear[q.slot] = i; }); G.branch(branch); G.dojo.set({ gear });
  }, { branch, set });
  await ready(page, 'blood', bar); await wear('blood', 'nightwatch');
  await strip(page, 'set', cast('meteor', 70, { name: 'stomp', keys: async (p) => { await pressSkill(p, 'meteor', false); await steps(p, 46); await pressSkill(p, 'meteor', false); await steps(p, 16); await pressSkill(p, 'meteor', false); } }), 240);
  await wear('blood', 'ash'); await strip(page, 'set', cast('spin', 36, { name: 'finish', keys: async (p) => { await pressSkill(p, 'spin', false); await steps(p, 76); } }), 240);
  await ready(page, 'saint', bar); await wear('saint', 'academy'); const c = await keyOf(page, 'draw');
  for (const w of ['great', 'dual']) {
    await page.evaluate((w) => window.__game.swap(w), w);
    await strip(page, `set_${w}`, cast('draw', 40, { name: 'back', keys: async (p) => { await p.keyboard.down(c); await steps(p, 60); await p.keyboard.up(c); await steps(p, 24); await p.keyboard.press(c); } }), 240);
  }
  expect(errors).toEqual([]); await page.context().close();
});

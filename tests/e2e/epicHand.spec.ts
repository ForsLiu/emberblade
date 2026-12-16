import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 130 (docs/ART.md 剑士的史诗武器 “拿在手里”): in the 修炼场 each of the ten 史诗 is worn and drawn in the hero's
// hand, one close-up each (`d_130_hand_{fx}.png`); 剑圣 also with the 太刀 and the 光剑 in hand (the blade in the 史诗's
// colour). A branch's own 史诗 is tried by that branch, the others by a hero who has not changed class.
const EPICS: [string, string | null][] = [
  ['流星雨', null], ['雷鸣', null], ['回旋', null], ['破绽', null],
  ['饮血者', 'blood'], ['饿狼', 'blood'], ['镇魂', 'rune'], ['不眠', 'rune'], ['千刃', 'saint'], ['剑匣', 'saint'],
];

/** A close-up of the hero (CSS px box round them), the game frozen. */
async function closeUp(page: Page, path: string): Promise<void> {
  const box = await page.evaluate(() => {
    const G = window.__game, h = G.hero, v = G.view;
    const x = v.left + (h.x - Math.round(G.game.camX) - v.x0) * v.css, y = v.topPx + (h.y - h.z - 22) * v.css;
    return { x: Math.max(0, x - 70 * v.css), y: Math.max(0, y - 45 * v.css), width: 140 * v.css, height: 80 * v.css };
  });
  await page.screenshot({ path, clip: box });
}

test('d: 修炼场 — the ten 史诗 in the hero\'s hand; 剑圣\'s 太刀 and 光剑 in a 史诗\'s colour', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  const wear = (name: string, branch: string | null) => page.evaluate(([n, b]) => {
    const G = window.__game; G.branch(b); G.game.frozen = false;
    const id = G.D.equipment.findIndex((q: { name: string }) => q.name === n);
    G.dojo.set({ lv: 40, gear: { weapon: id } });
    const h = G.hero; h.x = 300; h.face = 1; h.state = 'idle'; h.vx = 0;
    const b2 = G.save.bag[G.save.worn.weapon]; return G.D.equipment[b2.id].name as string;
  }, [name, branch] as const);
  for (const [name, branch] of EPICS) {
    expect(await wear(name, branch)).toBe(name);
    await page.waitForTimeout(150);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    const fx = await page.evaluate((n) => window.__game.D.equipment.find((q: { name: string }) => q.name === n).fx as string, name);
    await closeUp(page, `${SHOTS}/d_130_hand_${fx}.png`);
  }
  // 剑圣: the 太刀 and the 光剑 with his own 千刃 and 剑匣 (ivory blades), and with 流星雨 (deep indigo) and 饮血者 (wine red, worn
  // by 剑圣 for its look only) so the blade colour plainly changes (the weapon's own shape, the 史诗's blade colour and light)
  for (const [name, w] of [['千刃', 'tachi'], ['剑匣', 'light'], ['流星雨', 'tachi'], ['饮血者', 'light']] as const) {
    await wear(name, 'saint');
    await page.evaluate((x) => { window.__game.swap(x); }, w);
    expect((await page.evaluate(() => window.__game.state())).weapon).toBe(w);
    await page.waitForTimeout(150);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await closeUp(page, `${SHOTS}/d_130_hand_saint_${w}_${name}.png`);
  }
  // a 神器 on the floor: its thin pink pillar once landed (SPEC M5 验收)
  await page.evaluate(() => {
    const G = window.__game; G.game.frozen = false; G.hero.x = 200;
    const id = G.D.equipment.findIndex((q: { tier: number; branch?: string }) => q.tier === 3 && !q.branch);
    G.items.push({ isItem: true, k: 'eq', v: id, x: 420, y: G.hero.y, z: 20, vx: 0, vy: 0, vz: 0, t: 0, w: 6, batch: 1 });
  });
  await expect.poll(async () => (await page.evaluate(() => window.__game.state().pillars)).map((p: { tier: number }) => p.tier)).toEqual([3]);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.screenshot({ path: `${SHOTS}/d_130_set_pillar.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  expect(errors).toEqual([]);
  await ctx.close();
});

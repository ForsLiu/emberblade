import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 281b: the 刺客 with no 师父 picked in the 修炼场 (?dev) by the real list: stands, walks, runs, jumps, rolls and blocks by real keys
// (普攻: knives282.spec.ts); the post there is rolled through and keeps its back to him a moment.
test('d: 修炼场, 刺客 · 没转职: it stands and walks, and rolls behind the post, without an error', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  const st = (): Promise<string> => page.evaluate(() => window.__game.hero.state), pic = (n: string): Promise<Buffer> => page.screenshot({ path: `${SHOTS}/281b_d_${n}.png` });
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '刺客' }); await expect(page.locator('#dkBranch option')).toHaveText(['没转职', '影舞者', '毒牙', '猎人']);
  await page.click('#dkToggle');
  await expect.poll(st).toBe('idle'); await pic('stand');
  await page.keyboard.down('ArrowRight'); await expect.poll(st).toBe('walk'); await pic('walk'); await page.keyboard.up('ArrowRight'); await expect.poll(st).toBe('idle');
  await page.keyboard.press('Space'); await expect.poll(st).toBe('jump'); await pic('jump'); await expect.poll(st).toBe('idle');
  await page.keyboard.down('KeyA'); await expect.poll(st).toBe('guard'); await pic('guard'); await page.keyboard.up('KeyA'); await expect.poll(st).toBe('idle');
  await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await pic('equip'); await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).not.toHaveClass(/show/);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); expect(await page.locator('#skList [data-row]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.row))).toEqual(['guard', 'sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint' /* 287 */, 'linkChain', 'decoy', 'shadowKill' /* 294 */, 'twinShade' /* 297 */, 'detonate' /* 288 */, 'acid', 'numbDart', 'rend' /* 295 */, 'nest' /* 298 */, 'fang', 'sand', 'brand' /* 289 */, 'beartrap', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw', 'hunt' /* 299 */ /* 296; by school; BACKLOG 284, 285 */]); await pic('skills'); await page.keyboard.press('KeyK');
  const at = (): Promise<{ dx: number; face: number; stares: boolean }> => page.evaluate(() => { const G = window.__game, m = G.ents.find((e: { kind: string }) => e.kind === 'post')!; return { dx: m.x - G.hero.x, face: m.face, stares: !!m.stare }; });
  await page.keyboard.down('ArrowRight'); await expect.poll(async () => (await at()).dx).toBeLessThan(44); await page.keyboard.up('ArrowRight'); await expect.poll(st).toBe('idle');
  await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: { kind: string }) => e.kind === 'post')!; G.hero.x = m.x - 30; G.hero.face = 1; }); /* how long a key is really down is the machine's (BACKLOG 283) */ const was = await at(); expect(was.dx).toBeGreaterThan(4);
  await page.keyboard.press('KeyC'); await expect.poll(st).toBe('move'); await pic('roll'); await expect.poll(st).toBe('idle'); await pic('behind'); const now = await at(); expect(now.dx).toBeLessThan(-4); expect([now.face, now.stares, was.stares]).toEqual([was.face, true, false]);
  await page.click('#dkToggle'); await page.selectOption('#dkCls', { label: '剑士' }); await page.keyboard.press('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0)).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});

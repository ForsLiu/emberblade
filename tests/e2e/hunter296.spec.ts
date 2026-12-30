import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 296: 猎人's three of the second chapter in the 修炼场 by real keys: a 爆炸陷阱 that takes the next one with it, a 营火 that lays a trap again, 蓄力射击 held, broken off, let go through the row; the words of the three; 王道关 open to a 刺客.
const KEYS = { blastTrap: 'KeyA', campfire: 'KeyS', fullDraw: 'KeyD', beartrap: 'KeyF', brand: 'KeyG' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Presses `key` and freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string, key?: string): Promise<void> {
  const seen = page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'l', `return ${src}`) as (g: E, h: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  if (key) await page.keyboard.press(key); await seen; await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/296_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const put = (page: Page, x: number, face = 1): Promise<void> => page.evaluate(([a, f]) => { const h = window.__game.hero; h.x = a; h.y = 232; h.face = f; for (const k in h.cds) h.cds[k] = 0; }, [x, face]);
const foes = (page: Page, xs: number[]): Promise<void> => page.evaluate((l) => { window.__game.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: l[i], y: 232 + i * 2, z: 0, vx: 0, vz: 0, state: 'idle' })); }, xs);

test('d: 爆炸陷阱, 营火, 蓄力射击 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true } }); G.branch('hunter'); G.save.bar.splice(0, 14, 'blastTrap', 'campfire', 'fullDraw', 'beartrap', 'brand', ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(3); await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'skeleton') Object.assign(e, { hp: 1e7, maxHp: 1e7 }); }); await foes(page, [720, 760, 800]);

  // two 爆炸陷阱 and a 捕兽夹 in a row, somebody on the first: all three go off
  const armed = (n: number): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.traps.filter((q: E) => !q.bit && q.t >= q.S.set).length)).toBe(n);
  await put(page, 420); await shot(page, `h.mkey === 'blastTrap' && h.mt > 0.13`, 'lay', KEYS.blastTrap); await idle(page); await put(page, 465); await page.keyboard.press(KEYS.blastTrap); await armed(2); await idle(page); await put(page, 505); await page.keyboard.press(KEYS.beartrap); await armed(3); await idle(page); await put(page, 390);
  await shot(page, 'true', 'traps'); await foes(page, [456, 500, 545]); await shot(page, `G.traps.some((q) => q.lit > 0)`, 'fuse'); await shot(page, `G.stats().branch.traps >= 1 && l.some((e) => e.z > 4)`, 'boom'); await shot(page, `G.stats().branch.traps >= 2`, 'boom2'); await expect.poll(() => page.evaluate(() => window.__game.stats().branch.traps)).toBe(3);

  // the fire mends him, and a trap by it is there again
  await foes(page, [720, 760, 800]); await put(page, 400); await page.evaluate(() => { const G = window.__game; G.game.god = false; G.dojo.set({ hero: { inv: true } }); G.hero.hp = Math.round(G.hero.maxHp / 2); }); const hp = await page.evaluate(() => window.__game.hero.hp);
  await shot(page, `h.mkey === 'campfire' && h.mt > 0.34`, 'light', KEYS.campfire); await idle(page); await page.keyboard.press(KEYS.beartrap); await armed(1); await idle(page); await put(page, 380); await shot(page, `G.campfires[0].t > 1.2`, 'fire'); expect(await page.evaluate(() => window.__game.hero.hp)).toBeGreaterThan(hp);
  await page.evaluate(() => { const G = window.__game, q = G.traps[0]; Object.assign(G.ents.find((e: E) => e.kind === 'skeleton'), { x: q.x, y: q.y, z: 0, state: 'idle' }); }); await expect.poll(() => page.evaluate(() => window.__game.traps.some((q: E) => q.bit))).toBe(true); await foes(page, [720, 760, 800]); await expect.poll(() => page.evaluate(() => window.__game.traps.filter((q: E) => !q.bit).length), { timeout: 8000 }).toBe(1);

  // drawn, broken off by a 后跳; drawn full and let go through the row, the 猎物 the first of it
  await foes(page, [520, 590, 660]); await put(page, 380); await page.keyboard.press(KEYS.brand); await expect.poll(() => page.evaluate(() => window.__game.prey?.i ?? -1)).toBeGreaterThanOrEqual(0); await idle(page); await foes(page, [520, 590, 660]); await put(page, 380);
  await page.keyboard.down(KEYS.fullDraw); await expect.poll(() => page.evaluate(() => window.__game.state().charge?.p ?? 0)).toBeGreaterThan(0.3); await page.keyboard.press('KeyC'); await expect.poll(() => page.evaluate(() => window.__game.state().charge)).toBeNull(); await page.keyboard.up(KEYS.fullDraw); await idle(page); expect(await page.evaluate(() => window.__game.stats().moves.fullDraw?.dmg ?? 0)).toBe(0);
  await put(page, 380); await page.keyboard.down(KEYS.fullDraw); await shot(page, `h.state === 'charge' && h.st > 0.35`, 'draw'); await shot(page, `h.state === 'charge' && h.st > 1.05`, 'full'); await page.keyboard.up(KEYS.fullDraw); await shot(page, `h.mkey === 'fullDraw' && h.mt > 0.06`, 'shot'); await shot(page, `h.mkey === 'fullDraw' && h.mt > 0.16`, 'after'); await idle(page); expect(await page.evaluate(() => window.__game.stats().moves.fullDraw.dmg)).toBeGreaterThan(0);

  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const [k, t] of [['blastTrap', '炸到别的陷阱，一起响。'], ['campfire', '火边的陷阱响过，2.5 秒后又张开。'], ['fullDraw', '拉满算重击，能打断首领。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); await page.screenshot({ path: `${SHOTS}/296_d_tip_${k}.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

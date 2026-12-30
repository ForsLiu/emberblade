import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 305: the small things of an 影舞者 in the 修炼场 by real keys: which way his shadows are when out of sight, a blow down the chain, 影杀 with no back to it, 错身 beside the 影分身, 无灯巷 in hand.
type E = any;
const BAR = ['imprint', 'decoy', 'linkChain', 'shadowKill', 'twinShade'] as const, KEYS: Record<string, string> = { imprint: 'KeyA', decoy: 'KeyS', linkChain: 'KeyD', shadowKill: 'KeyF', twinShade: 'KeyG' };
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/305_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** The 修炼场 as a Lv 40 影舞者, skeletons at `at` ([x, y, face]). */
async function yard(page: Page, at: [number, number, number][]): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(([bar, n]) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, ...(bar as unknown as never[]), ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < n; i++) G.dojo.spawn('skeleton', { act: false }); }, [BAR, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(at.length);
  await page.evaluate((l) => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: l[i][0], y: l[i][1], face: l[i][2], inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 400, y: 232, face: 1 }); }, at);
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}

test('d: his shadows out of sight: arrows at the edge and down over the skill bar', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, []), at = (): Promise<E> => page.evaluate(() => window.__game.shadeArrows);
  await page.evaluate(() => { Object.assign(window.__game.hero, { x: 700, y: 285 }); }); await expect.poll(() => page.evaluate(() => { const G = window.__game; return G.hero.x - G.state().camX; })).toBeLessThan(260);
  await key('imprint'); await idle(page); expect(await at()).toEqual({ imprint: null, decoy: null });
  await page.evaluate(() => { window.__game.hero.x = 560; }); await expect.poll(at).toEqual({ imprint: 'under', decoy: null }); await shot(page, 'true', 'under');
  await key('decoy'); await idle(page); await page.evaluate(() => { window.__game.hero.x = 60; }); await expect.poll(at).toEqual({ imprint: 'right', decoy: 'right' }); await shot(page, 'true', 'edge'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a blow down the chain in its own numbers; 影杀 with no back to it; 错身 beside the 影分身; 无灯巷 in hand', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, [[445, 232, -1], [500, 238, -1], [545, 226, -1]]);
  await key('linkChain'); await idle(page); await page.waitForTimeout(500); await page.evaluate(() => { const G = window.__game; G.ents.forEach((e: E, i: number) => Object.assign(e, { x: G.hero.x + 34 + i * 55 })); }); await page.keyboard.press('KeyX'); await shot(page, `G.nums.some((n) => n.kind === 'link' && n.t > 0.1)`, 'chain'); await idle(page);
  await page.evaluate(() => { const G = window.__game; G.ents.forEach((e: E, i: number) => Object.assign(e, { x: G.hero.x + 50 + i * 40, face: -1, stare: undefined })); }); await key('shadowKill'); await shot(page, `h.mkey === 'shadowKill' && h.mt > 0.18`, 'front'); await idle(page);
  await page.evaluate(() => { const G = window.__game; G.boon('slipPast'); for (const n of ['无灯巷']) { const id = G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); G.save.worn.weapon = G.save.bag.length - 1; } });
  await key('decoy'); await idle(page); await page.evaluate(() => { const G = window.__game; G.ents.forEach((e: E, i: number) => Object.assign(e, { x: G.hero.x + 30 + i * 60, y: G.hero.y + i, face: -1 })); }); await page.keyboard.down('ArrowRight'); await page.keyboard.press('KeyC'); await shot(page, `s.boonKnife.passes > 0`, 'past'); await page.keyboard.up('ArrowRight'); await idle(page); await shot(page, 'true', 'alley');
  await key('twinShade'); await idle(page); await page.waitForTimeout(400); await shot(page, `s.twin && s.twin.on === 'foe'`, 'twin'); expect(errors).toEqual([]); await ctx.close();
});

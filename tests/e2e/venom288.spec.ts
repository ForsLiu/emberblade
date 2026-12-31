import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 288: 毒牙 in the 修炼场 by real keys: the belt emptied into the post, 蛇吻, 撒沙, 引爆; the poison on it, the flower, the vials, the one large number, the fog, the words.
const KEYS = { smoke: 'KeyS', jabs: 'KeyF', fang: 'KeyG', sand: 'KeyH', detonate: 'KeyQ' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
const venom = (page: Page): Promise<{ layers: number; sorts: string[] }> => page.evaluate(() => { const G = window.__game; return G.venom(G.ents.findIndex((e: E) => e.kind === 'post')); });
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'p', 'b', `return ${src}`) as (g: E, h: E, p: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.find((e: E) => e.kind === 'post'), G.stats().branch)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/288_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 毒牙, 淬毒, 五毒 and 引爆 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, 'sweep', 'smoke', 'knifeFan', 'jabs', 'fang', 'sand', 'detonate', ...Array(7).fill(null)); });
  const slots = await page.evaluate(() => window.__game.save.bar.slice(0, 7)); expect(slots[6]).toBe('detonate');
  await stand(page, 130); await idle(page); await shot(page, 'true', 'stand');
  // the whole belt into it from afar
  await page.keyboard.down('KeyX'); await expect.poll(() => page.evaluate(() => { const G = window.__game; return G.stuck(G.ents.findIndex((e: E) => e.kind === 'post')); })).toBeGreaterThanOrEqual(6); await page.keyboard.up('KeyX'); await idle(page); expect((await venom(page)).layers).toBeGreaterThanOrEqual(6); await shot(page, 'true', 'full');
  // in: 蛇吻, 撒沙
  await stand(page, 40); const n = (await venom(page)).layers; await page.keyboard.press(KEYS.fang); await shot(page, `h.mkey === 'fang' && h.mt > 0.13`, 'fang'); expect((await venom(page)).layers).toBeGreaterThanOrEqual(n + 2); await idle(page); await page.keyboard.press(KEYS.sand); await expect.poll(async () => (await venom(page)).sorts.length).toBe(2); await idle(page); expect((await venom(page)).sorts).toEqual(['poison', 'blind']); await expect.poll(() => page.evaluate(() => window.__game.vials?.lit)).toBe(2); await shot(page, 'true', 'two');
  // the snap: the hand, half a beat, the burst, one number
  await page.keyboard.press(KEYS.detonate); await shot(page, `h.mkey === 'detonate' && h.mt > 0.08`, 'snap1'); await shot(page, `h.mt > 0.2`, 'snap2'); await shot(page, `b.detonates === 1`, 'snap3'); await page.waitForTimeout(110); await shot(page, 'true', 'snap4'); await idle(page); const b = await page.evaluate(() => window.__game.stats().branch); expect(b).toMatchObject({ detonates: 1, snapped: 1, kinds: 2 }); expect(b.settleDmg).toBeGreaterThan(0); expect((await venom(page)).sorts).not.toContain('blind');
  // all five, the vials rocking; the fog
  await page.evaluate(() => { const G = window.__game, i = G.ents.findIndex((e: E) => e.kind === 'post'); for (const k of ['blind', 'burn', 'numb', 'bleed']) G.status(i, k, 60); }); await stand(page, 40); await page.keyboard.press(KEYS.smoke); await expect.poll(async () => (await venom(page)).layers).toBeGreaterThan(2); await expect.poll(() => page.evaluate(() => window.__game.vials)).toMatchObject({ lit: 5, line: true }); await shot(page, 'true', 'five');
  await page.evaluate(() => { window.__game.hero.cds.detonate = 0; }); await page.keyboard.press(KEYS.detonate); await shot(page, `b.detonates === 2`, 'five1'); await page.waitForTimeout(110); await shot(page, 'true', 'five2'); await idle(page);
  await page.evaluate(() => { const h = window.__game.hero; h.x = 200; }); await page.waitForTimeout(400); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'run' && Math.abs(h.vx) > 150`, 'run'); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const t of ['满 3 种算重击，能打断首领。', '身上每多一种异常，伤害 +5%']) { await page.hover('#skList [data-row="detonate"] .tipName'); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/288_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 拔刀 as a 毒牙 leaves the poison in (BACKLOG 313)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, 'sweep', 'smoke', 'knifeFan', 'jabs', ...Array(10).fill(null)); });
  const pulled = (): Promise<number> => page.evaluate(() => window.__game.stats().moves.pull?.dmg ?? 0), stuck = (): Promise<number> => page.evaluate(() => { const G = window.__game; return G.stuck(G.ents.findIndex((e: E) => e.kind === 'post')); });
  await stand(page, 130); await idle(page); for (const i of [1, 2, 4]) { await page.keyboard.press('KeyX'); await expect.poll(stuck).toBe(i); await idle(page); } /* (a press at a time, the third throws two: held, he runs in once the belt is empty) */ await stand(page, 34); await idle(page); expect([await pulled(), await stuck()]).toEqual([0, 4]);
  await page.keyboard.press(KEYS.jabs); await shot(page, `(window.__game.stats().moves.pull?.dmg ?? 0) > 0`, 'pull'); expect(await stuck()).toBe(0); expect((await venom(page)).layers).toBeGreaterThanOrEqual(8); await page.waitForTimeout(260); await shot(page, 'true', 'pull2'); await idle(page);
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="jabs"] .tipName'); for (const t of ['每把再加 40%。', '每把再灌进 1 层毒。']) await expect(page.locator('#skillTip')).toContainText(t); expect(errors).toEqual([]); await ctx.close();
});

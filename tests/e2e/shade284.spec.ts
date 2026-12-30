import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 284: the 刺客's 甩刀, 乱刺, 影步, 锁链钩 in the 修炼场 by real keys: knives of no belt's left in a post and drawn out, out at its back, a small one hauled over, himself hauled to a big one; their words.
const KEYS = { knifeFan: 'KeyD', jabs: 'KeyF', slipBehind: 'KeyG', hookChain: 'KeyH' } as const;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Stands him `gap` px off the first post's edge, facing it, with nothing on cooldown. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'p', `return ${src}`) as (E: any, h: any, p: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.ents.find((e: any) => e.kind === 'post'))) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/284_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const at = (page: Page): Promise<{ x: number; face: number; px: number; pf: number; w: number; stuck: number; left: number }> => page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero, b = E.belt; return { x: h.x, face: h.face, px: p.x, pf: p.face, w: p.w, stuck: b.stuck, left: b.left }; });

test('d: 刺客, 甩刀, 乱刺, 影步, 锁链钩 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const E = window.__game; E.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); E.save.bar.splice(0, 7, 'sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', null); });
  // 甩刀 twice over six thrown: past six the number of them; none of these off the belt
  await stand(page, 60); await idle(page); await page.keyboard.press(KEYS.knifeFan); await shot(page, `h.mkey === 'knifeFan' && h.mt > 0.2`, 'fan1'); await shot(page, `h.mkey === 'knifeFan' && h.mt > 0.27`, 'fan2'); await shot(page, `h.mkey === 'knifeFan' && h.mt > 0.42`, 'fan3'); await idle(page); expect(await at(page)).toMatchObject({ stuck: 2, left: 6 });
  await stand(page, 100); await page.keyboard.down('KeyX'); await expect.poll(async () => (await at(page)).stuck).toBe(8); await page.keyboard.up('KeyX'); await idle(page); await stand(page, 40); await shot(page, 'true', 'eight');
  // 乱刺 draws every one of them out at the last
  await stand(page, 14); await page.keyboard.press(KEYS.jabs); await shot(page, `h.mkey === 'jabs' && h.mt > 0.3`, 'jabs1'); await shot(page, `h.mkey === 'jabs' && h.mt > 0.88`, 'jabs2'); await shot(page, `h.mkey === 'jabs' && h.mt > 0.95`, 'jabs3'); await idle(page); expect(await at(page)).toMatchObject({ stuck: 0, left: 6 });
  // 影步: gone, out at its back
  await stand(page, 130); await page.keyboard.press(KEYS.slipBehind); await shot(page, `h.mkey === 'slipBehind' && h.mt > 0.03`, 'slip1'); await shot(page, `h.mkey === 'slipBehind' && h.mt > 0.1`, 'slip2'); await shot(page, `h.mkey === 'slipBehind' && h.mt > 0.15`, 'slip3');
  const s = await at(page); expect(s.x).toBeGreaterThan(s.px); expect([s.face, s.pf]).toEqual([-1, -1]); await idle(page);
  // 锁链钩: the small post comes over
  await page.evaluate(() => { window.__game.ents.find((e: any) => e.kind === 'post').face = -1; }); await stand(page, 130); await page.keyboard.press(KEYS.hookChain); await shot(page, `h.mkey === 'hookChain' && h.mt > 0.06`, 'hook1'); await shot(page, `h.mkey === 'hookChain' && h.mt > 0.2`, 'hook2'); await shot(page, `h.mkey === 'hookChain' && Math.abs(p.x - h.x) < 100`, 'hook3');
  const m = await at(page); expect(m.px - m.x).toBeLessThan(100); await idle(page);
  // a big one stays: he goes
  await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); p.post.size = 'boss'; }); await page.waitForTimeout(100); await stand(page, 150); const x0 = (await at(page)).x; await page.keyboard.press(KEYS.hookChain); await shot(page, `h.mkey === 'hookChain' && h.x > ${x0} + 40`, 'hook4'); await idle(page); const b = await at(page); expect(b.x - x0).toBeGreaterThan(100); expect(b.x).toBeLessThan(b.px); expect(b.face).toBe(1);
  // the words
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await expect(page.locator('#skList')).toContainText('影舞者');
  for (const [k, t] of [['knifeFan', '每个敌人身上插 2 把，不占腰上的。'], ['jabs', '拔出插着的飞刀，每把再加 100%。'], ['slipBehind', '前面没有敌人，就往前闪一段。'], ['hookChain', '精英和首领拽不动，就把自己拽过去。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/284_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});

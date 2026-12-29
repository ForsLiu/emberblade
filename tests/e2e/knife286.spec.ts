import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 286: the 刺客's own body by real keys: 普攻 near and far, 突袭, a jump and 坠刺 over a post, the somersault, the roll, 格挡; and the same body on the equipment panel, his masked face on the HUD.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (E: any, h: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/286_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: the 刺客 as he moves, by his keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle'); await shot(page, `h.state === 'idle'`, 'idle');
  // near: the three of them
  await stand(page, 14); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.05`, 'atk1'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.07`, 'atk2'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.17`, 'atk3'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.26`, 'atk3out'); await page.keyboard.up('KeyX'); await idle(page);
  // far: the belt's
  await stand(page, 130); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.06`, 'far1'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.06`, 'far2'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.1`, 'far3'); await page.keyboard.up('KeyX'); await idle(page);
  // running, 突袭 past the post
  await stand(page, 170); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'run' && E.ents.find((e) => e.kind === 'post').x - h.x < 150`, 'run'); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && h.mt > 0.14`, 'dash'); await page.keyboard.up('ArrowRight'); await idle(page);
  // up, and down onto the post; the somersault; the roll; 格挡
  await stand(page, 24); await page.keyboard.press('Space'); await shot(page, `h.state === 'jump' && h.z > 20`, 'jump'); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'air' && h.mt > 0.05`, 'air'); await idle(page);
  await stand(page, 60); await page.keyboard.press('KeyZ'); await shot(page, `h.mkey === 'back' && h.mt > 0.14`, 'back'); await idle(page); await page.waitForTimeout(700); await page.keyboard.press('KeyC'); await shot(page, `h.mkey === 'roll' && h.mt > 0.12`, 'roll'); await idle(page);
  // the same body on the equipment panel
  await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await page.screenshot({ path: `${SHOTS}/286_d_equip.png` });
  expect(errors).toEqual([]); await ctx.close();
});

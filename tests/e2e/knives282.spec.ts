import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 282: the 刺客 with no 师父 in the 修炼场 by real keys: six 飞刀 thrown at a post, up to it, 拧刀 draws them all out; rolled behind it, turned to it, struck in the back; 突袭, 坠刺, 扫腿,
// 烟雾弹; the statuses, the skill info, the fixed keys and the help page in his words.
const belt = (page: Page): Promise<{ left: number; stuck: number }> => page.evaluate(() => { const b = window.__game.belt; return { left: b.left, stuck: b.stuck }; });
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Stands him `gap` px off the post, facing it, with nothing on cooldown. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (E: any, h: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/282_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 刺客, six thrown and drawn out again, rolled to its back, smoke, the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '刺客' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  // six thrown from afar
  await stand(page, 130); await idle(page); expect(await belt(page)).toEqual({ left: 6, stuck: 0 }); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && E.projs.length > 0 && h.mt > 0.1`, 'throw'); await shot(page, `h.mkey === 'atk3' && E.projs.length > 1`, 'two');
  await expect.poll(async () => (await belt(page)).left).toBe(0); await page.keyboard.up('KeyX'); await expect.poll(async () => (await belt(page)).stuck).toBe(6); await page.screenshot({ path: `${SHOTS}/282_d_six.png` });
  // up to it on foot, the third blow draws them all
  await idle(page); await page.keyboard.down('ArrowRight'); await expect.poll(() => page.evaluate(() => { const E = window.__game; return E.ents.find((e: any) => e.kind === 'post').x - E.hero.x; })).toBeLessThan(80); await page.keyboard.up('ArrowRight'); await idle(page); await stand(page, 14); // (how long a key is really down is the machine's)
  await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.06`, 'stab'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.07`, 'flick'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.08 && h.mt < 0.16`, 'crouch'); await shot(page, `h.mkey === 'atk3' && E.belt.left === 6`, 'pull'); await page.keyboard.up('KeyX');
  expect(await belt(page)).toEqual({ left: 6, stuck: 0 }); expect(await page.evaluate(() => { const b = window.__game.stats().branch; return [b.thrown, b.pulled]; })).toEqual([6, 6]);
  // rolled behind it: it stares, he has turned to it, 普攻 goes into its back
  await idle(page); await stand(page, 14); await page.keyboard.press('KeyC'); await shot(page, `h.state === 'idle' && E.ents.some((e) => e.kind === 'post' && e.stare)`, 'behind');
  const at = await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); return [E.hero.x > p.x, E.hero.face, p.face]; }); expect(at).toEqual([true, -1, -1]);
  const dealt = (): Promise<number> => page.evaluate(() => window.__game.stats().dmgDealt), was = await dealt(); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.06`, 'back'); expect(await dealt()).toBeGreaterThan(was); await idle(page);
  // the rest of what he does
  await stand(page, 40); await page.keyboard.press('Space'); await page.waitForTimeout(200); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'air' && h.move.dur > 0.27 && h.move.dur !== 0.4`, 'over'); await idle(page); expect(await page.evaluate(() => window.__game.hero.face)).toBe(-1);
  await stand(page, 150); await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(80); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && h.mt > 0.1`, 'dash'); await page.keyboard.up('ArrowRight'); await idle(page);
  expect(await page.evaluate(() => window.__game.bar().slice(0, 2))).toEqual(['sweep', 'smoke']); await stand(page, 14); await page.keyboard.press('KeyA'); await shot(page, `h.mkey === 'sweep' && h.mt > 0.14`, 'sweep'); await idle(page);
  await stand(page, 40); await page.keyboard.press('KeyS'); await shot(page, `E.clouds.length > 0 && E.clouds[0].left < 2.6 && h.state === 'idle'`, 'smoke');
  // the words: the statuses first, as long as the smoke is there
  await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(80);
  for (const [id, text] of [['smoke', '下一下必定暴击。'], ['knives', '乱刺、普攻第三下拧刀，把插着的全拔出来。']] as const) {
    const box = await page.evaluate((i) => window.__game.hudStates.find((s: any) => s.id === i), id); expect(box, id).toBeTruthy(); await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2); await expect(page.locator('#skillTip')).toContainText(text); await page.screenshot({ path: `${SHOTS}/282_d_status_${id}.png` });
  }
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await expect(page.locator('#skFixed .ds')).toHaveText(['近了用匕首，远了扔飞刀。走近了，第三下全拔出来。', /^空中再按 .+ 是坠刺，扎中了就翻到它背后。$/, '向前翻滚，滚的时候无敌。穿过敌人，它要愣一下。', '起跳一瞬间无敌，和前滚翻共用冷却。']);
  await page.hover('#skList [data-row="smoke"] .tipName'); await expect(page.locator('#skillTip')).toContainText('烟里小怪找不着你，精英只愣一小会儿。'); await expect(page.locator('#skillTip')).toContainText('通用 · 身法 · 物理'); await page.screenshot({ path: `${SHOTS}/282_d_skills.png` }); await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]'); const help = page.locator('#ovHelp');
  await expect(help).toContainText('用拧刀、扫腿或甩刀打中它就能打断'); await expect(help).toContainText('远了扔飞刀'); await expect(help).toContainText('扫腿把敌人挑飞'); await expect(help).not.toContainText('斩'); await page.screenshot({ path: `${SHOTS}/282_d_help.png` });
  expect(errors).toEqual([]); await ctx.close();
});

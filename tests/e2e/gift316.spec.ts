import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 316: a 骑士 by real keys before 老霍克: his halberd met with 举盾 in time, held off, given back with 盾击 and with 普攻's third; a bullet sent back; the HUD, the words.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Waits in the page for `f`, step by step; `then`: what it does there and then. */
const when = (page: Page, f: string, then = ''): Promise<void> => page.evaluate(([src, act]) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'b', `return ${src}`) as (...a: any[]) => boolean, go = new Function('E', 'h', 'b', act), look = (): void => { const E = window.__game, b = E.ents.find((e: any) => e.kind === 'boss' || e.kind === 'gunner'); if (ok(E, E.hero, b)) { go(E, E.hero, b); done(); } else requestAnimationFrame(look); }; look(); }), [f, then] as const);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> { await when(page, f, 'E.game.frozen = true'); await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/316_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; }); }
const gift = (page: Page): Promise<any> => page.evaluate(() => window.__game.state().gift);
const code = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);

test('d: 骑士, 老霍克\'s blow on the shield and back to him', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  const guard = await code(page, 'guard'), bash = await code(page, 'bash'); expect(await gift(page)).toMatchObject({ v: 0, tier: 0 });
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.hero.x = 480; G.hero.face = 1; G.dojo.spawn('hawk', { act: true, repeat: 'sweep' }); const b = G.ents.find((e: any) => e.kind === 'boss'); b.x = 530; b.y = G.hero.y; b.hp = b.maxHp = 1e6; /* (a crit with the 还礼 in it felled him now and then, and he was waited for to the end: BACKLOG 339b) */ });
  // the shield goes up just before the halberd comes round
  const wind = await page.evaluate(() => window.__game.D.bosses.hawk.attacks.sweep.wind as number);
  await when(page, `b.state === 'wind' && b.st > ${wind} - 0.08`); await page.keyboard.down(guard); await shot(page, `h.state === 'guard' && h.st > 0.04`, 'up'); await shot(page, `E.state().gift.v > 0`, 'perfect'); await page.keyboard.up(guard);
  expect(await page.evaluate(() => window.__game.stats().branch.perfects)).toBe(1); const v = (await gift(page)).v; expect(v).toBe(await page.evaluate(() => window.__game.D.bosses.hawk.attacks.sweep.hit.mult)); await idle(page); await page.screenshot({ path: `${SHOTS}/316_d_lit.png` });
  // … and back to him
  await page.keyboard.press(bash); await shot(page, `h.mkey === 'bash' && h.mt > 0.05`, 'bash_low'); await shot(page, `h.mkey === 'bash' && E.state().gift.v === 0`, 'bash_out'); await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/316_d_bash_num.png` });
  expect(await page.evaluate(() => { const s = window.__game.stats(); return [s.branch.gifts, s.branch.giftDmg > 0, s.moves.gift.name]; })).toEqual([1, true, '还礼']);
  // held: a fifth of it, a little light; a step to and fro behind it
  await idle(page); await page.evaluate(() => { const E = window.__game, b = E.ents.find((e: any) => e.kind === 'boss'); b.brkCd = 9; b.x = E.hero.x + 190; }); /* (out of reach while he walks: on a slow machine he was struck on the way, or had walked past him; BACKLOG 339b) */ await page.keyboard.down(guard); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'guard' && h.st > 0.5 && Math.abs(h.vx) > 5`, 'walk'); await page.keyboard.up('ArrowRight');
  await page.evaluate(() => { const G = window.__game; G.ents.find((e: any) => e.kind === 'boss').x = G.hero.x + 45; }); await when(page, `E.stats().branch.blocks > 0`, 'E.game.frozen = true'); await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/316_d_held.png` }); expect((await gift(page)).tier).toBe(1); await page.evaluate(() => { window.__game.game.frozen = false; }); await page.keyboard.up(guard);
  // a small one, back on its feet, stands dizzy
  await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 480; G.hero.face = 1; G.dojo.spawn('skeleton', { act: false }); const m = G.ents.find((e: any) => e.kind === 'skeleton'); m.x = 512; m.y = G.hero.y; m.hp = m.maxHp = 1e6; }); await idle(page);
  await expect.poll(() => page.evaluate(() => window.__game.hero.cds.bash), { timeout: 8000 }).toBe(0); await when(page, `E.ents.some((e) => e.kind === 'skeleton' && e.state === 'idle' && e.inv <= 0)`); await page.keyboard.press(bash); await shot(page, `(E.ents.find((e) => e.kind === 'skeleton').daze ?? 0) > 0`, 'dizzy');
  // a bullet goes back
  await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 400; G.hero.face = 1; G.dojo.spawn('gunner', { act: true }); const m = G.ents.find((e: any) => e.kind === 'gunner'); m.x = 620; m.y = G.hero.y; m.hp = m.maxHp = 1e6; });
  await when(page, `E.projs.some((p) => p.k === 'shot' && p.x - h.x < 20 - p.vx * 0.13)`); /* (near enough that it comes in the first moments) */ await page.keyboard.down(guard); await shot(page, `E.projs.some((p) => p.k === 'back')`, 'flung'); await page.keyboard.up(guard); await expect.poll(() => page.evaluate(() => { const m = window.__game.ents.find((e: any) => e.kind === 'gunner'); return m.maxHp - m.hp; })).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.stats().branch.thrownBack)).toBe(1);
  // the words: the HUD's shield, the skill page, the help
  await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); }); await page.mouse.move(104 * (1280 / 480), 36 * (720 / 270)); await expect(page.locator('body')).toContainText('盾上没有礼。举盾挡一下就有。'); await page.screenshot({ path: `${SHOTS}/316_d_hud.png` });
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.screenshot({ path: `${SHOTS}/316_d_skills.png` }); await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]'); const help = page.locator('#ovHelp'); await expect(help).toContainText('举盾：按住挡正面的攻击。刚按下的一瞬，不掉血。'); await expect(help).toContainText('盾击把敌人挑飞'); await expect(help).not.toContainText('格挡'); await page.screenshot({ path: `${SHOTS}/316_d_help.png` });
  expect(errors).toEqual([]); await ctx.close();
});

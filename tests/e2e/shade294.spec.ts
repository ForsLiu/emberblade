import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 294: 影舞者's three of the second chapter in the 修炼场 by real keys: 影分身 draws three posts' eyes and his blows; 影杀 on all their backs, their feet lit first; 缚链 on the three and a blow shared; the mark on the HUD, the words.
const KEYS = { linkChain: 'KeyA', decoy: 'KeyS', shadowKill: 'KeyD', knifeFan: 'KeyF' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'l', `return ${src}`) as (g: E, h: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/294_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const put = (page: Page, x: number, face: number): Promise<void> => page.evaluate(([a, f]) => { const h = window.__game.hero; h.x = a; h.y = 232; h.face = f; for (const k in h.cds) h.cds[k] = 0; }, [x, face]);

test('d: 影分身, 影杀 and 缚链 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, 'linkChain', 'decoy', 'shadowKill', 'knifeFan', ...Array(10).fill(null)); G.game.god = true; });
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: true }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 430 + i * 50, y: 226 + i * 6, hp: 1e7, maxHp: 1e7 })); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(3);
  // it gets up where he stands; they go for it
  await put(page, 340, 1); await page.keyboard.press(KEYS.decoy); await shot(page, `h.mkey === 'decoy' && h.mt > 0.17`, 'kick'); await idle(page); await shot(page, 'true', 'up'); expect(await page.evaluate(() => window.__game.decoy.lured)).toBe(3);
  await put(page, 600, -1); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton').every((e: E) => e.face === -1 && e.x < 470))).toBe(true); await shot(page, 'true', 'lured');
  // it strikes as he does
  await put(page, 470, -1); await page.keyboard.press('KeyX'); await shot(page, `h.mkey && h.mkey.startsWith('atk') && h.mt > 0.07`, 'with'); expect(await page.evaluate(() => window.__game.stats().moves.decoy?.dmg ?? 0)).toBeGreaterThan(0); await idle(page);
  // their backs to him: all of them at once
  await put(page, 480, -1); await page.keyboard.press(KEYS.shadowKill); await shot(page, `h.mkey === 'shadowKill' && h.mt > 0.15`, 'marks'); await shot(page, `h.mkey === 'shadowKill' && h.mt > 0.25`, 'kill1'); await shot(page, `h.mkey === 'shadowKill' && h.mt > 0.4`, 'kill2'); await idle(page);
  expect(await page.evaluate(() => window.__game.stats().branch.backHits)).toBeGreaterThanOrEqual(3); await shot(page, 'G.decoy === null', 'gone');
  // tied together; one struck, all of them hurt
  await page.evaluate(() => { const G = window.__game; G.dojo.foes({ act: false }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => { Object.assign(e, { x: 420 + i * 45, y: 226 + i * 6, z: 0, vx: 0, vz: 0, state: 'idle' }); }); });
  await put(page, 380, 1); await page.keyboard.press(KEYS.linkChain); await shot(page, `h.mkey === 'linkChain' && h.mt > 0.13`, 'swing'); await shot(page, 'G.tied === 3', 'tied1'); await idle(page); await shot(page, 'true', 'tied2');
  const was = await page.evaluate(() => window.__game.stats().moves.linkChain.dmg); await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.stats().moves.linkChain.dmg)).toBeGreaterThan(was); await shot(page, 'true', 'share');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const [k, t] of [['linkChain', '打一个，别的也挨 35%。'], ['decoy', '它照你的普攻跟着打，伤害是 40%。'], ['shadowKill', '一个背对的都没有，只打最近的，轻得多。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/294_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 330: a 圣骑士's three of chapter two by real keys: 圣光护盾, struck on his knees and still praying, in 霸体; it bursts; a 圣域 lit by 祈祷 and by a 完美举盾; 光之冲锋, and back along its light on his feet,
// praying; the boxes; each of the three frame by frame (`330_paladin_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state())) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/330_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const row = (page: Page, dx: number[], act = false): Promise<void> => page.evaluate(([at, a]) => { const G = window.__game; G.dojo.clearFoes(); Object.assign(G.hero, { x: 300, face: 1, hp: G.hero.maxHp, mp: G.hero.maxMp }); for (const k of Object.keys(G.hero.cds)) G.hero.cds[k] = 0; for (const d of at) { G.dojo.spawn('skeleton', { act: a }); const m = G.ents.filter((e: any) => e.kind === 'skeleton').at(-1); Object.assign(m, { x: 300 + d, y: G.hero.y + (d % 3) * 4, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle' }); } }, [dx, act] as const);
const hits = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.dojo.stats().moves[s]?.hits ?? 0, k);

test('d: 圣光护盾, 圣域, 光之冲锋 of a 圣骑士', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '圣骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [pray, aegis, sanctum, rush, guard] = await Promise.all(['pray', 'aegis', 'sanctum', 'lightRush', 'guard'].map((k) => code(page, k)));
  await row(page, [40, -60], true); await page.keyboard.press(aegis); await shot(page, `h.mkey === 'aegis' && h.mt > 0.2`, 'ward_up'); await idle(page); await page.keyboard.down(pray);
  /* (0.2 s to see it in: a slow machine's one frame can be longer than 0.08, and the 护盾 is gone before they strike often, BACKLOG 339b) */ await shot(page, `q.ward && q.ward.sinceHit < 0.2 && q.holy.n >= 1 && h.state === 'charge'`, 'ward_struck'); expect(await page.evaluate(() => [window.__game.hero.state, window.__game.hero.hp === window.__game.hero.maxHp])).toEqual(['charge', true]); await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'skeleton') e.foe.act = false; }); await shot(page, `q.holy.n === 3`, 'ward_three'); await page.keyboard.up(pray);
  await shot(page, `!q.ward && window.__game.dojo.stats().moves.aegis?.hits > 0`, 'ward_burst');
  await row(page, [40, 70, -50]); await idle(page); await page.keyboard.press(sanctum); await shot(page, `h.mkey === 'sanctum' && h.mt > 0.24`, 'ground_laid'); await idle(page); await shot(page, `q.grounds === 1`, 'ground_rest'); expect(await hits(page, 'sanctum')).toBe(0);
  await page.keyboard.down(pray); await shot(page, `q.pressed?.n === 1 && q.pressed.sinceBeat > 0.1`, 'ground_lit'); await page.keyboard.up(pray); await idle(page); expect(await hits(page, 'sanctum')).toBeGreaterThanOrEqual(3);
  // a 完美举盾 in it: the shield up as the blade comes down
  await row(page, [34], true); await page.keyboard.press(sanctum); await idle(page); const lit = (): Promise<number> => page.evaluate(() => window.__game.stats().branch.glows), n = await lit(); await page.evaluate(() => { const w = window as any, look = (): void => { const G = window.__game, m = G.ents.find((e: any) => e.kind === 'skeleton' && !e.dead); w.near = !!m && m.state === 'wind' && m.st > G.D.monsters.skeleton.attacks.slash.wind - 0.1; requestAnimationFrame(look); }; look(); });
  for (let i = 0; i < 5 && (await lit()) === n; i++) { await page.waitForFunction(() => (window as any).near); await page.keyboard.down(guard); await page.waitForTimeout(260); await page.keyboard.up(guard); } expect(await lit()).toBe(n + 1);
  await row(page, [90, 150]); await idle(page); await page.keyboard.press(rush); await shot(page, `h.mkey === 'lightRush' && h.mt > 0.25`, 'rush'); await idle(page); expect(await hits(page, 'lightRush')).toBe(2);
  await page.keyboard.down(pray); await page.keyboard.down('ArrowLeft'); await shot(page, `q.pressed?.walks && h.vx < -10 && q.holy.n >= 1 && h.st > 0.3`, 'walk'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up(pray); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('光之冲锋'); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/330_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});

test('d: the three frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('paladin'); G.dojo.set({ lv: 30 }); G.dojo.set({ hero: { learnAll: true } }); });
  for (const [k, n] of [['aegis', 24], ['sanctum', 32], ['lightRush', 40]] as const) { await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); await strip(page, 'paladin', { name: k, n, every: 2, has: [k], keys: tap(await code(page, k)) }, 330); }
  await idle(page); await page.evaluate(() => { const h = window.__game.hero; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); const key = await code(page, 'pray'), rush = await code(page, 'lightRush');
  await strip(page, 'paladin', { name: 'afoot', n: 120, every: 6, has: ['charge'], keys: async (p) => { await p.keyboard.press(rush); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 42; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.down(key); await p.keyboard.down('ArrowLeft'); }, up: key }, 330); await page.keyboard.up('ArrowLeft');
  expect(errors).toEqual([]); await page.context().close();
});

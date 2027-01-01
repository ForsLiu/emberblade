import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 332: 火花 his wings, by real keys: 换形 by its way, 上挑 and the three cuts, one more jump, the shield held up there, 俯冲, 空中冲刺; the panel, the skill page, the card; every action frame by frame (`332_wing_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => `${window.__game.hero.state} ${window.__game.hero.z}`)).toBe('idle 0');
const fresh = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; });
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/332_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const dragon = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); });

test('d: his wings in a fight, by real keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.click('#dkToggle'); await dragon(page);
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  const put = (dx = 40): Promise<void> => page.evaluate((d) => { const G = window.__game; G.hero.x = 200; G.hero.face = 1; G.ents.filter((e: any) => e.kind === 'skeleton').forEach((m: any, i: number) => Object.assign(m, { x: 200 + d + 30 * i, y: G.hero.y + 5 * i - 5, z: 0, vx: 0, vz: 0, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle' })); }, dx);
  const [key, breath, rush, guard] = await Promise.all(['shape', 'dragonBreath', 'dragonRush', 'guard'].map((k) => code(page, k))), hurt = (): Promise<number> => page.evaluate(() => window.__game.ents.reduce((a: number, m: any) => a + (m.maxHp - m.hp || 0), 0));
  // the panel's cell, then by its way held
  await put(); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.down('KeyW'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('空中冲刺'); await page.screenshot({ path: `${SHOTS}/332_d_panel.png` }); await page.keyboard.up('KeyW'); await expect.poll(() => page.evaluate(() => window.__game.state().shape)).toBe('wing'); await idle(page); await shot(page, `h.state === 'idle'`, 'idle');
  await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.17`, 'rise'); for (const [i, t] of [[0, 0.1], [1, 0.11], [2, 0.16]]) await shot(page, `h.mkey === 'air' && Math.abs(h.move.dur - E.D.moves.knight.wing[['air', 'air2', 'air3'][${i}]].dur) < 1e-6 && h.mt > ${t}`, `cut${i + 1}`); await page.keyboard.up('KeyX'); expect(await hurt()).toBeGreaterThan(0); await idle(page);
  await put(90); await fresh(page); let was = await hurt(); await page.keyboard.press(breath); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.24`, 'swoop'); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.38`, 'swoop_land'); await idle(page); expect(await hurt()).toBeGreaterThan(was);
  await put(60); await fresh(page); was = await hurt(); await page.keyboard.press(rush); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.2`, 'dash'); await idle(page); expect(await hurt()).toBeGreaterThan(was);
  await put(200); await page.keyboard.press('Space'); await shot(page, `h.state === 'jump' && h.vz < 0`, 'top'); await page.keyboard.press('Space'); await shot(page, `h.state === 'jump' && h.vz > 100 && h.z > 50`, 'again'); await page.keyboard.down(guard); await shot(page, `h.state === 'guard' && h.z > 20 && h.st > 0.25`, 'held'); await page.keyboard.up(guard); await idle(page);
  // the skill page: below 换形, learned, in no slot; then it cannot be dragged into one
  await page.keyboard.press('KeyK'); const row = page.locator('#skList [data-row="wingForm"]'); await expect(row).toBeVisible(); await row.scrollIntoViewIfNeeded(); await expect(row).toContainText('在换形里'); expect(await row.getAttribute('data-drag')).toBe(null); await row.locator('.tipName').hover(); await expect(page.locator('#skillTip')).toContainText('不占技能栏'); await page.screenshot({ path: `${SHOTS}/332_d_page.png` }); await page.keyboard.press('Escape');
  expect(errors).toEqual([]); await ctx.close();
});

const MOVES: Act[] = [{ name: 'chain', n: 150, has: ['atk3', 'air'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'jump', n: 50, has: ['jump'], keys: tap('Space') }, { name: 'run', n: 40, has: ['run'], keys: async (p) => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); }, up: 'ArrowRight' }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
test('d: his wings frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await dragon(page); await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 275; });
  const ready = async (id: string): Promise<void> => { await idle(page); await fresh(page); await page.evaluate((s) => { window.__game.shape(s as 'free'); }, id); };
  for (const a of MOVES) { await ready('wing'); await strip(page, 'wing', a, 332); }
  for (const [k, n] of [['dragonBreath', 50], ['dragonRush', 46], ['bash', 30], ['swath', 76]] as const) { await ready('wing'); await strip(page, 'wing', { name: k, n, has: [k], keys: tap(await code(page, k)) }, 332); await page.waitForTimeout(300); }
  await ready('free'); const c = await code(page, 'shape'); await strip(page, 'wing', { name: 'shape', n: 24, every: 1, has: ['shape'], keys: async (p) => { await p.keyboard.down('ArrowUp'); await p.keyboard.press(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.up('ArrowUp'); } }, 332);
  expect(errors).toEqual([]); await page.context().close();
});

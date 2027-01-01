import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 333: 火花 his mount, by real keys: 换形 by its way, the charge, claw, tail and teeth, the stamp, her fire, off her; the panel, the skill page; every action frame by frame (`333_mount_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => `${window.__game.hero.state} ${window.__game.hero.z}`)).toBe('idle 0');
const fresh = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; });
const shape = (page: Page): Promise<string> => page.evaluate(() => window.__game.state().shape as string);
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/333_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const dragon = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 25, hero: { learnAll: true } }); });

test('d: on her back in a fight, by real keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.click('#dkToggle'); await dragon(page);
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  const put = (dx = 50): Promise<void> => page.evaluate((d) => { const G = window.__game; G.hero.x = 200; G.hero.face = 1; G.ents.filter((e: any) => e.kind === 'skeleton').forEach((m: any, i: number) => Object.assign(m, { x: 200 + d + 40 * i, y: G.hero.y + 5 * i - 5, z: 0, vx: 0, vz: 0, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle' })); }, dx);
  const [key, breath, rush, guard] = await Promise.all(['shape', 'dragonBreath', 'dragonRush', 'guard'].map((k) => code(page, k))), hurt = (): Promise<number> => page.evaluate(() => window.__game.ents.reduce((a: number, m: any) => a + (m.maxHp - m.hp || 0), 0));
  // the panel's cell, then by its way held
  await put(); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.down('KeyS'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('骑着不能举盾、翻滚。'); await page.screenshot({ path: `${SHOTS}/333_d_panel.png` }); await page.keyboard.up('KeyS'); await expect.poll(() => shape(page)).toBe('mount'); await idle(page); await page.waitForTimeout(200); await shot(page, `h.state === 'idle'`, 'idle');
  // a charge through them, and her teeth
  await put(70); await fresh(page); let was = await hurt(); await page.keyboard.press(rush); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.3`, 'charge'); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.58`, 'charge_end'); await idle(page); expect(await hurt()).toBeGreaterThan(was); expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(460);
  await put(); was = await hurt(); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.15`, 'claw'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.18`, 'tail'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.22`, 'maw'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.27`, 'bite'); await page.keyboard.up('KeyX'); expect(await hurt()).toBeGreaterThan(was); await idle(page);
  await put(80); await fresh(page); was = await hurt(); await page.keyboard.press(breath); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.2`, 'breath_in'); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.42`, 'breath'); await idle(page); expect(await hurt()).toBeGreaterThan(was);
  // no shield up there; a jump ends in a stamp; 后跳 is off her
  await page.keyboard.press(guard); await page.waitForTimeout(150); expect(await page.evaluate(() => window.__game.hero.state)).toBe('idle'); await put(20); was = await hurt(); await page.keyboard.press('Space'); await shot(page, `h.state === 'jump' && h.vz > 60`, 'jump'); await shot(page, `h.mkey === 'air'`, 'stamp'); await idle(page); expect(await hurt()).toBeGreaterThan(was);
  await page.keyboard.press('KeyZ'); await shot(page, `h.mkey === 'back' && h.mt > 0.14`, 'off'); await idle(page); expect(await shape(page)).toBe('free');
  await page.keyboard.press('KeyK'); const row = page.locator('#skList [data-row="mountForm"]'); await expect(row).toBeVisible(); await row.scrollIntoViewIfNeeded(); await expect(row).toContainText('在换形里'); await row.locator('.tipName').hover(); await expect(page.locator('#skillTip')).toContainText('怎么打都打不断'); await page.screenshot({ path: `${SHOTS}/333_d_page.png` }); await page.keyboard.press('Escape');
  // a boss behind her is not hidden
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; G.shape('mount'); G.dojo.spawn('buck', { act: false }); G.hero.x = 260; G.hero.face = 1; Object.assign(G.ents.find((e: any) => e.kind === 'boss'), { x: 285, y: G.hero.y - 6 }); }); await page.waitForTimeout(600); await shot(page, `h.state === 'idle'`, 'boss');
  expect(errors).toEqual([]); await ctx.close();
});

const MOVES: Act[] = [{ name: 'chain', n: 120, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 40, has: ['idle'] }, { name: 'jump', n: 60, has: ['jump', 'air'], keys: tap('Space') }, { name: 'walk', n: 40, has: ['walk'], keys: async (p) => { await p.keyboard.down('ArrowRight'); }, up: 'ArrowRight' }, { name: 'run', n: 40, has: ['run'], keys: async (p) => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); }, up: 'ArrowRight' }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }];
test('d: on her back frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await dragon(page); await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 275; });
  const ready = async (id: string): Promise<void> => { await idle(page); await fresh(page); await page.evaluate((s) => { window.__game.shape(s as 'free'); }, id); };
  for (const a of MOVES) { await ready('mount'); await strip(page, 'mount', a, 333); }
  for (const [k, n] of [['dragonBreath', 56], ['dragonRush', 50], ['bash', 30]] as const) { await ready('mount'); await strip(page, 'mount', { name: k, n, has: [k], keys: tap(await code(page, k)) }, 333); await page.waitForTimeout(300); }
  await ready('free'); const c = await code(page, 'shape'); await strip(page, 'mount', { name: 'shape', n: 24, every: 1, has: ['shape'], keys: async (p) => { await p.keyboard.down('ArrowDown'); await p.keyboard.press(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.up('ArrowDown'); } }, 333);
  expect(errors).toEqual([]); await page.context().close();
});

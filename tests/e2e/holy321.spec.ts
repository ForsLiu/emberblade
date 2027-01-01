import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 321: a 圣骑士 by real keys: 转职 in the 修炼场 panel; down on a knee till three candles burn, a 普攻 with the ray after each blow, struck in the middle of 祈祷 and all of them out; 审判之锤 with its three
// small ones; every action in his own plate frame by frame (`321_paladin_<action>.png`); his face, the HUD, the boxes.
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (k) => { const g = window.__game.game; g.stepN = k; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state().holy)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/321_d_${name}.png`, clip: { x: 0, y: 0, width: 960, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const row = (page: Page, dx: number[], act = false): Promise<void> => page.evaluate(([at, a]) => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 300; G.hero.face = 1; G.hero.hp = G.hero.maxHp; G.hero.mp = G.hero.maxMp; for (const k of Object.keys(G.hero.cds)) G.hero.cds[k] = 0; for (const d of at) { G.dojo.spawn('skeleton', { act: a }); const m = G.ents.filter((e: any) => e.kind === 'skeleton').at(-1); m.x = 300 + d; m.y = G.hero.y + (d % 3) * 4; m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; m.face = -1; } }, [dx, act] as const);
const hits = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.dojo.stats().moves[s]?.hits ?? 0, k);

test('d: a 圣骑士: 祈祷 to three, a 普攻 with the light in it, struck and all of them out', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '圣骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [pray, hammer, revive] = await Promise.all(['pray', 'lightHammer', 'revive'].map((k) => code(page, k))); const on = (): Promise<number> => page.evaluate(() => window.__game.state().holy.n);
  await row(page, [34]); await shot(page, `h.state === 'idle'`, 'rest'); await page.keyboard.down(pray); await shot(page, `h.state === 'charge' && h.st > 0.3`, 'kneel'); await shot(page, `q.n === 1`, 'one'); await shot(page, `q.n === 3 && q.sinceLit > 0.1`, 'three'); await page.keyboard.up(pray); await idle(page); expect(await on()).toBe(3);
  await page.keyboard.down('KeyX'); await shot(page, `E.dojo.stats().moves.holy?.hits > 0`, 'ray'); await expect.poll(() => hits(page, 'atk3')).toBeGreaterThan(0); await page.keyboard.up('KeyX'); await idle(page); expect(await hits(page, 'holy')).toBeGreaterThanOrEqual(3);
  await row(page, [90, 130, 170]); await page.keyboard.down(hammer); await shot(page, `h.state === 'charge' && h.st > 1.05`, 'hammer'); await page.keyboard.up(hammer); await shot(page, `h.mkey === 'lightHammer' && h.mt > 0.12`, 'hammer_small'); await idle(page);
  await page.mouse.move(116 * 2.667, 35 * 2.667); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/321_d_box.png` }); await page.mouse.move(900, 400);
  // somebody who strikes, in the middle of it: out they go
  await row(page, [34], true); await page.evaluate(() => new Promise<void>((done) => { const look = (): void => { if (window.__game.ents.some((e: any) => e.kind === 'skeleton' && e.state === 'wind')) done(); else requestAnimationFrame(look); }; look(); })); await page.keyboard.down(pray); await shot(page, `q.sinceOut > 0.12 && q.sinceOut < 1`, 'out'); await page.keyboard.up(pray); expect(await on()).toBe(0);
  await row(page, []); await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.hp = h.maxHp * 0.4; }); await page.keyboard.down(revive); await shot(page, `E.state().pressed?.n === 3`, 'revive'); await page.keyboard.up(revive); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('祈祷'); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/321_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});

const MOVES: Act[] = [{ name: 'chain', n: 90, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'run', n: 20, has: ['walk'], keys: hold('ArrowRight'), up: 'ArrowRight' }, { name: 'air', n: 40, has: ['air'], keys: async (p) => { await p.keyboard.press('Space'); await steps(p, 12); await p.keyboard.press('KeyX'); } },
  { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'guard', n: 20, has: ['guard'], keys: hold('KeyA'), up: 'KeyA' }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
test('d: a 圣骑士 frame by frame in his own plate', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('paladin'); G.dojo.set({ lv: 20 }); G.dojo.set({ hero: { learnAll: true } }); });
  for (const a of MOVES) await strip(page, 'paladin', a, 321);
  for (const [k, n, held] of [['pray', 110, true], ['bash', 32, false], ['maul', 60, false], ['swath', 80, false]] as const) { await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); const key = await code(page, k); await strip(page, 'paladin', { name: k, n, every: held ? 4 : 2, has: [held ? 'charge' : k], keys: held ? hold(key) : tap(key), ...(held ? { up: key } : {}) }, 321); }
  expect(errors).toEqual([]); await page.context().close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 320: every action of the 骑士 (no branch) frame by frame in the 修炼场, a picture of every second step (`320_knight_<action>.png`), by real keys but for being struck; the same 普攻 of the
// four classes before him to lay beside his. The pictures are for people; what the poses must keep to is tests/draw/knight320.test.ts.
const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (k) => { const g = window.__game.game; g.stepN = k; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const dashTap = async (p: Page): Promise<void> => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); };
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const CHAIN: Act = { name: 'chain', n: 90, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' };
const MOVES: Act[] = [CHAIN,
  { name: 'dash', n: 48, has: ['run', 'dash'], keys: async (p) => { await dashTap(p); await steps(p, 12); await p.keyboard.press('KeyX'); }, up: 'ArrowRight' },
  { name: 'air', n: 60, has: ['air', 'idle'], keys: async (p) => { await p.keyboard.press('Space'); await steps(p, 12); await p.keyboard.press('KeyX'); } },
  { name: 'idle', n: 60, has: ['idle'] }, { name: 'walk', n: 40, has: ['walk'], keys: hold('ArrowRight'), up: 'ArrowRight' }, { name: 'run', n: 40, has: ['run'], keys: dashTap, up: 'ArrowRight' },
  { name: 'jump', n: 56, has: ['jump', 'idle'], keys: tap('Space') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'guard', n: 24, has: ['guard'], keys: hold('KeyA'), up: 'KeyA' },
  { name: 'hurt', n: 28, has: ['hurt', 'idle'], set: { state: 'hurt', st: 0, stun: 0.35, vx: -60 } }, { name: 'thrown', n: 120, has: ['air', 'down', 'getup', 'idle'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } },
];
/** Each skill, how many steps, whether held so long. */
const SKILLS: readonly [string, number, boolean?][] = [['bash', 32], ['maul', 60], ['swath', 80], ['lightHammer', 70, true], ['revive', 80, true], ['sunder', 38], ['chains', 40], ['dragonBreath', 46], ['dragonRush', 44]];
const ready = (p: Page): Promise<void> => p.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; h.hp = h.maxHp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; });

test('d: the 骑士 frame by frame: 普攻, 冲锋, 坠盾, 举盾, what is no blow', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { window.__game.cls('knight'); });
  for (const a of MOVES) await strip(page, 'knight', a, 320);
  for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate((id) => { window.__game.cls(id); }, c); await strip(page, c, { ...CHAIN, n: 60, has: ['atk1'] }, 320); }
  expect(errors).toEqual([]); await page.context().close();
});
test("d: the 骑士's skills frame by frame", async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); });
  const rest = async (): Promise<void> => { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await ready(page); };
  for (const [k, n, held] of SKILLS) { await rest(); const key = await code(page, k); expect(key, k).toBeTruthy(); await strip(page, 'knight', { name: k, n, has: [held ? 'charge' : k], keys: held ? hold(key) : tap(key), ...(held ? { up: key } : {}) }, 320); }
  await rest(); const key = await code(page, 'lightHammer'); await strip(page, 'knight', { name: 'hammerDown', n: 24, every: 1, has: ['lightHammer'], keys: async (p) => { await p.keyboard.down(key); await steps(p, 50); await p.keyboard.up(key); } }, 320);
  expect(errors).toEqual([]); await page.context().close();
});
test('d: the same body on the class card and the equipment panel, his face on the HUD; three pushed in a 冲锋 are seen as three', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle'); await page.evaluate(() => { window.__game.cls('knight'); });
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents as any[]) if (e.kind === 'post') e.remove = true; G.hero.x = 300; G.hero.face = 1; for (const d of [70, 74, 78]) { G.dojo.spawn('skeleton', { act: false }); const m = G.ents.filter((e: any) => e.kind === 'skeleton').at(-1); m.x = 330 + d; m.y = G.hero.y + (d - 74); m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; } });
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.down('ArrowRight'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('run'); await page.keyboard.press('KeyX');
  const xs = await page.evaluate(() => new Promise<number[]>((done) => { const look = (): void => { const G = window.__game, h = G.hero; if (h.mkey === 'dash' && h.mt > 0.22) { G.game.frozen = true; done(G.ents.filter((e: any) => e.kind === 'skeleton').map((e: any) => e.x - h.x)); } else requestAnimationFrame(look); }; look(); }));
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/320_d_push.png` }); await page.evaluate(() => { window.__game.game.frozen = false; }); await page.keyboard.up('ArrowRight');
  xs.sort((a, b) => a - b); expect(xs[1] - xs[0]).toBeGreaterThan(3); expect(xs[2] - xs[1]).toBeGreaterThan(3);
  await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/320_d_equip.png` });
  await openGame(page, '?dev'); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]'); await expect(page.locator('#clsCards [data-cls="knight"]')).toBeVisible(); await page.screenshot({ path: `${SHOTS}/320_d_cards.png` });
  expect(errors).toEqual([]); await ctx.close();
});

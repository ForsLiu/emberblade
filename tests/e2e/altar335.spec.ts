import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 335: 行走圣坛 in the 修炼场 by real keys: opened, lit by his own blows, 圣域 laid beside it, what a 圣光护盾 leaves, 祈祷 at a press, 复苏 on his feet; 黎明降临, the slit, the column, an enemy's warning in sight; the
// words; both moves frame by frame. At most 1500 canvas calls a frame.
type E = any;
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/335_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 圣骑士, `n` skeletons before him. */
async function hall(page: Page, n: number): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '圣骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.save.bar.splice(0, 14, 'altar', 'pray', 'revive', 'aegis', 'sanctum', 'maul', 'swath', 'lightRush', 'lightHammer', 'guard', ...Array(4).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 455 + i * 34, y: 226 + [0, 12, -10, 8, -6][i % 5], face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 410, y: 226, face: 1 }); });
  return async (k) => { await idle(page); const key = await code(page, k), c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const beats = (page: Page): Promise<number> => page.evaluate(() => (window.__game.state() as E).altar?.beats ?? -1);

test('d: 行走圣坛 opened and lit, 圣域, a 护盾 burst, 祈祷, 复苏; 黎明降临', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 3);
  await key('altar'); await shot(page, `h.mkey === 'altar' && h.mt > 0.34`, 'open'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('altar'); await shot(page, 's.altar.beats === 0', 'rest');
  await page.keyboard.down('KeyX'); await shot(page, 's.altar.beats >= 1 && s.altar.lit > 0.1 && s.altar.lit < 0.25', 'lit'); await page.keyboard.up('KeyX'); expect(await page.evaluate(() => window.__game.dojo.stats().moves.sanctum?.hits ?? 0)).toBeGreaterThan(0);
  await key('pray'); await shot(page, 's.holy.n === 3', 'prayed'); await key('sanctum'); await idle(page); await page.evaluate(() => { window.__game.hero.x -= 130; }); await key('maul'); await shot(page, 'h.slammed && h.mkey === "maul"', 'maul'); await key('swath'); await idle(page);
  await page.evaluate(() => { window.__game.hero.x -= 60; }); await key('aegis'); await expect.poll(() => page.evaluate(() => !!(window.__game.state() as E).ward)).toBe(true); await shot(page, '!s.ward && s.grounds > 0', 'burst'); await shot(page, `s.grounds > 0 && h.state === 'idle'`, 'shard'); const n = await beats(page);
  await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.cds.revive = 0; h.hp = h.maxHp * 0.4; }); const rev = await code(page, 'revive'); await page.keyboard.down(rev); await page.keyboard.down('ArrowRight'); await shot(page, `s.pressed?.walks && s.pressed.n >= 2 && h.vx > 5`, 'walking'); await page.keyboard.up('ArrowRight'); await page.keyboard.up(rev); await idle(page); expect(await beats(page)).toBeGreaterThan(n);
  await page.evaluate(() => { const G = window.__game; G.hero.x = 420; G.hero.y = 226; G.awakeSet?.({ store: 36 }); }); await key('altar'); await shot(page, `h.mkey === 'altar' && h.mt > 0.5`, 'slit'); await shot(page, `h.mkey === 'altar' && h.mt > 0.75`, 'flames'); await shot(page, 's.dawned && s.dawned.t > 0.03', 'down'); await shot(page, 's.dawned && s.dawned.t > 0.3', 'stands'); await shot(page, 's.dawned && s.dawned.t > 0.85', 'gone'); await idle(page);
  expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 }); await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="altar"] .tipName'); await expect(page.locator('#skillTip')).toContainText('黎明降临：每祈祷一拍，晨光多 35%。'); await page.screenshot({ path: `${SHOTS}/335_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 黎明降临 with somebody big winding up: the warning in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 1);
  await key('altar'); await idle(page); await page.evaluate(() => { const G = window.__game; G.ents.find((e: E) => e.kind === 'skeleton').remove = true; G.dojo.spawn('golem', { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + 60, y: G.hero.y, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 99, brkCd: 99 }); });
  await page.evaluate(() => { const G = window.__game, id = setInterval(() => { const m = G.ents.find((e: E) => e.kind === 'golem'); if (G.hero.mkey === 'altar' && G.hero.mt > 0.8 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('altar'); await shot(page, `s.dawned && s.dawned.t > 0.02 && G.ents.some((e) => e.kind === 'golem' && e.state === 'wind')`, 'warning'); expect(errors).toEqual([]); await ctx.close();
});

test('d: six skeletons, three 圣域, a beat every quarter second and 黎明降临: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await hall(page, 6);
  await key('altar'); for (let i = 0; i < 3; i++) await key('sanctum'); await key('pray'); await idle(page); await page.evaluate(() => { (window as any).__calls.frames = []; }); await key('swath'); await key('lightRush'); await page.keyboard.down('KeyX'); await page.waitForTimeout(1500); await page.keyboard.up('KeyX'); await key('altar'); await expect.poll(() => page.evaluate(() => !!(window.__game.state() as E).dawned)).toBe(true); await idle(page);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[335] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

test('d: the two moves frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('paladin'); G.dojo.set({ lv: 40 }); G.dojo.set({ hero: { learnAll: true, infMp: true } }); if (!G.save.bar.includes('altar')) G.save.bar[0] = 'altar'; });
  const k = await code(page, 'altar'); await page.evaluate(() => { const h = window.__game.hero; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); await strip(page, 'paladin', { name: 'altar', n: 40, every: 2, has: ['altar'], keys: tap(k) }, 335); await idle(page); await strip(page, 'paladin', { name: 'altarOut', n: 136, every: 7, has: ['altar'], keys: tap(k) }, 335); expect(errors).toEqual([]); await page.context().close();
});

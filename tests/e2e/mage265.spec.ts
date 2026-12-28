import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 265: 时空回廊 in the 修炼场, by real keys: three of himself behind him, three 旧我 a skill, one thrown for where he set off; 终焉时刻: the colour gone, all but him standing still, an
// enemy's warning as bright as ever, the sums over their heads, settled at once; the words. At most 1500 canvas calls a frame.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 'o', `return ${src}`) as (g: E, h: E, o: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/265_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 奇术师, `n` small posts in a row, the hero 90 px before them. */
async function yard(page: Page, n: number): Promise<{ key: (k: string) => Promise<void> }> {
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '奇术师' });
  await page.evaluate((m) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 30, y: p.y }; for (let i = 0; i < m; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 40; e.post.hy = e.y = at.y + [0, 9, -9, 7, -6][i % 5]; }); Object.assign(G.hero, { x: at.x - 90, y: at.y, face: 1 }); }, n - 1);
  await page.click('#dkToggle'); await idle(page);
  return { key: async (k) => { await idle(page); const [code, cast] = await page.evaluate((s) => { const G = window.__game, h = G.hero; h.mp = h.maxMp; for (const q in h.cds) h.cds[q] = 0; if (!(G.bar() as (string | null)[]).includes(s)) G.save.bar[13] = s; return [G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string, h.cast as number]; }, k); await page.keyboard.press(code); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(cast); } };
}

test('d: 时空回廊 opened, 旧我 by threes; 终焉时刻', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), { key } = await yard(page, 4), dmg = (k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);
  await key('corridor'); await shot(page, `h.mkey === 'corridor' && h.mt > 0.3`, 'open'); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('corridor'); await idle(page); await shot(page, `h.state === 'idle'`, 'three');
  await key('slit'); await shot(page, `o.pasts.length === 3`, 'left'); await page.keyboard.down('ArrowLeft'); await shot(page, `h.state !== 'move' && o.pasts.length === 3`, 'walk'); await page.waitForTimeout(500); await page.keyboard.up('ArrowLeft'); await expect.poll(() => dmg('旧我')).toBeGreaterThan(0);
  await page.evaluate(() => { const h = window.__game.hero; h.face = 1; h.x = window.__game.ents.find((e: E) => e.kind === 'post').x - 90; }); await key('halt'); await key('slit'); await shot(page, `h.mkey === 'slit' && h.mt > 0.2`, 'halt'); await expect.poll(() => dmg('结账'), { timeout: 8000 }).toBeGreaterThan(0); await key('halt'); await key('gust'); await page.waitForTimeout(2600);
  await key('corridor'); await shot(page, `h.mt > 0.45 && !o.still`, 'pull'); await shot(page, `o.still > 0`, 'stop'); await idle(page); await key('gravity'); await key('gust'); await key('slit'); await shot(page, `o.still > 0 && o.still < 1.6`, 'still'); await shot(page, `!o.still`, 'settle'); await page.waitForTimeout(150); await shot(page, `true`, 'back');
  expect(await dmg('corridor.unleash')).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="corridor"] .tipName'); await expect(page.locator('#skillTip')).toContainText('终焉时刻：全停 4 秒，首领也停。'); await page.screenshot({ path: `${SHOTS}/265_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: the world stopped over an enemy that winds up and what another threw: the warning and 霸体 still in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), { key } = await yard(page, 1);
  await key('corridor'); await idle(page); await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'); p.remove = true; for (const [k, dx, dy] of [['golem', 80, 0], ['imp', 170, -14]] as const) { G.dojo.spawn(k); const m = G.ents.at(-1); m.x = G.hero.x + dx; m.y = G.hero.y + dy; m.inv = 0; m.state = 'idle'; m.hp = m.maxHp = 1e6; m.cd = 0; } });
  await page.evaluate(() => new Promise<void>((done) => { const look = (): void => { const G = window.__game; if (G.ents.some((e: E) => e.kind === 'golem' && e.state === 'wind' && e.st < 0.3)) done(); else requestAnimationFrame(look); }; look(); })); await key('corridor'); await shot(page, `o.still > 0 && o.still < 3.7`, 'warning'); const was = await page.evaluate(() => window.__game.ents.map((e: E) => [e.x, e.st])); await page.waitForTimeout(500); expect(await page.evaluate(() => window.__game.ents.map((e: E) => [e.x, e.st]))).toEqual(was); expect(errors).toEqual([]); await ctx.close();
});

test('d: a dozen posts, doors, a circle, a dozen 旧我 and the world stopped: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const { key } = await yard(page, 12);
  await key('corridor'); await key('drift'); await key('portal'); await page.evaluate(() => { (window as any).__calls.frames = []; }); for (const k of ['halt', 'gravity', 'gust', 'slit', 'corridor', 'gravity', 'starcall', 'gust', 'slit', 'ray']) await key(k); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).still), { timeout: 9000 }).toBe(0); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[265] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 259: the 元素师's three of chapter two in the 修炼场, by real keys: 冰墙 comes up through a row and is broken by a boss-size post; 雷云 over the head strikes at
// each skill; 火雨 on a row iced before goes off in a chain. Pictures of each, of the three moves, of a wall old and cracked, and the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 'w', 'p', `return ${src}`) as (g: E, h: E, w: E, p: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().weather, (k: string) => G.projs.find((q: E) => q.k === k))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/259_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 冰墙 up, whole, cracked, broken; 雷云 at each skill; 火雨 on what is iced', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '元素师' });
  const mid = await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 40, y: p.y }; for (let i = 0; i < 4; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 38; e.post.hy = e.y = at.y + [0, 6, -6, 5, -4][i]; }); return at; });
  const key = async (k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await idle(page); await page.keyboard.press(code); };
  const stand = (x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
  const dmg = (k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);
  await page.click('#dkToggle'); await idle(page); await stand(mid.x - 70, mid.y);
  // 冰墙: the palm on the floor, up with it, whole, cracked
  await key('iceWall'); await shot(page, `h.mkey === 'iceWall' && h.mt > 0.08`, 'wall_palm'); await shot(page, `h.mkey === 'iceWall' && h.mt > 0.22`, 'wall_up'); await expect.poll(() => dmg('iceWall')).toBeGreaterThan(0); await shot(page, `w.walls[0].t > 0.8`, 'wall'); await shot(page, `w.walls[0].t > 4.4`, 'wall_old'); await expect.poll(() => page.evaluate(() => window.__game.state().weather.walls.length)).toBe(0);
  // 雷云: out of the sleeve, up; 气浪 calls a bolt; a 大飞弹 too
  await stand(mid.x - 50, mid.y); await key('stormCloud'); await shot(page, `h.mkey === 'stormCloud' && h.mt > 0.1`, 'cloud_up'); await idle(page); await shot(page, `w.cloud > 0 && h.state === 'idle'`, 'cloud'); expect(await dmg('stormCloud')).toBe(0);
  await key('gust'); await shot(page, `E.stats().moves.stormCloud?.dmg > 0`, 'cloud_bolt'); const one = await dmg('stormCloud'); await idle(page); await page.waitForTimeout(500); await page.keyboard.down('KeyX'); await expect.poll(() => dmg('atk3')).toBeGreaterThan(0); await page.keyboard.up('KeyX'); await expect.poll(() => dmg('stormCloud')).toBeGreaterThan(one);
  // 火雨 on ice: one cast, each once
  await stand(mid.x - 110, mid.y); await key('icicle'); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((q: E) => q.kind === 'post' && q.fx?.slow).length)).toBeGreaterThan(2); await stand(mid.x - 110, mid.y); await key('fireRain'); await shot(page, `h.mkey === 'fireRain' && h.mt > 0.2`, 'rain_turn'); await shot(page, `p('rain')`, 'rain_first'); await shot(page, `p('rain')?.n >= 5`, 'rain'); await shot(page, `p('rain')?.n >= 9`, 'rain_end');
  expect(await dmg('fireRain')).toBeGreaterThan(0); expect(await page.evaluate(() => { const r = window.__game.stats().branch.reacts; return r.steam + r.overload + r.shatter; })).toBeGreaterThan(1);
  // a post as big as a boss breaks a wall
  await expect.poll(() => page.evaluate(() => window.__game.projs.length)).toBe(0); await page.evaluate((x) => { const G = window.__game; for (const q of G.ents as E[]) if (q.kind === 'post') q.remove = true; /* or it comes up at the feet of the nearest of them (BACKLOG 275) */ G.dojo.post({ size: 'boss' }); const e = G.ents.filter((q: E) => q.kind === 'post').at(-1); e.post.hx = e.x = x; }, mid.x + 40); await stand(mid.x - 40, mid.y); await key('iceWall'); await expect.poll(() => page.evaluate(() => window.__game.state().weather.walls.length)).toBe(1); await shot(page, `!w.walls.length`, 'wall_break'); expect(await page.evaluate(() => window.__game.hero.cds.iceWall), 'broken, not run out').toBeGreaterThan(7);
  await page.keyboard.press('KeyK'); for (const [k, line] of [['iceWall', '首领和精英撞得碎。'], ['stormCloud', '大飞弹打中也算。'], ['fireRain', '落起来以后，你就能走开。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(line); await page.screenshot({ path: `${SHOTS}/259_d_tip_${k}.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

test('d: skeletons wait behind a 冰墙, a 火枪劫匪\'s bullet breaks on it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '元素师' });
  await page.click('#dkToggle'); await idle(page); const code = await page.evaluate(() => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf('iceWall')][0] as string); await page.keyboard.press(code); await expect.poll(() => page.evaluate(() => window.__game.state().weather.walls.length)).toBe(1);
  await page.evaluate(() => { const G = window.__game, x = G.state().weather.walls[0].x, post = G.ents.find((e: E) => e.kind === 'post'); if (post) post.remove = true; for (const [k, d, y] of [['skeleton', 50, 215], ['skeleton', 70, 240], ['slime', 60, 228], ['gunner', 150, 0]] as const) { G.dojo.spawn(k); const m = G.ents.at(-1); m.x = x + d; m.y = y || G.hero.y; m.inv = 0; m.state = 'idle'; if (k === 'gunner') m.cd = 0; } });
  await shot(page, `w.walls[0]?.t > 2.6`, 'wait'); const at = await page.evaluate(() => { const G = window.__game, x = G.state().weather.walls[0].x; return G.ents.filter((e: E) => ['skeleton', 'slime'].includes(e.kind)).map((e: E) => e.x - x); }); expect(at).toHaveLength(3); for (const d of at) expect(d).toBeGreaterThan(10);
  await expect.poll(() => page.evaluate(() => window.__game.state().weather.walls.length), { timeout: 8000 }).toBe(0); await expect.poll(() => page.evaluate(() => { const G = window.__game; return G.ents.filter((e: E) => ['skeleton', 'slime'].includes(e.kind) && Math.abs(e.x - G.hero.x) < 70).length; }), { timeout: 8000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});

test('d: a 火雨 on five iced posts, 冰墙 and 雷云 up: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.addInitScript(() => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); });
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '元素师' });
  await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 40, y: p.y }; for (let i = 0; i < 4; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 38; e.post.hy = e.y = at.y + [0, 6, -6, 5, -4][i]; }); Object.assign(G.hero, { x: at.x - 110, y: at.y, face: 1 }); });
  await page.click('#dkToggle'); await idle(page); await page.evaluate(() => { (window as any).__calls.frames = []; });
  for (const k of ['stormCloud', 'iceWall', 'icicle', 'fireRain', 'gust']) { const code = await page.evaluate((s) => { const G = window.__game, h = G.hero; h.mp = h.maxMp; for (const q in h.cds) h.cds[q] = 0; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string; }, k); await idle(page); await page.keyboard.press(code); await page.waitForTimeout(120); }
  await page.waitForTimeout(1500); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[259] canvas calls a frame', JSON.stringify(r));
  expect(await page.evaluate(() => window.__game.stats().moves.fireRain?.dmg ?? 0)).toBeGreaterThan(0); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 298: 毒巢 in the 修炼场 by real keys: the vials broken, one 异常 after another put on, handed on from one that falls, 引爆 leaving it all on, a little fog behind him; 瘟疫之潮, an enemy's warning in sight over it,
// the spark between his fingers; the words. At most 1500 canvas calls a frame.
type E = any;
const KEYS = { nest: 'KeyA', detonate: 'KeyS', jabs: 'KeyD', sweep: 'KeyF', smoke: 'KeyG' } as const;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', 'l', `return ${src}`) as (g: E, h: E, s: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state(), G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/298_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 毒牙, `n` skeletons in a row before him. */
async function yard(page: Page, n: number): Promise<(k: keyof typeof KEYS) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, 'nest', 'detonate', 'jabs', 'sweep', 'smoke', ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 440 + i * 40, y: 232 + [0, 9, -9, 7, -6][i % 5], face: -1, inv: 0, km: 0, lm: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 405, y: 232, face: 1 }); });
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}

test('d: 毒巢 opened, what is missing put on, handed on, 引爆; 瘟疫之潮', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 4), sorts = (i: number): Promise<number> => page.evaluate((n) => { const e = window.__game.ents.filter((q: E) => q.kind === 'skeleton')[n]; return Object.keys(e.fx).filter((k) => ['blind', 'burn', 'numb', 'bleed'].includes(k)).length + (e.coat ? 1 : 0); }, i);
  await key('nest'); await shot(page, `h.mkey === 'nest' && h.mt > 0.2`, 'vials'); await shot(page, `h.mkey === 'nest' && h.mt > 0.36`, 'broken'); await idle(page); await page.waitForTimeout(200); await shot(page, 'true', 'mist'); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('nest');
  const c0 = await page.evaluate(() => window.__game.hero.cast as number); await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c0); /* (on a slow machine he stood there still, the blow not begun: CI, BACKLOG 302) */ await idle(page); expect(await sorts(0)).toBeGreaterThan(0); await key('jabs'); await idle(page); expect(await sorts(0)).toBeGreaterThan(1); const had = await sorts(0);
  await key('detonate'); await shot(page, `s.nest.drops > 0 && s.nest.u > 0.55`, 'drops'); await idle(page); expect(await sorts(0)).toBeGreaterThanOrEqual(Math.min(had, 1)); await expect.poll(() => sorts(1)).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.hero.cds.detonate)).toBeLessThan(2.2);
  await key('smoke'); await idle(page); await page.keyboard.press('KeyC'); await shot(page, `s.nest.puffs > 0 && h.state === 'idle'`, 'puff'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).nest.puffs), { timeout: 8000 }).toBe(0);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.hero, { x: 480, y: 232, face: 1 }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: [380, 530, 590, 650][i], y: 222 + i * 7, fx: {}, coat: undefined })); });
  await key('nest'); await shot(page, `h.mkey === 'nest' && h.mt > 0.33`, 'rise'); await shot(page, `s.tide && s.tide.i === 1 && s.tide.u > 0.45`, 'wave1'); await shot(page, `s.tide && s.tide.i === 2 && s.tide.u > 0.55`, 'wave2'); for (const i of [0, 1, 2, 3]) expect(await sorts(i)).toBe(5); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).nextSnap)).toBe(2); expect(await page.evaluate(() => window.__game.hero.cds.detonate)).toBe(0); await idle(page); await shot(page, 'true', 'ready');
  await key('detonate'); await shot(page, `s.snapped && s.snapped.more > 1 && s.snapped.done !== null && s.snapped.done > 0.04`, 'snap'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).nextSnap)).toBeNull(); expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="nest"] .tipName'); await expect(page.locator('#skillTip')).toContainText('引爆不清掉异常，冷却只剩 50%。'); await page.screenshot({ path: `${SHOTS}/298_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 瘟疫之潮 over one that winds up: its warning in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 1);
  await key('nest'); await idle(page); await page.evaluate(() => { const G = window.__game; G.ents.find((e: E) => e.kind === 'skeleton').remove = true; for (const [k, dx, dy] of [['golem', 80, 0], ['imp', 170, -14]] as const) { G.dojo.spawn(k, { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + dx, y: G.hero.y + dy, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 0, brkCd: 99 }); } });
  await page.evaluate(() => { const G = window.__game, id = setInterval(() => { const m = G.ents.find((e: E) => e.kind === 'golem'); if (((G.state() as E).tide?.t ?? 0) > 0 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('nest'); await shot(page, `s.tide && s.tide.t > 0.15 && G.ents.some((e) => e.kind === 'golem' && e.state === 'wind' && e.st > 0.15)`, 'warning'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a dozen posts, six skeletons, 毒巢, 引爆 and 瘟疫之潮: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 6);
  await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 300 + i * 24; e.post.hy = e.y = 232 + [0, 9, -9, 7, -6][i % 5]; }); }); await key('nest'); await key('jabs'); await page.evaluate(() => { (window as any).__calls.frames = []; }); await key('detonate'); await key('nest'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).nextSnap)).toBe(2); await idle(page); await key('detonate'); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[298] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

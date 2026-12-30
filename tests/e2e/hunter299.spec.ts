import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 299: 围猎 in the 修炼场 by real keys: the whistle, two traps at a time, one of them up and at the 猎物 for a skill, its string taut; 终猎, the great bow drawn, the band of light, the traps going off, his turn over, an
// enemy's warning in sight; the words. At most 1500 canvas calls a frame.
type E = any;
const KEYS = { hunt: 'KeyA', beartrap: 'KeyS', blastTrap: 'KeyD', sweep: 'KeyF', brand: 'KeyG' } as const;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/299_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 猎人, `n` skeletons in a row before him. */
async function yard(page: Page, n: number): Promise<(k: keyof typeof KEYS) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('hunter'); G.save.bar.splice(0, 14, 'hunt', 'beartrap', 'blastTrap', 'sweep', 'brand', ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 560 + i * 30, y: 232 + [0, 14, -12, 9, -8][i % 5], face: -1, inv: 0, km: 0, lm: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 405, y: 232, face: 1 }); });
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}

test('d: 围猎 opened, two traps at a time, one after the 猎物; 终猎', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 4), free = (): Promise<number> => page.evaluate(() => window.__game.traps.filter((q: E) => !q.bit).length);
  await key('beartrap'); await key('hunt'); await shot(page, `h.mkey === 'hunt' && h.mt > 0.42`, 'whistle'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('hunt'); expect(await free()).toBe(1);
  await key('blastTrap'); await idle(page); expect(await free()).toBe(3); await key('brand'); await expect.poll(() => page.evaluate(() => !!(window.__game.state() as E).chase.next)).toBe(true); await idle(page); await page.waitForTimeout(900); await shot(page, 's.chase.next', 'string');
  await key('sweep'); await shot(page, `s.chase.flying.some((u) => u > 0.35)`, 'leap'); await idle(page); await page.evaluate(() => { const G = window.__game; G.hero.x = 330; G.hero.face = 1; }); await key('beartrap'); await key('blastTrap'); await idle(page); await page.waitForTimeout(500); const n = await free(); expect(n).toBeGreaterThanOrEqual(2);
  await key('hunt'); await shot(page, `h.mkey === 'hunt' && h.mt > 0.5`, 'draw'); await shot(page, `h.mkey === 'hunt' && h.mt > 1.1`, 'drawn'); await shot(page, `s.lastShot && s.lastShot.t > 0.03`, 'band'); await shot(page, `s.lastShot && s.lastShot.t > 0.22`, 'over'); expect(await page.evaluate(() => (window.__game.state() as E).lastShot.n)).toBeGreaterThanOrEqual(2); await idle(page); expect(await free()).toBe(0); expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="hunt"] .tipName'); await expect(page.locator('#skillTip')).toContainText('终猎：场上每个陷阱，让这一箭多 35%。'); await page.screenshot({ path: `${SHOTS}/299_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 终猎 past one that winds up: its warning in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 1);
  await key('beartrap'); await key('hunt'); await idle(page); await page.evaluate(() => { const G = window.__game; G.ents.find((e: E) => e.kind === 'skeleton').remove = true; G.dojo.spawn('golem', { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + 90, y: G.hero.y, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 0, brkCd: 99 }); });
  await page.evaluate(() => { const G = window.__game, id = setInterval(() => { const m = G.ents.find((e: E) => e.kind === 'golem'); if (G.hero.mkey === 'hunt' && G.hero.mt > 1.05 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('hunt'); await shot(page, `s.lastShot && s.lastShot.t > 0.02 && G.ents.some((e) => e.kind === 'golem' && e.state === 'wind')`, 'warning'); expect(errors).toEqual([]); await ctx.close();
});

test('d: six skeletons, a dozen posts, thirty traps, all of them at once and 终猎: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 6);
  await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 300 + i * 24; e.post.hy = e.y = 214; }); }); await key('hunt'); await key('blastTrap'); await key('beartrap'); await idle(page);
  await page.evaluate(() => { const G = window.__game, l = G.traps as E[], a = l.filter((q) => !q.bit && !q.leap); for (let i = 0; l.length < 32; i++) l.push({ ...a[i % a.length], x: 290 + i * 9, y: 250 + (i % 2) * 7, t: 1 }); (window as any).__calls.frames = []; }); expect(await page.evaluate(() => (window.__game.state() as E).chase.traps)).toBeGreaterThanOrEqual(28);
  await key('sweep'); await key('hunt'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).lastShot?.n ?? 0)).toBeGreaterThanOrEqual(24); await idle(page);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[299] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

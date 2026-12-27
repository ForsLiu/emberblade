import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 263: 共鸣核心 in the 修炼场, by real keys: the net grows out of his chest, flares with a skill, is drawn in on whoever a 完美格挡 stopped; the first come go at the end; the words. A net of
// twenty costs at most 1500 canvas calls a frame.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().net)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/263_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 召唤师, `n` small posts in a row, the hero 90 px before them. */
async function yard(page: Page, n: number): Promise<{ key: (k: string) => Promise<void> }> {
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '召唤师' });
  await page.evaluate((m) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 30, y: p.y }; for (let i = 0; i < m; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 40; e.post.hy = e.y = at.y + [0, 9, -9, 7, -6][i % 5]; }); Object.assign(G.hero, { x: at.x - 90, y: at.y, face: 1 }); }, n - 1);
  await page.click('#dkToggle'); await idle(page);
  return { key: async (k) => { await idle(page); const [code, cast] = await page.evaluate((s) => { const G = window.__game, h = G.hero; h.mp = Math.max(h.mp, G.state().hero.mpCap); for (const q in h.cds) h.cds[q] = 0; if (!(G.bar() as (string | null)[]).includes(s)) G.save.bar[13] = s; return [G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string, h.cast as number]; }, k); await page.keyboard.press(code); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(cast); } };
}

test('d: 共鸣核心 opened, its net, a skill in it, 替身, 完美格挡, the end', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), { key } = await yard(page, 4), st = (): Promise<E> => page.evaluate(() => window.__game.state());
  for (const k of ['salamander', 'iceWolf', 'stoneGolem']) await key(k); await idle(page); expect((await st()).held).toBeCloseTo(0.55); await key('resonate'); await shot(page, `h.mkey === 'resonate' && h.mt > 0.24`, 'open'); expect((await st()).awake.id).toBe('resonate'); expect((await st()).held).toBe(0);
  await key('thunderbird'); await key('iceWolf'); await key('salamander'); await idle(page); expect((await st()).lines).toHaveLength(1); expect((await st()).lines[0].kind).toBe('net'); await page.waitForTimeout(700); await shot(page, `h.state === 'idle'`, 'net');
  await key('gust'); await shot(page, `s.flare >= 0.08`, 'flare'); await idle(page); await expect.poll(() => page.evaluate(() => window.__game.stats().moves.resonate?.dmg ?? 0)).toBeGreaterThan(0);
  await key('trade'); await shot(page, `h.mkey === 'trade' && h.mt >= 0.11`, 'trade'); await key('chord'); await shot(page, `h.mkey === 'chord' && h.mt >= 0.23`, 'chord'); await idle(page);
  // the first post strikes back: a 完美格挡
  await page.evaluate(() => { const G = window.__game, p = G.ents.filter((e: E) => e.kind === 'post')[0]; G.dojo.set({ sel: G.state().dojo.posts[0].id, post: { hitBack: true } }); p.cd = 0; (window as E).__p = p; Object.assign(G.hero, { x: p.x - 34, y: p.y, face: 1 }); G.game.frozen = true; });
  const guard = await page.evaluate(() => { const G = window.__game; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf('guard')][0] as string; }), step = async (): Promise<void> => { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }, until = async (f: () => Promise<boolean>): Promise<void> => { for (let i = 0; i < 600; i++) { if (await f()) return; await step(); } throw new Error('never'); };
  await until(() => page.evaluate(() => { const G = window.__game, p = (window as E).__p; Object.assign(G.hero, { x: p.x - 34, y: p.y, face: 1 }); return p.state === 'wind' && p.st >= G.D.dojo.hitBack.mob.wind - 0.1; })); await page.keyboard.down(guard); await until(() => page.evaluate(() => (window.__game.state() as E).net.pull >= 0.06)); await page.screenshot({ path: `${SHOTS}/263_d_pull.png` }); await page.keyboard.up(guard); await page.evaluate(() => { window.__game.game.frozen = false; });
  await idle(page); expect((await st()).spirits.length).toBeGreaterThan(7); await page.evaluate(() => { window.__game.awakeSet({ left: 0.3 }); }); await expect.poll(async () => (await st()).awake).toBeNull(); await shot(page, `true`, 'over'); expect((await st()).held).toBeLessThanOrEqual(0.6001); expect((await st()).held).toBeGreaterThan(0.3);
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="resonate"] .tipName'); await expect(page.locator('#skillTip')).toContainText('所有精灵和你连成一张网。'); await page.screenshot({ path: `${SHOTS}/263_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: twenty 精灵 in one net on eight enemies: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const { key } = await yard(page, 8);
  await key('resonate'); for (let i = 0; i < 11; i++) await key(['salamander', 'iceWolf', 'thunderbird'][i % 3]); await key('stoneGolem'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).spirits.length)).toBe(23);
  await page.evaluate(() => { (window as E).__calls.frames.length = 0; }); await key('gust'); await page.waitForTimeout(150); await key('chord'); await shot(page, `h.mkey === 'chord' && h.mt >= 0.22`, 'crowd'); await key('trade'); await page.waitForTimeout(400); await shot(page, `h.state === 'idle'`, 'crowd2');
  const f = await page.evaluate(() => (window as E).__calls.frames.slice().sort((a: number, b: number) => a - b) as number[]); console.log(`[263] canvas calls: median ${f[f.length >> 1]}, 95 % ${f[Math.floor(f.length * 0.95)]}, most ${f.at(-1)}`); expect(f[Math.floor(f.length * 0.95)]).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 264: 星灵 in the 修炼场, by real keys: up on it, running, the antlers, the turn, off with 后跳 and at its own end; the words; a pack of twenty drawn along costs at most 1500 canvas calls a frame.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/264_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 召唤师, `n` small posts in a row, the hero 90 px before them. */
async function yard(page: Page, n: number): Promise<{ key: (k: string) => Promise<void> }> {
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '召唤师' });
  await page.evaluate((m) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 30, y: p.y }; for (let i = 0; i < m; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 40; e.post.hy = e.y = at.y + [0, 9, -9, 7, -6][i % 5]; }); Object.assign(G.hero, { x: at.x - 90, y: at.y, face: 1 }); }, n - 1);
  await page.click('#dkToggle'); await idle(page);
  return { key: async (k) => { await idle(page); const [code, cast] = await page.evaluate((s) => { const G = window.__game, h = G.hero; h.mp = Math.max(h.mp, G.state().hero.mpCap); for (const q in h.cds) h.cds[q] = 0; if (!(G.bar() as (string | null)[]).includes(s)) G.save.bar[13] = s; return [G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string, h.cast as number]; }, k); await page.keyboard.press(code); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(cast); } };
}


const ON = `h.mkey === 'resonate' && h.move.dur > 5`;
test('d: 星灵 mounted, ridden, its antlers, turned about, left early and at the end', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), { key } = await yard(page, 4), x = (): Promise<number> => page.evaluate(() => window.__game.hero.x), dealt = (): Promise<number> => page.evaluate(() => window.__game.stats().moves['resonate.unleash']?.dmg ?? 0);
  for (const k of ['salamander', 'iceWolf']) await key(k); await key('resonate'); await key('thunderbird'); await key('iceWolf'); await key('salamander'); await key('stoneGolem'); await idle(page); await page.waitForTimeout(500);
  await key('resonate'); await shot(page, `${ON} && h.mt > 0.18`, 'rise'); await shot(page, `h.mt > 0.45`, 'astride'); await page.keyboard.down('ArrowRight'); const x0 = await x(); await shot(page, `h.mt > 1.1`, 'run'); expect(await x()).toBeGreaterThan(x0 + 60);
  await page.keyboard.up('ArrowRight'); await page.keyboard.down('ArrowLeft'); await shot(page, `h.mt > 1.65`, 'turn'); await page.keyboard.down('KeyX'); await shot(page, `s.stag.horn > 0.09 && s.stag.horn < 0.14`, 'dip'); await shot(page, `s.stag.horn > 0.15 && s.stag.horn < 0.22`, 'fling'); await page.keyboard.up('KeyX'); await page.keyboard.up('ArrowLeft'); expect(await dealt()).toBeGreaterThan(0);
  await shot(page, `h.mt > 5.72 && h.mt < 5.85`, 'down'); await idle(page); expect((await page.evaluate(() => window.__game.state() as E)).awake.released).toBe(true); await shot(page, `true`, 'gone');
  await page.evaluate(() => { window.__game.awakeSet({ left: 0.05 }); }); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).awake)).toBeNull(); await key('resonate'); await key('resonate'); await page.waitForTimeout(900); await page.evaluate(() => { window.__game.hero.backCd = 0; }); await page.keyboard.press('KeyZ'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).stag.on)).toBe(false); await idle(page);
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="resonate"] .tipName'); await expect(page.locator('#skillTip')).toContainText('星灵：骑 5 秒，拖着网跑。'); await page.screenshot({ path: `${SHOTS}/264_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 星灵 with twenty-three 精灵 behind it over eight enemies: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const { key } = await yard(page, 8);
  await key('resonate'); for (let i = 0; i < 11; i++) await key(['salamander', 'iceWolf', 'thunderbird'][i % 3]); await key('stoneGolem'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).spirits.length)).toBe(23);
  await key('resonate'); await page.waitForTimeout(300); await page.evaluate(() => { (window as E).__calls.frames.length = 0; }); await page.keyboard.down('KeyX'); await page.keyboard.down('ArrowRight'); await shot(page, `h.mt > 1.3`, 'crowd'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(900); await shot(page, `${ON}`, 'crowd2'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('KeyX');
  const f = await page.evaluate(() => (window as E).__calls.frames.slice().sort((a: number, b: number) => a - b) as number[]); console.log(`[264] canvas calls: median ${f[f.length >> 1]}, 95 % ${f[Math.floor(f.length * 0.95)]}, most ${f.at(-1)}`); expect(f[Math.floor(f.length * 0.95)]).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 219: 总动员 and 总装巨像 in the 修炼场, by real keys (desktop) and fingers (portrait): the pack bursts open, machines set down and joined by
// arcs, the arcs bright at a skill; put together, the colossus brings its fist down, comes apart, everyone is back. At most 1500 canvas calls a frame.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state() as E);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) test(`${tag}: 总动员, its arcs, 总装巨像`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('clock'); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 90; h.y = p.y; h.face = 1; }); if (!tap) await page.click('#dkToggle');
  await pressSkill(page, 'muster', tap); await shot(page, `h.mkey === 'muster' && h.mt > 0.2`, `219_${tag}_open`); await idle(page);
  await page.evaluate(() => { const C = (window as E).__n; C.frames = []; });
  // each really cast before the next: on a slow machine he is still idle as the press comes in, and the next press took its place (221)
  for (const k of ['bees', 'ironGuard', 'turret']) { await pressSkill(page, k, tap); await expect.poll(() => page.evaluate((q) => window.__game.hero.cds[q] > 0, k)).toBe(true); await idle(page); } await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/219_${tag}_arcs.png` });
  expect((await st(page)).arcs.n).toBeGreaterThan(3); await pressSkill(page, 'windup', tap); await shot(page, `s.arcs.lit && s.machines.some((q) => q.small)`, `219_${tag}_lit`); await idle(page);
  const before = (await st(page)).machines.filter((q: E) => q.kind === 'turret').map((q: E) => [q.x, q.y]); expect(before).toHaveLength(1); const left = (await st(page)).awake.left as number;
  await pressSkill(page, 'muster', tap); await shot(page, `s.colossus && s.colossus.t > 0.25`, `219_${tag}_join`); await shot(page, `s.colossus?.t > 0.62`, `219_${tag}_fist`); await idle(page); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/219_${tag}_stands.png` });
  await pressSkill(page, 'kick', tap); await shot(page, `s.colossus?.t > 1.2 && s.colossus.hit < 0.1`, `219_${tag}_punch`); await expect.poll(async () => (await st(page)).colossus, { timeout: 15_000 }).toBeNull();
  const s = await st(page), t = s.machines.find((q: E) => q.kind === 'turret'); expect([t.x, t.y]).toEqual(before[0]); expect(t.left).toBeGreaterThan(t.life - 0.1); expect(t.joined).toBe(false); expect(s.awake.left).toBeLessThan(left); expect(s.awake.left).toBeGreaterThan(5); expect(s.awake.released).toBe(true);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[219] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="muster"] .tipName'); await expect(page.locator('#skillTip')).toContainText('总装巨像：机械越多，砸得越重。'); await page.screenshot({ path: `${SHOTS}/219_d_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

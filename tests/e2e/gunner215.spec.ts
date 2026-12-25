import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 215: 发条师's 旋翼蜂, 铁卫 and 超载 in the 修炼场, by real keys (and fingers, landscape): a whole troop of machines, 齐射,
// all of them blown up and whole again. A frame of the troop takes at most 1500 canvas calls (BACKLOG 188's way of counting).
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'M', `return ${src}`) as (g: E, h: E, m: E[]) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().machines)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((x) => window.__game.stats().moves[x]?.dmg ?? 0, k);
const kinds = (page: Page): Promise<string[]> => page.evaluate(() => window.__game.state().machines.filter((m: E) => m.off === null).map((m: E) => m.kind).sort());

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) test(`${tag}: a troop of machines, 齐射, 超载`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('clock'); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 110; h.y = p.y; h.face = 1; });
  if (!tap) await page.click('#dkToggle');
  for (const k of ['turret', 'bees', 'ironGuard']) { await pressSkill(page, k, tap); await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(k === 'turret' ? 0 : k === 'bees' ? 2 : 3); if (k === 'ironGuard') await shot(page, `h.mkey === 'ironGuard' && h.mt > 0.4`, `215_${tag}_setdown`); await idle(page); }
  expect(await kinds(page)).toEqual(['bee', 'bee', 'guard', 'turret']); await page.screenshot({ path: `${SHOTS}/215_${tag}_troop.png` });
  await pressSkill(page, 'kick', tap); await shot(page, `M.some((m) => m.kind === 'guard' && m.arms)`, `215_${tag}_arms`); await shot(page, `M.every((m) => m.kind !== 'guard' || !m.arms)`, `215_${tag}_shut`); await expect.poll(() => dmg(page, 'ironGuard')).toBeGreaterThan(0); await idle(page);
  await pressSkill(page, 'rally', tap); await shot(page, `h.mkey === 'rally' && h.mt > 0.24`, `215_${tag}_rally`); await expect.poll(() => dmg(page, 'rally')).toBeGreaterThan(0); await idle(page);
  const p95 = await page.evaluate(async () => { const C = (window as E).__n; C.frames = []; await new Promise((d) => setTimeout(d, 1200)); const f = [...C.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; });
  console.log(`[215] ${tag} a troop: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  const before = await kinds(page); await pressSkill(page, 'overload', tap); await shot(page, `h.mkey === 'overload' && h.mt > 0.12`, `215_${tag}_seams`); await shot(page, `h.mkey === 'overload' && h.mt > 0.26`, `215_${tag}_overload`);
  await shot(page, `M.length && M.every((m) => m.off !== null && m.off < 1.5)`, `215_${tag}_apart`); expect(await kinds(page)).toEqual([]); await shot(page, `M.some((m) => m.off !== null && m.off < 0.15)`, `215_${tag}_back`);
  await expect.poll(async () => (await kinds(page)).length).toBeGreaterThan(0); expect(await kinds(page)).toEqual(before); expect(await dmg(page, 'overload')).toBeGreaterThan(0);
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="ironGuard"] .tipName'); await expect(page.locator('#skillTip')).toContainText('替你挡飞过来的子弹和光弹。'); await page.screenshot({ path: `${SHOTS}/215_${tag}_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

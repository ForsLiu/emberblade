import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 217: 天降重装 in the 修炼场, by real keys (and fingers, landscape): the box, the frame, all four arms firing at once while the hero
// walks and shoots. A frame of that takes at most 1500 canvas calls (BACKLOG 188's way of counting).
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
const arms = (page: Page): Promise<string[]> => page.evaluate(() => (window.__game.state() as E).suit?.arms.map((a: E) => a.k) ?? []);
const ARMS = ['mortar', 'gatling', 'flamer', 'bigShot'];

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) test(`${tag}: 天降重装, four arms at once`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('cannon'); }); if (!tap) await page.click('#dkToggle');
  await stand(page, 80); await pressSkill(page, 'exosuit', tap); await shot(page, `E.state().suit?.fall > 0.5`, `217_${tag}_box`); await shot(page, `E.state().suit?.fall === null && E.state().suit.age > 0.06`, `217_${tag}_land`);
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/217_${tag}_idle.png` });
  await page.evaluate(() => { const C = (window as E).__n; C.frames = []; });
  for (const k of ARMS) { await page.evaluate(() => { window.__game.heat(0); }); await pressSkill(page, k, tap); } // (cold each time: slow machines press slowly, and it would lock)
  await expect.poll(() => arms(page)).toEqual(expect.arrayContaining(tap ? ['gatling'] : ['gatling', 'flamer', 'bigShot']));
  if (!tap) {
    await shot(page, `E.state().suit.arms.length === 4 && E.state().suit.arms.find((a) => a.k === 'bigShot').t > 0.22`, `217_${tag}_four`); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.08`, `217_${tag}_guns`); await page.keyboard.up('KeyX');
    const x = await page.evaluate(() => window.__game.hero.x); await page.keyboard.down('ArrowLeft'); await shot(page, `h.state === 'walk' && h.x < ${x} - 20`, `217_${tag}_glide`); await page.keyboard.up('ArrowLeft');
  } else await shot(page, `E.state().suit.arms.length >= 2`, `217_${tag}_arms`);
  await expect.poll(() => page.evaluate((ks) => { const m = window.__game.stats().moves; return ks.every((k) => (m[k]?.dmg ?? 0) > 0); }, ARMS), { timeout: 8000 }).toBe(true);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[217] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await page.evaluate(() => { window.__game.awakeSet({ left: 0.2 }); }); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).suit)).toBeNull(); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/217_${tag}_gone.png` });
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="exosuit"] .tipName'); await expect(page.locator('#skillTip')).toContainText('四件重火器由机械臂放，能一起响。'); await page.screenshot({ path: `${SHOTS}/217_${tag}_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 218: 天降重装's 解放 地毯轰炸 in the 修炼场, by real keys (and fingers, landscape): the frame on, the four arms firing, pressed again
// the bombs out and back; the gun on the shoulder after an 上踢, 排热冲击's lift, the wake of the jets. All of it at once takes at most 1500 canvas calls a frame.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
const ARMS = ['mortar', 'gatling', 'flamer', 'bigShot'], idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) test(`${tag}: 地毯轰炸 and the other reactions`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('cannon'); }); if (!tap) await page.click('#dkToggle');
  await stand(page, 120); await pressSkill(page, 'exosuit', tap); await shot(page, `E.state().suit?.fall === null && E.state().suit.age > 0.06`, `218_${tag}_open`); await idle(page); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/218_${tag}_idle.png` });
  if (!tap) {
    await page.keyboard.down('ArrowLeft'); await shot(page, `h.state === 'walk' && Math.abs(h.vx) > 100 && h.anim > 0.3`, '218_d_glide'); await page.keyboard.up('ArrowLeft'); await stand(page, 120);
    await pressSkill(page, 'kick', tap); await shot(page, `E.projs.some((p) => p.at && p.t > 0.1)`, '218_d_shoulder'); await idle(page);
    await page.evaluate(() => { window.__game.heat(90); }); await pressSkill(page, 'vent', tap); await shot(page, `h.mkey === 'vent' && h.z > 5`, '218_d_vent'); await idle(page); await stand(page, 120);
  }
  await page.evaluate(() => { const C = (window as E).__n; C.frames = []; });
  for (const k of ARMS) { await page.evaluate(() => { window.__game.heat(0); }); await pressSkill(page, k, tap); }
  if (!tap) await shot(page, `E.state().suit.arms.length >= 3 && E.state().suit.arms.some((a) => a.k === 'bigShot' && a.t > 0.24)`, '218_d_four');
  await page.evaluate(() => { window.__game.heat(95); }); const left = await page.evaluate(() => (window.__game.state() as E).awake.left as number); await pressSkill(page, 'exosuit', tap);
  await shot(page, `h.move?.name === '地毯轰炸' && E.projs.some((p) => p.drop) && E.projs.filter((p) => p.drop).length < 12`, `218_${tag}_bombs`); expect(await page.evaluate(() => (window.__game.state() as E).awake.released)).toBe(true);
  await shot(page, `E.projs.some((p) => p.drop === 'big' && p.T - p.t < 0.1)`, `218_${tag}_last`); await shot(page, `!E.projs.some((p) => p.drop)`, `218_${tag}_end`);
  await idle(page); const st = await page.evaluate(() => window.__game.state() as E); expect(st.suit).not.toBeNull(); expect(st.awake.left).toBeLessThan(left); expect(st.awake.left).toBeGreaterThan(5);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[218] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="exosuit"] .tipName'); await expect(page.locator('#skillTip')).toContainText('地毯轰炸：烧光热量，越热落得越多。'); await page.screenshot({ path: `${SHOTS}/218_d_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

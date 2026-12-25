import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 216: 双枪客's 枪舞, 双枪连射 and 致命一枪 in the 修炼场, by real keys (and fingers, landscape): the key of 致命一枪 (or a finger on its
// button) held until it is aimed full, with each of the five kinds of bullet, then let go. A frame of 枪舞 takes at most 1500 canvas
// calls (BACKLOG 188's way of counting).
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((x) => window.__game.stats().moves[x]?.dmg ?? 0, k);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) test(`${tag}: 枪舞, 双枪连射, 致命一枪 aimed full`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('pistol'); }); if (!tap) await page.click('#dkToggle');
  /** Holds the key, or a finger on the button, of skill `k`; the way to let go. */
  const hold = async (k: string): Promise<() => Promise<void>> => {
    if (!tap) { const code = await page.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k); await page.keyboard.down(code); return () => page.keyboard.up(code); }
    const b = page.locator(`.b[data-k="${k}"]`); if (!(await b.count())) await page.locator('#bFlip').tap();
    const q = (await b.boundingBox())!, cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x + q.width / 2, y: q.y + q.height / 2 }] });
    return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  };
  await page.evaluate(() => { const C = (window as E).__n; C.frames = []; });
  await stand(page, 40); await pressSkill(page, 'gunDance', tap); await shot(page, `h.mkey === 'gunDance' && h.mt > 0.42`, `216_${tag}_dance`); await shot(page, `h.mkey === 'gunDance' && h.mt > 0.56`, `216_${tag}_dance2`); await shot(page, `h.mkey === 'gunDance' && h.mt > 1.23`, `216_${tag}_danceEnd`); await idle(page); expect(await dmg(page, 'gunDance')).toBeGreaterThan(0);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[216] ${tag} 枪舞: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await stand(page, 100); await pressSkill(page, 'twinRun', tap); await shot(page, `h.mkey === 'twinRun' && h.mt > 0.3`, `216_${tag}_run`); await idle(page); expect(await dmg(page, 'twinRun')).toBeGreaterThan(0);
  for (const a of ['fire', 'glue', 'burst', 'pierce', 'bounce']) {
    await page.evaluate((x) => window.__game.ammo(x), a); await stand(page, 170); const n = await dmg(page, 'deadeye'), up = await hold('deadeye'); if (a === 'fire') await shot(page, `h.state === 'charge' && E.state().charge?.p > 0.5`, `216_${tag}_aim`);
    await shot(page, `h.state === 'charge' && E.state().charge?.p >= 1`, `216_${tag}_full`); await up(); await shot(page, `h.mkey === 'deadeye' && E.projs.every((p) => p.look !== 'snipe') && h.mt > 0.1`, `216_${tag}_${a}`); await expect.poll(() => dmg(page, 'deadeye')).toBeGreaterThan(n); await idle(page);
  }
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="deadeye"] .tipName'); await expect(page.locator('#skillTip')).toContainText('瞄满时，子弹的效果放大。'); await page.screenshot({ path: `${SHOTS}/216_${tag}_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

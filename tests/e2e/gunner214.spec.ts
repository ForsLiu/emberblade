import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 214: 重炮手's 加特林, 迫击炮 and 星光炮 in the 修炼场. 加特林 by a key (and a finger, landscape) really held down until 过热
// stops it, let go early the next time; 星光炮 held and let go. 加特林 with a row of posts: a frame takes at most 1500 canvas
// calls (BACKLOG 188's way of counting).
type E = any;
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((x) => window.__game.stats().moves[x]?.dmg ?? 0, k);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) test(`${tag}: 加特林 held until it locks, 迫击炮, 星光炮`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('cannon'); }); if (!tap) await page.click('#dkToggle');
  /** Holds the key, or a finger on the button, of skill `k`; the way to let go. */
  const hold = async (k: string): Promise<() => Promise<void>> => {
    if (!tap) { const code = await page.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k); await page.keyboard.down(code); return () => page.keyboard.up(code); }
    const b = page.locator(`.b[data-k="${k}"]`); if (!(await b.count())) await page.locator('#bFlip').tap();
    const q = (await b.boundingBox())!, cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x + q.width / 2, y: q.y + q.height / 2 }] });
    return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  };
  // held: it goes on till the heat locks it, though the key is still down
  await stand(page, 130); let up = await hold('gatling'); await shot(page, `h.mkey === 'gatling' && h.mt > 1`, `214_${tag}_gatling`);
  const p95 = await page.evaluate(async () => { const C = (window as E).__n; C.frames = []; await new Promise((d) => setTimeout(d, 1500)); const f = [...C.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; });
  console.log(`[214] ${tag} 加特林: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await expect.poll(() => page.evaluate(() => window.__game.stats().branch.overheats), { timeout: 40_000 }).toBe(1); await idle(page); await page.screenshot({ path: `${SHOTS}/214_${tag}_locked.png` }); await up(); expect(await dmg(page, 'gatling')).toBeGreaterThan(0);
  await pressSkill(page, 'vent', tap); await expect.poll(() => page.evaluate(() => window.__game.state().heat.lock)).toBe(0); await idle(page);
  // let go: over at once, the heat well short of full
  up = await hold('gatling'); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBe('gatling'); await up(); await idle(page); expect(await page.evaluate(() => window.__game.state().heat.v)).toBeLessThan(90);
  await page.evaluate(() => window.__game.heat(0)); await stand(page, 150); await pressSkill(page, 'mortar', tap); await shot(page, `h.mkey === 'mortar' && h.mt > 0.34`, `214_${tag}_mortar`); await shot(page, `E.projs.some((p) => p.k === 'mortar' && p.T - p.t < 0.1)`, `214_${tag}_falling`); await shot(page, `E.projs.filter((p) => p.k === 'mortar').length === 2`, `214_${tag}_blast`);
  await expect.poll(() => dmg(page, 'mortar')).toBeGreaterThan(0); await idle(page);
  await page.evaluate(() => window.__game.heat(50)); up = await hold('starCannon'); await shot(page, `h.state === 'charge' && E.state().charge?.p > 0.7`, `214_${tag}_charge`); await up(); await shot(page, `h.mkey === 'starCannon' && h.mt > 0.1`, `214_${tag}_star`); await idle(page); expect(await dmg(page, 'starCannon')).toBeGreaterThan(0);
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="gatling"] .tipName'); await expect(page.locator('#skillTip')).toContainText('按住一直打，松手就停。'); await page.screenshot({ path: `${SHOTS}/214_${tag}_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

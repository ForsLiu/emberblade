import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 220: 双弹舱 and 弹雨 in the 修炼场, by real keys (desktop) and fingers (portrait): the guns flung open, bullets of two kinds, the glue swelling
// and going off, a roll's ring, 弹雨 down over the whole picture, on one knee after it. At most 1500 canvas calls a frame.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state() as E);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) test(`${tag}: 双弹舱, its glue, 弹雨`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('pistol'); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 90; h.y = p.y; h.face = 1; }); if (!tap) await page.click('#dkToggle');
  await pressSkill(page, 'twinChamber', tap); await shot(page, `h.mkey === 'twinChamber' && h.mt > 0.2`, `220_${tag}_open`); await idle(page); expect((await st(page)).kinds).toEqual(['fire', 'glue']); expect(await page.evaluate(() => window.__game.ammoShown)).toBe('燃烧弹+黏胶弹');
  await page.evaluate(() => { const C = (window as E).__n; C.frames = []; const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'); G.hero.x = p.x - p.w / 2 - 70; });
  await pressSkill(page, 'fanfire', tap); await shot(page, `h.mkey === 'fanfire' && h.mt > 0.3`, `220_${tag}_two`); await idle(page);
  let done = false; const seen = shot(page, `s.glue > 0`, `220_${tag}_glue`).then(() => { done = true; }); for (let i = 0; i < 12 && !done; i++) { await page.evaluate(() => { window.__game.hero.cds.fanfire = 0; }); await pressSkill(page, 'fanfire', tap); await page.waitForTimeout(400); } await seen; await idle(page);
  await pressSkill(page, 'ammo', tap); await expect.poll(async () => (await st(page)).swapOpen).toBe(true); if (tap) await page.locator('#swapPad [data-w="burst"]').tap(); else await page.keyboard.press('KeyS'); await expect.poll(async () => (await st(page)).kinds).toEqual(['burst', 'fire']); await expect.poll(() => page.evaluate(() => window.__game.ammoShown)).toBe('爆裂弹+燃烧弹');
  await idle(page); await (tap ? page.locator('.b[data-a="roll"]').tap() : page.keyboard.press('KeyC')); await shot(page, `h.mkey === 'roll' && h.mt > 0.06`, `220_${tag}_ring`); await idle(page);
  await pressSkill(page, 'twinChamber', tap); await shot(page, `s.rain && s.rain.i > 6`, `220_${tag}_rain`); await shot(page, `h.mkey === 'twinChamber' && !h.z && h.mt > 1`, `220_${tag}_knee`); await idle(page);
  const s = await st(page); expect(s.awake.released).toBe(true); expect(s.used).toEqual(expect.arrayContaining(['fire', 'glue', 'burst'])); expect(await page.evaluate(() => window.__game.hero.z)).toBe(0);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[220] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="twinChamber"] .tipName'); await expect(page.locator('#skillTip')).toContainText('弹雨：用过几种子弹，多下几轮。'); await page.screenshot({ path: `${SHOTS}/220_d_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

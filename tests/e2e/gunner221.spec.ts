import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 221: 重炮手's own gear in the 修炼场, by real keys (desktop) and fingers (portrait): 加特林 burning and turned round, 烧红 on the bar and on the
// iron, the ash after it; the second shell and its hop; 焚城's line of fire; 闷雷's dial full and the shot it makes. At most 1500 canvas calls a frame.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state() as E);
const wear = (page: Page, gun: string): Promise<void> => page.evaluate((name) => {
  const G = window.__game as E, Q = G.D.equipment as E[], gear: Record<string, number> = { weapon: Q.findIndex((q) => q.name === name) }; Q.forEach((q, i) => { if (q.set === 'siege' || q.set === 'gunsmith') gear[q.slot] = i; });
  G.dojo.set({ gear }); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 90; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0;
}, gun);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) test(`${tag}: 攻城营, 炮匠, 焚城, 闷雷`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('cannon'); }); if (!tap) await page.click('#dkToggle');
  await wear(page, '焚城'); expect((await st(page)).sets).toMatchObject({ siege: { on: 5 }, gunsmith: { on: 3 } });
  await page.evaluate(() => { (window as E).__n.frames = []; });
  // 焚城: the fire stays on the floor after the flame is out
  await pressSkill(page, 'flamer', tap); await shot(page, `h.mkey === 'flamer' && h.mt > 0.8`, `221_${tag}_flamer`); await idle(page); expect((await st(page)).cannon.fire).toBeGreaterThan(5); await shot(page, `h.state === 'idle'`, `221_${tag}_fire`);
  // 炮匠: a shell, the hop, a second one
  await page.evaluate(() => { window.__game.heat(0); }); await pressSkill(page, 'bigShot', tap); await shot(page, `E.projs.some((p) => p.skip && p.t > 0.12)`, `221_${tag}_hop`); await shot(page, `h.state === 'idle'`, `221_${tag}_again`); await pressSkill(page, 'bigShot', tap); await expect.poll(async () => (await st(page)).heat.v).toBeGreaterThan(60); await idle(page);
  // 攻城营: hot, 加特林's bullets burn; full, all of him glows; then the ash
  await page.evaluate(() => { const G = window.__game; G.heat(86); G.hero.cds.gatling = 0; });
  await pressSkill(page, 'gatling', tap); await shot(page, `E.projs.some((p) => p.look === 'tracer' && p.h.status === 'burn')`, `221_${tag}_ember`); await idle(page);
  await page.evaluate(() => { const G = window.__game; G.heat(99); G.hero.cds.bigShot = 0; G.hero.mp = 1e4; }); await pressSkill(page, 'bigShot', tap); await shot(page, `h.state === 'idle' && s.heat.red > 0`, `221_${tag}_red`); await shot(page, `s.heat.red > 0 && s.heat.red < 1.4`, `221_${tag}_dull`); await shot(page, `s.heat.lock > 0 && s.heat.lock < 2.7`, `221_${tag}_ash`);
  await expect.poll(async () => (await st(page)).heat.lock, { timeout: 8000 }).toBe(0);
  // 闷雷: glowing, all of it goes into the barrel; the shot it makes
  await wear(page, '闷雷'); await page.evaluate(() => { const G = window.__game; G.heat(100); G.hero.cds.vent = 0; }); await pressSkill(page, 'vent', tap); await expect.poll(async () => (await st(page)).cannon.load).toBe(1); await idle(page); await shot(page, `h.state === 'idle'`, `221_${tag}_loaded`);
  await page.evaluate(() => { window.__game.hero.cds.bigShot = 0; }); await pressSkill(page, 'bigShot', tap); await shot(page, `E.projs.some((p) => p.look === 'shell' && p.h.boom.r > 60)`, `221_${tag}_big`); await shot(page, `E.projs.some((p) => p.skip)`, `221_${tag}_boom`); expect((await st(page)).cannon.load).toBe(0);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[221] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await idle(page); if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="gatling"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「攻城营」5 件：热量满了先烧红 4 秒'); await page.screenshot({ path: `${SHOTS}/221_d_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

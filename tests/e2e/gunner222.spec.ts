import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 222: 发条师's own gear in the 修炼场, by real keys (desktop) and fingers (portrait): 蜂后's little ones about the hero; two little 发条兵
// tumbling out of a big one; a 炮台 up on its legs, walking; a roll that winds it from afar; 发条心's window and the second round. At most 1500 canvas calls a frame.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state() as E);
const wear = (page: Page, gun: string): Promise<void> => page.evaluate((name) => {
  const G = window.__game as E, Q = G.D.equipment as E[], gear: Record<string, number> = { weapon: Q.findIndex((q) => q.name === name) }; Q.forEach((q, i) => { if (q.set === 'clockwork' || q.set === 'keyring') gear[q.slot] = i; });
  G.dojo.set({ gear }); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 110; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0;
}, gun);
/** Presses `k` and waits until it has gone off: straight after the press the hero still stands idle. */
const cast = async (page: Page, k: string, tap: boolean): Promise<void> => { await pressSkill(page, k, tap); await page.waitForFunction((key) => (window.__game.hero.cds[key] ?? 0) > 0, k); };
const ready = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; for (const k in h.cds) h.cds[k] = 0; h.backCd = 0; h.mp = 1e4; });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) test(`${tag}: 发条工坊, 钥匙串, 蜂后, 发条心`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('clock'); }); if (!tap) await page.click('#dkToggle');
  await wear(page, '蜂后'); expect((await st(page)).sets).toMatchObject({ clockwork: { on: 5 }, keyring: { on: 3 } });
  await page.evaluate(() => { (window as E).__n.frames = []; });
  // 蜂后: a 炮台 set down, two little ones out of the muzzle; they shoot after the hero's own hit
  await cast(page, 'turret', tap); await idle(page); expect((await st(page)).mites).toBe(2); await shot(page, `h.state === 'idle' && s.mites === 2`, `222_${tag}_mites`);
  // 发条工坊: the big one goes off, two little ones head over heels out of it, then off they run
  await ready(page); await cast(page, 'windup', tap); await shot(page, `s.machines.filter((q) => q.gear).length === 2`, `222_${tag}_spill`); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/222_${tag}_tumble.png` });
  await expect.poll(async () => (await st(page)).machines.filter((q: E) => q.gear).length).toBe(0); expect(await page.evaluate(() => (window.__game.stats() as E).gear['发条工坊']?.n)).toBeGreaterThanOrEqual(2); await idle(page);
  // 钥匙串: the hero goes off, the 炮台 gets up and follows; run down, a roll 60 px away winds it
  await page.evaluate(() => { window.__game.hero.x -= 160; }); await shot(page, `s.machines.some((q) => q.kind === 'turret' && q.walk)`, `222_${tag}_walk`); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/222_${tag}_walk2.png` });
  await expect.poll(async () => (await st(page)).machines.find((q: E) => q.kind === 'turret')?.walk).toBe(false); await ready(page); await page.waitForFunction(() => { const q = (window.__game.state() as E).machines.find((m: E) => m.kind === 'turret'); return q && q.left < q.life * 0.6; }, null, { timeout: 20_000 });
  await page.evaluate(() => { const G = window.__game as E, q = G.state().machines.find((m: E) => m.kind === 'turret'); G.hero.x = q.x - 55; G.hero.y = q.y; G.hero.face = -1; const p = G.ents.find((e: E) => e.kind === 'post'); p.x = q.x + p.w / 2 + 40; /* one has to be by it (BACKLOG 245) */ }); await (tap ? page.locator('.b[data-a="roll"]').tap() : page.keyboard.press('KeyC'));
  await shot(page, `s.machines.some((q) => q.kind === 'turret' && q.loose === 1)`, `222_${tag}_wound`); expect(await page.evaluate(() => (window.__game.stats() as E).gear['钥匙串（2 件）']?.n)).toBeGreaterThanOrEqual(1); await idle(page);
  // 发条心: 齐射, then the window lights and everyone goes once more
  await wear(page, '发条心'); await idle(page); for (const k of ['bees', 'ironGuard', 'turret'] as const) { await ready(page); await cast(page, k, tap); await idle(page); }
  await ready(page); expect(await page.evaluate(() => { const h = window.__game.hero; return h.face; })).toBe(1); await cast(page, 'rally', tap); await shot(page, `s.machines.some((q) => q.again !== null && q.again < 0.3)`, `222_${tag}_beat`); await shot(page, `(E.stats().gear['发条心']?.n ?? 0) > 1`, `222_${tag}_again`); await page.waitForTimeout(700); expect(await page.evaluate(() => (window.__game.stats() as E).gear['发条心'].n)).toBeGreaterThanOrEqual(5);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[222] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await idle(page); if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="windup"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「发条工坊」5 件：发条兵炸开后，掉下两个小的。'); await expect(page.locator('#skillTip')).toContainText('小发条兵'); await page.screenshot({ path: `${SHOTS}/222_d_skills.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

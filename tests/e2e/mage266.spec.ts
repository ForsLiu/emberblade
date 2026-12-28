import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 266: 元素师's own gear in the 修炼场 by real keys, pictures to look at (docs/ART.md 套装和史诗的特效·魔法师的): the wall gone up in steam and flying to
// pieces, five bolts and a row of reactions, 三相's third skill, 避雷针's rods and the bolts on them.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** Pieces `names` on, skeletons standing at [dx, dy] from the hero. */
async function setUp(page: Page, names: string[], at: [number, number][]): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([ns, c]) => { const G = window.__game, gear: E = {}; for (const n of ns as string[]) { const i = G.D.equipment.findIndex((q: E) => q.name === n); gear[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [names, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 380, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], hp: 1e6, maxHp: 1e6 })); }, at);
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
test('d: 天气房, 三色, 三相, 避雷针', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('mage'); G.branch('element'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  const room = ['罩袍', '防水裤', '风向帽', '雨靴', '厚手套'].map((n) => `天气房的${n}`), three = ['玻璃镯', '滴瓶坠', '棱镜戒'].map((n) => `三色的${n}`), row: [number, number][] = [[60, -8], [100, 6], [140, -4], [180, 8], [220, 0]];
  const skill = async (k: string): Promise<void> => { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); }; // (under way: the next key would take its place in the buffer)
  await setUp(page, [...room, '避雷针'], [[60, -8], [105, 6], [120, -4]]); await shot(page, `h.state === 'idle'`, '266_d_rod_hand');
  await skill('iceWall'); await skill('fireball'); await shot(page, `G.state().elementGear.mists[0] > 0.04`, '266_d_melt1'); await shot(page, `G.state().elementGear.mists[0] > 1`, '266_d_melt2');
  await setUp(page, [...room, '避雷针'], [[130, -8], [160, 6]]); await skill('iceWall'); await skill('strike'); await shot(page, `G.state().elementGear.shards > 0`, '266_d_shards');
  await skill('icicle'); await shot(page, `h.state === 'idle' && G.state().elementGear.pins > 0`, '266_d_pins'); await skill('gust'); await shot(page, `G.state().elementGear.bolts.some((t) => t > 0.05)`, '266_d_bolts');
  await setUp(page, [...three, '三相'], row); await shot(page, `h.state === 'idle'`, '266_d_three_hand'); await skill('icicle'); await skill('strike'); await shot(page, `h.mt > 0.14`, '266_d_five');
  await shot(page, `h.state === 'idle' && G.state().elementGear.turn === 2`, '266_d_three_lit'); await skill('fireball'); await shot(page, `G.projs.some((p) => p.k === 'ball' && p.t > 0.08)`, '266_d_three_ball'); await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__game.state().elementGear.turn)).toBe(0); await page.screenshot({ path: `${SHOTS}/266_d_after.png` });
  expect(errors).toEqual([]); await ctx.close();
});

for (const [tag, gear] of [['none', false], ['all', true]] as const) test(`d: a dozen posts, every skill, ${tag === 'all' ? 'all of it worn: at most 1500 canvas calls a frame' : 'none of it worn (to compare)'}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT);
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate((on) => { const G = window.__game, g: E = {}; G.cls('mage'); G.branch('element'); if (on) for (const n of ['天气房的罩袍', '天气房的防水裤', '天气房的风向帽', '天气房的雨靴', '天气房的厚手套', '三色的玻璃镯', '三色的滴瓶坠', '三色的棱镜戒', '避雷针']) { const i = G.D.equipment.findIndex((q: E) => q.name === n); g[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear: g, hero: { learnAll: true, infMp: true, noCd: true } }); for (let i = 0; i < 11; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((e: E) => e.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 420 + (i % 6) * 34; e.post.hy = e.y = 205 + Math.floor(i / 6) * 22; }); Object.assign(G.hero, { x: 380, y: 214, face: 1 }); }, gear);
  await page.click('#dkToggle'); await page.evaluate(() => { (window as any).__calls.frames = []; });
  for (const k of ['icicle', 'strike', 'iceWall', 'fireball', 'icicle', 'strike', 'gust', 'iceWall', 'strike', 'icicle', 'fireRain', 'strike']) { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); }
  await page.waitForTimeout(500); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log(`[266] ${tag} canvas calls a frame`, JSON.stringify(r)); await page.screenshot({ path: `${SHOTS}/266_d_dozen_${tag}.png` });
  expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

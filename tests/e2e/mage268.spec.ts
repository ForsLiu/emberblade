import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 268: 奇术师's own gear in the 修炼场 by real keys, pictures to look at (docs/ART.md 套装和史诗的特效·魔法师的): what goes through a door and comes out as two, a 旧我 a shade more solid,
// the dial beside a sum, the footprints of the way back and the way once more, the sand round the keys, a second 大飞弹 behind the first; and a dozen posts with all of it worn.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().chronoGear)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/268_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const TOWER = ['齿纹长袍', '扫灰裤', '守夜帽', '软底鞋', '拨针手套'].map((n) => `钟楼的${n}`), WATCH = ['链镯', '停针坠', '发条戒'].map((n) => `怀表的${n}`);
/** Pieces `names` on, skeletons standing at [dx, dy] from the hero, who is at 300. */
async function setUp(page: Page, names: string[], at: [number, number][]): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([ns, c]) => { const G = window.__game, gear: E = {}; G.branch('chrono'); for (const n of ns as string[]) { const i = G.D.equipment.findIndex((q: E) => q.name === n); gear[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [names, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 300, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.post.hx = m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], hp: 1e6, maxHp: 1e6 })); }, at);
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
const skill = async (page: Page, k: string): Promise<void> => { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate((id) => { const G = window.__game; if (!(G.bar() as (string | null)[]).includes(id)) G.save.bar[13] = id; }, k); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); };
const open = async (page: Page, noCd: boolean): Promise<void> => { await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo); await page.evaluate((n) => { const G = window.__game; G.cls('mage'); G.branch('chrono'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: n } }); }, noCd); await page.click('#dkToggle'); };
const gone = (page: Page, n: string): Promise<number> => page.evaluate((k) => window.__game.stats().gear[k]?.n ?? 0, n);

test('d: 钟楼: 空间切割, 扫光, 火球, 冰锥 and 飞弹 through a door', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await open(page, true);
  await setUp(page, TOWER, [[250, -10], [290, 10]]); await skill(page, 'portal'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.keyboard.down('ArrowLeft'); await page.waitForFunction(() => window.__game.hero.x < 262, null, { polling: 'raf' }); await page.keyboard.up('ArrowLeft'); await page.evaluate(() => { window.__game.hero.face = 1; });
  const slit = `G.projs.some((p) => p.k === 'slit' && !p.past && `; await skill(page, 'slit'); await shot(page, slit + `!p.split && p.t > 0.12)`, 'slit_line'); await shot(page, slit + `p.split && p.t > p.L.after + 0.06)`, 'slit_open'); expect(await gone(page, '钟楼（5 件）')).toBeGreaterThan(0);
  await skill(page, 'fireball'); await shot(page, `G.projs.filter((p) => p.k === 'ball' && p.half && p.out === null && Math.abs(p.x - p.x0) > 95).length === 2`, 'balls'); await skill(page, 'icicle'); await shot(page, `s.parts >= 6 && G.projs.some((p) => p.half && p.x > 520)`, 'icicles');
  await page.evaluate(() => { window.__game.branch('chrono'); }); await setUp(page, TOWER, [[250, -10], [290, 10]]); await skill(page, 'portal'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate(() => { Object.assign(window.__game.hero, { x: 240, face: 1 }); });
  await page.evaluate(() => { window.__game.hero.x = 300; }); await skill(page, 'slit'); await shot(page, `G.projs.some((p) => p.k === 'slit' && !p.past && p.split && p.t > p.L.after + 0.06)`, 'slit_in_door'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate(() => { window.__game.hero.x = 240; });
  await skill(page, 'ray'); await shot(page, `h.mkey === 'ray' && h.mt > 0.5`, 'ray'); await shot(page, `G.state().pasts.length && h.state === 'idle' && G.state().pasts[0].left < -0.3`, 'ray_past'); await page.keyboard.down('KeyX'); await shot(page, `G.projs.filter((p) => p.k === 'bolt' && p.half).length === 2`, 'bolts'); await page.keyboard.up('KeyX');
  expect(errors).toEqual([]); await ctx.close();
});

test('d: 怀表 and 倒悬沙漏, 回音: a book, back and back again, the sand round the keys, a second 大飞弹', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await open(page, false);
  await setUp(page, [...WATCH, '倒悬沙漏'], [[70, -8], [100, 8]]); await skill(page, 'halt'); await page.keyboard.down('KeyX'); await shot(page, `G.state().books.some((b) => b.sum > 0 && b.left < 2.6)`, 'book'); await page.keyboard.up('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.waitForTimeout(3200); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(900); await page.keyboard.up('ArrowLeft'); const x0 = await page.evaluate(() => window.__game.hero.x);
  await skill(page, 'turnBack'); await shot(page, `h.state === 'idle' && s.undo > 0.5`, 'prints'); const x1 = await page.evaluate(() => window.__game.hero.x); expect(x1).toBeGreaterThan(x0 + 40);
  await pressSkill(page, 'turnBack', false); await shot(page, `h.mkey === 'turnBack' && h.mt > 0.18`, 'undo'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); expect(Math.abs((await page.evaluate(() => window.__game.hero.x)) - x0)).toBeLessThan(3); expect(await gone(page, '怀表（3 件）')).toBe(1);
  expect(await page.evaluate(() => window.__game.state().chronoGear.glass)).toBeGreaterThan(0); await skill(page, 'gravity'); expect(await page.evaluate(() => window.__game.hero.cds.gravity ?? 0)).toBe(0); await skill(page, 'slit'); expect(await page.evaluate(() => window.__game.hero.cds.slit)).toBeGreaterThan(1); expect(await gone(page, '倒悬沙漏')).toBe(1);
  await setUp(page, [...TOWER, ...WATCH, '回音'], [[110, -8], [140, 8]]); await page.keyboard.down('KeyX'); await shot(page, `G.projs.some((p) => p.k === 'bolt' && p.big && !p.past && p.t > 0.1)`, 'echo_bolt'); await shot(page, `G.projs.some((p) => p.k === 'bolt' && p.past)`, 'echo_past'); await page.waitForFunction(() => window.__game.crystal?.full, null, { polling: 'raf', timeout: 9000 }); await page.keyboard.up('KeyX');
  await page.evaluate(() => { window.__game.hero.cds.gravity = 0; window.__game.hero.cds.gust = 0; }); await skill(page, 'gust'); await page.waitForTimeout(450); await page.keyboard.down('ArrowLeft'); await shot(page, `s.loud > 0 && G.state().pasts.some((q) => q.key === 'gust' && q.x - h.x > 45)`, 'loud'); await page.keyboard.up('ArrowLeft'); await shot(page, `G.state().pasts.some((q) => q.key === 'gust' && q.left < -0.05)`, 'loud_strikes'); expect(await gone(page, '回音')).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});

for (const [tag, gear] of [['none', false], ['all', true]] as const) test(`d: a dozen posts, 时空回廊 and a door, ${tag === 'all' ? 'all of it worn: at most 1500 canvas calls a frame' : 'none of it worn (to compare)'}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); await open(page, true);
  await page.evaluate(([on, names]) => { const G = window.__game, g: E = {}; if (on) for (const n of names) { const i = G.D.equipment.findIndex((q: E) => q.name === n); g[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear: g }); for (let i = 0; i < 11; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((e: E) => e.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 420 + (i % 6) * 34; e.post.hy = e.y = 205 + Math.floor(i / 6) * 22; }); Object.assign(G.hero, { x: 300, y: 214, face: 1 }); }, [gear, [...TOWER, ...WATCH, '回音']] as [boolean, string[]]);
  await skill(page, 'corridor'); await skill(page, 'portal'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate(() => { Object.assign(window.__game.hero, { x: 270, face: 1 }); (window as any).__calls.frames = []; });
  for (const k of ['halt', 'slit', 'icicle', 'fireball', 'slit', 'icicle', 'gravity', 'fireball', 'slit', 'ray']) await skill(page, k);
  await page.waitForTimeout(500); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log(`[268] ${tag} canvas calls a frame`, JSON.stringify(r)); await page.screenshot({ path: `${SHOTS}/268_d_dozen_${tag}.png` });
  expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

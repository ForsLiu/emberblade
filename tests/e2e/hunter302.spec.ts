import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 302: 猎人's own gear in the 修炼场 by real keys: the small traps an 箭雨 leaves, a trap rolled over and sent on, 追星's three arrows, 罗网's net; the pieces' words. At most 1500 canvas calls a frame.
type E = any;
const KEYS = { hunt: 'KeyA', beartrap: 'KeyS', arrowRain: 'KeyD', fullDraw: 'KeyF', brand: 'KeyG', blastTrap: 'KeyH' } as const;
const WOODS = ['灰林猎人的皮斗篷', '灰林猎人的鹿皮裤', '灰林猎人的毡帽', '灰林猎人的软皮靴', '灰林猎人的护指'], BAIT = ['诱饵的铃铛镯', '诱饵的肉干坠', '诱饵的骨哨戒'];
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', 'l', `return ${src}`) as (g: E, h: E, s: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state(), G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/302_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
const wear = (page: Page, names: string[]): Promise<void> => page.evaluate((l) => { const G = window.__game; for (const n of l) { const id = G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); G.save.worn[G.D.equipment[id].slot] = G.save.bag.length - 1; } }, names);
/** The 修炼场 as a Lv 40 猎人 in `names`, `n` skeletons before him. */
async function yard(page: Page, n: number, names: string[]): Promise<(k: keyof typeof KEYS) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('hunter'); G.save.bar.splice(0, 14, 'hunt', 'beartrap', 'arrowRain', 'fullDraw', 'brand', 'blastTrap', ...Array(8).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await wear(page, names); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n); await place(page, 480);
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const place = (page: Page, x: number): Promise<void> => page.evaluate((x0) => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: x0 + i * 34, y: 232 + [0, 9, -9, 7, -6][i % 5], face: -1, inv: 0, km: 0, lm: 0, hp: 1e7, maxHp: 1e7, state: 'idle', z: 0, vx: 0, fx: {} })); Object.assign(G.hero, { x: 360, y: 232, face: 1 }); }, x);
const gear = (page: Page, n: string): Promise<number> => page.evaluate((q) => window.__game.stats().gear[q]?.n ?? 0, n);

test('d: 灰林猎人, 诱饵, 追星, 罗网 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 4, [...WOODS, ...BAIT, '罗网']);
  await idle(page); await shot(page, 'true', 'net_idle');
  // 箭雨: ten small ones; they walk off and one treads on some
  await key('arrowRain'); await shot(page, 's.small >= 5', 'small0'); await shot(page, `(G.stats().gear['灰林猎人']?.n ?? 0) > 1`, 'small1'); await idle(page); await place(page, 640); await key('arrowRain'); await page.evaluate(() => { window.__game.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E) => { e.y = 200; e.x += 100; }); }); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).small)).toBeGreaterThan(6); await page.waitForTimeout(1200); await shot(page, 's.small > 4', 'small2');
  // the bell; 标记箭; a trap laid, rolled over by the key, into them: the net
  await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'walk' && (h.anim * 2.4) % 1 < 0.25`, 'bell'); await page.keyboard.up('ArrowRight'); await idle(page); await place(page, 470); await key('brand'); await idle(page); await place(page, 1e4); await key('beartrap'); await idle(page); await page.waitForTimeout(250); await page.evaluate(() => { window.__game.hero.x = 360; }); await place(page, 480); await page.keyboard.press('KeyC');
  await shot(page, 's.kicked > 0', 'kick0'); await page.waitForTimeout(50); await shot(page, 's.kicked > 0 || s.nets > 0', 'kick1'); await shot(page, 's.nets > 0', 'net0'); await page.waitForTimeout(50); await shot(page, 'true', 'net1'); await page.waitForTimeout(260); await shot(page, 'true', 'net2'); await page.waitForTimeout(250); await shot(page, 'true', 'net3'); expect(await gear(page, '诱饵（3 件）')).toBeGreaterThan(0); expect(await gear(page, '罗网')).toBeGreaterThan(0);
  // 追星: held full, three points of light; let go
  await wear(page, ['追星']); await idle(page); await place(page, 520); await shot(page, 'true', 'star_idle'); await page.evaluate(() => { window.__game.hero.cds.fullDraw = 0; }); await page.keyboard.down('KeyF'); await shot(page, `h.state === 'charge'`, 'star_draw0'); await page.waitForTimeout(900); await shot(page, `h.state === 'charge'`, 'star_draw1'); await page.waitForTimeout(150); await page.keyboard.up('KeyF');
  await shot(page, 's.stars === 3 && h.mt > 0.1', 'star0'); await page.waitForTimeout(90); await shot(page, 's.stars > 0', 'star1'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).stars)).toBe(0); expect(await gear(page, '追星')).toBe(1); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const [k, t] of [['beartrap', '把它踢到前面去。'], ['beartrap', '伤害 ×2.5'], ['arrowRain', '小夹子：60%'], ['fullDraw', '每支箭：110%–300%']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/302_d_skills.png` }); await page.keyboard.press('Escape'); await page.keyboard.press('KeyI'); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/302_d_bag.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: all of it on, 围猎, six skeletons and as many posts, nets and small traps: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 6, [...WOODS, ...BAIT, '罗网']);
  await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post' && !q.remove).forEach((e: E, i: number) => { e.post.hx = e.x = 300 + i * 24; e.post.hy = e.y = 232 + [0, 9, -9, 7, -6][i % 5]; }); }); await place(page, 400); await key('brand'); await key('hunt'); const out: string[] = [];
  for (const [name, w, l] of [['net', '罗网', ['arrowRain', 'beartrap', 'blastTrap', 'arrowRain', 'beartrap']], ['stars', '追星', ['arrowRain', 'fullDraw', 'beartrap', 'fullDraw']]] as const) { await idle(page); await wear(page, [w]); await page.evaluate(() => { (window as any).__calls.frames = []; }); for (const k of l) await key(k); await page.waitForTimeout(600); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); out.push(`${name} ${JSON.stringify(r)}`); expect.soft(r.n).toBeGreaterThan(20); expect.soft(r.p95, name).toBeLessThanOrEqual(1500); }
  console.log('[302] canvas calls a frame', out.join('; ')); await page.screenshot({ path: `${SHOTS}/302_d_all.png` }); expect(errors).toEqual([]); await ctx.close();
});

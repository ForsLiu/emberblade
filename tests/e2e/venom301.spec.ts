import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 301: 毒牙's own gear in the 修炼场 by real keys: 蛇医's bog and what a 引爆 does to it, 五味's five anew, 蝎尾's fifth blow, 药罐子's pearls; the pieces' words. At most 1500 canvas calls a frame.
type E = any;
const KEYS = { nest: 'KeyA', detonate: 'KeyS', jabs: 'KeyD', smoke: 'KeyF', fang: 'KeyG' } as const;
const DOC = ['蛇医的油布长衣', '蛇医的绑带裤', '蛇医的鸟嘴面具', '蛇医的胶底靴', '蛇医的长手套'], FIVE = ['五味的盐镯', '五味的苦药坠', '五味的辣椒戒'];
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', 'l', `return ${src}`) as (g: E, h: E, s: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state(), G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/301_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
const wear = (page: Page, names: string[]): Promise<void> => page.evaluate((l) => { const G = window.__game; for (const n of l) { const id = G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); G.save.worn[G.D.equipment[id].slot] = G.save.bag.length - 1; } }, names);
/** The 修炼场 as a Lv 40 毒牙 in `names`, `n` skeletons in a row before him. */
async function yard(page: Page, n: number, names: string[]): Promise<(k: keyof typeof KEYS) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, 'nest', 'detonate', 'jabs', 'smoke', 'fang', ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await wear(page, names); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n); await place(page);
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const place = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 440 + i * 40, y: 232 + [0, 9, -9, 7, -6][i % 5], face: -1, inv: 0, km: 0, lm: 0, hp: 1e7, maxHp: 1e7, state: 'idle', z: 0, vx: 0, fx: {}, coat: undefined })); Object.assign(G.hero, { x: 405, y: 232, face: 1 }); });
const kinds = (page: Page, i: number): Promise<number> => page.evaluate((n) => { const e = window.__game.ents.filter((q: E) => q.kind === 'skeleton')[n]; return Object.keys(e.fx).filter((k) => ['blind', 'burn', 'numb', 'bleed'].includes(k)).length + (e.coat ? 1 : 0); }, i);
const gear = (page: Page, n: string): Promise<number> => page.evaluate((q) => window.__game.stats().gear[q]?.n ?? 0, n);

test('d: 蛇医, 五味, 蝎尾, 药罐子 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 4, [...DOC, ...FIVE, '蝎尾']);
  await shot(page, `h.state === 'idle'`, 'tail_idle'); await key('smoke'); await shot(page, 's.bogs === 1', 'bog_new'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.waitForTimeout(3200); await shot(page, 's.bogs === 1', 'bog');
  // the fifth blow, by the key
  for (let i = 0; i < 12 && !(await page.evaluate(() => (window.__game.state() as E).stung)); i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(120); await idle(page); } await idle(page); await shot(page, 's.stung', 'tail_ready'); await page.keyboard.press('KeyX'); await shot(page, `(G.stats().gear['蝎尾']?.n ?? 0) > 0`, 'sting'); expect(await gear(page, '蝎尾')).toBeGreaterThan(0);
  // all five by 瘟疫之潮, then 引爆: the bog goes up with it, the five come back
  await idle(page); await place(page); await key('nest'); await key('smoke'); await key('nest') /* 瘟疫之潮 */; await expect.poll(() => kinds(page, 0)).toBe(5); await idle(page); await shot(page, 's.bogs >= 1', 'five'); await key('detonate'); await shot(page, `(G.stats().gear['五味（3 件）']?.n ?? 0) > 0 && s.bogs === 0`, 'heave0'); await page.waitForTimeout(70); await shot(page, 'true', 'heave1'); await page.waitForTimeout(60); await shot(page, 'true', 'heave2'); await idle(page); expect(await kinds(page, 0)).toBe(5);
  // 药罐子: the pearls
  await wear(page, ['药罐子']); await page.evaluate(() => { window.__game.ents.filter((e: E) => e.kind === 'skeleton').slice(1).forEach((e: E) => { e.fx = {}; e.coat = undefined; }); }); await idle(page); await shot(page, 'true', 'jar_idle'); const n = await gear(page, '药罐子'); await key('detonate'); await shot(page, 's.pearls > 0', 'pearls0'); await page.waitForTimeout(90); await shot(page, 'true', 'pearls1'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).pearls)).toBe(0); expect(await gear(page, '药罐子')).toBeGreaterThan(n); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const [k, t] of [['smoke', '引爆时，毒沼一起炸。'], ['detonate', '溅到谁，谁就染上那一种。'], ['detonate', '毒沼：360%']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/301_d_skills.png` }); await page.keyboard.press('Escape'); await page.keyboard.press('KeyI'); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/301_d_bag.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: all of it on, 毒巢, six skeletons and as many posts, two bogs: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 6, [...DOC, ...FIVE, '药罐子']);
  await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post' && !q.remove).forEach((e: E, i: number) => { e.post.hx = e.x = 300 + i * 24; e.post.hy = e.y = 232 + [0, 9, -9, 7, -6][i % 5]; }); }); await key('nest'); await key('smoke'); await key('smoke'); await key('jabs'); const out: string[] = [];
  for (const [name, l] of [['snap', ['detonate']], ['round', ['smoke', 'jabs', 'detonate', 'fang', 'detonate']]] as const) { await idle(page); await page.evaluate(() => { (window as any).__calls.frames = []; }); for (const k of l) await key(k); await page.waitForTimeout(600); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); out.push(`${name} ${JSON.stringify(r)}`); expect.soft(r.n).toBeGreaterThan(20); expect.soft(r.p95, name).toBeLessThanOrEqual(1500); }
  console.log('[301] canvas calls a frame', out.join('; ')); await page.screenshot({ path: `${SHOTS}/301_d_all.png` }); expect(errors).toEqual([]); await ctx.close();
});

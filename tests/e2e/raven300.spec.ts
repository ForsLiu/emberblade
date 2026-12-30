import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 300: 影舞者's own gear in the 修炼场 by real keys: 鸦羽's hook through a row, 断链's thicker chain and two 影印, 影之牙's second stab, 无灯巷's 影印 where one fell; the pieces' words.
const KEYS = { hookChain: 'KeyA', linkChain: 'KeyS', shadowKill: 'KeyD', imprint: 'KeyF' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'l', `return ${src}`) as (g: E, h: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.filter((e: E) => e.kind === 'skeleton' && !e.dead))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/300_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const put = (page: Page, x: number, face: number): Promise<void> => page.evaluate(([a, f]) => { const h = window.__game.hero; h.x = a; h.y = 232; h.face = f; for (const k in h.cds) h.cds[k] = 0; }, [x, face]);
/** `n` skeletons from `x` on, `gap` px apart, looking `face`, that do nothing. */
async function row(page: Page, n: number, x: number, gap: number, face: number, hp = 1e7): Promise<void> {
  await page.evaluate((k) => { const G = window.__game; G.dojo.clearFoes(); for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < k; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && !e.remove && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(([a, g, f, q]) => { window.__game.ents.filter((e: E) => e.kind === 'skeleton' && !e.remove).forEach((e: E, i: number) => Object.assign(e, { x: a + i * g, y: 230 + (i % 2) * 5, face: f, hp: q, maxHp: q, vx: 0, inv: 0, state: 'idle' })); }, [x, gap, face, hp]);
}
const wear = (page: Page, names: string[]): Promise<void> => page.evaluate((l) => { const G = window.__game; for (const n of l) { const id = G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); G.save.worn[G.D.equipment[id].slot] = G.save.bag.length - 1; } }, names);
const COAT = ['鸦羽的披肩大衣', '鸦羽的窄腿裤', '鸦羽的遮面兜帽', '鸦羽的软底靴', '鸦羽的铁钩手套'], CHAIN = ['断链的半只手铐', '断链的锁头坠', '断链的铁环戒'];
/** Counts the canvas calls of each frame. */
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };

test('d: 鸦羽, 断链, 影之牙, 无灯巷 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, 'hookChain', 'linkChain', 'shadowKill', 'imprint', ...Array(10).fill(null)); G.game.god = true; });
  await wear(page, [...COAT, ...CHAIN, '影之牙']); await shot(page, `h.state === 'idle'`, 'fang_idle');
  // a whole row over to him, their backs to him
  await row(page, 4, 420, 34, -1); await put(page, 340, 1); await page.keyboard.press(KEYS.hookChain); await shot(page, `h.mkey === 'hookChain' && h.mt > 0.17`, 'hook_out'); await shot(page, `h.mkey === 'hookChain' && l.some((e) => e.face === 1)`, 'hook_spin'); await idle(page); await shot(page, 'true', 'hook_row');
  expect(await page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && !e.remove).every((e: E) => e.face === 1 && e.x < 420))).toBe(true);
  // from behind: the feather, and his shadow's stab after it
  await page.keyboard.press('KeyX'); await shot(page, `(G.stats().gear['影之牙']?.n ?? 0) > 0`, 'fang'); await idle(page);
  // tied: the thicker chain
  await row(page, 3, 410, 45, -1); await put(page, 370, 1); await page.keyboard.press(KEYS.linkChain); await shot(page, 'G.tied === 3 && h.mt > 0.3', 'chain'); await idle(page); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.2`, 'chain_pass'); await idle(page);
  // two 影印; the jump goes to the farther
  const at = (x: number): Promise<void> => expect.poll(() => page.evaluate(() => Math.round(window.__game.hero.x))).toBe(x), jumps = (): Promise<number> => page.evaluate(() => window.__game.stats().branch.jumps);
  await row(page, 1, 660, 0, -1); await put(page, 300, 1); await page.keyboard.press(KEYS.imprint); await shot(page, `h.mkey === 'imprint' && h.mt > 0.1`, 'one'); await idle(page); await put(page, 470, -1); await page.keyboard.press(KEYS.imprint); await at(300); await idle(page); expect(await jumps()).toBe(1);
  await put(page, 360, 1); await shot(page, 'true', 'two'); await page.keyboard.press(KEYS.imprint); await at(470); await idle(page); expect(await jumps()).toBe(2);
  // 无灯巷: it is felled, the lamp is lit, an 影印 lies there, 影杀 is back
  await wear(page, ['无灯巷']); await row(page, 2, 520, 60, 1, 1); await put(page, 470, 1); await page.keyboard.press(KEYS.shadowKill); await shot(page, `(G.stats().gear['无灯巷']?.n ?? 0) > 0`, 'alley'); await idle(page); expect(await page.evaluate(() => window.__game.hero.cds.shadowKill)).toBe(0); await shot(page, 'true', 'alley_after');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const [k, t] of [['hookChain', '锁链钩一次勾一整排。'], ['imprint', '影印能留两个，每次跳到远的那个。'], ['linkChain', '打一个，别的也挨 50%。'], ['shadowKill', '影杀打倒一个，冷却立刻转好。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/300_d_skills.png` }); await page.keyboard.press('Escape'); await page.keyboard.press('KeyI'); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/300_d_bag.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 影缚, all of it on, six skeletons and as many posts: every skill of his one after another, at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT);
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, 'hookChain', 'linkChain', 'shadowKill', 'imprint', 'twinShade', ...Array(9).fill(null)); G.game.god = true; });
  await wear(page, [...COAT, ...CHAIN, '影之牙']); await row(page, 6, 420, 24, -1); await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((e: E) => e.kind === 'post' && !e.remove).forEach((e: E, i: number) => { e.post.hx = e.x = 380 + i * 26; e.post.hy = e.y = 224; }); });
  const use = async (k: string): Promise<void> => { const c = await page.evaluate(() => { const h = window.__game.hero; for (const q in h.cds) h.cds[q] = 0; return h.cast; }); await page.keyboard.press(k); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); await idle(page); };
  await put(page, 350, 1); await use('KeyF'); await use('KeyG'); const out: string[] = [];
  for (const [name, keys] of [['row', ['KeyA', 'KeyX', 'KeyX', 'KeyX', 'KeyX']], ['all', ['KeyA', 'KeyS', 'KeyX', 'KeyF', 'KeyX']], ['kill', ['KeyD']]] as const) {
    await page.evaluate(() => { (window as any).__calls.frames = []; }); await put(page, 350, 1); for (const k of keys) await use(k);
    const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); out.push(`${name} ${JSON.stringify(r)}`); expect.soft(r.n).toBeGreaterThan(20); expect.soft(r.p95, name).toBeLessThanOrEqual(1500);
  }
  console.log('[300] canvas calls a frame', out.join('; ')); await page.screenshot({ path: `${SHOTS}/300_d_twin.png` }); expect(errors).toEqual([]); await ctx.close();
});

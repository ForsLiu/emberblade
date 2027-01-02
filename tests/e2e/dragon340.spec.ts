import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 340: 龙骑士's own gear in the 修炼场 by real keys: 红鳞: the fire in her teeth after a 完美举盾, 龙突 there and back as each shape; 缰绳's bell; 龙牙 at a 换形, 火种 on those that burn; each counted in its own row; the words in the
// skill info. At most 1500 canvas calls a frame.
type E = any;
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/340_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
const wait = (page: Page, s: number): Promise<void> => page.evaluate((d) => new Promise<void>((done) => { const G = window.__game, t = G.game.atime, f = (): void => { if (G.game.atime > t + d) done(); else requestAnimationFrame(f); }; f(); }), s);
/** The 修炼场 as a Lv 40 龙骑士 in `names`, `n` skeletons before him. */
async function hall(page: Page, names: string[], n: number): Promise<void> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '龙骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(({ names: l, m }) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); for (const x of l) { const id = G.D.equipment.findIndex((q: E) => q.name === x); G.dojo.set({ gear: { [G.D.equipment[id].slot]: id } }); } G.save.bar.splice(0, 14, 'oneBody', 'shape', 'dragonBreath', 'dragonRush', 'dragonMight', 'maul', 'bash', 'guard', ...Array(6).fill(null)); for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, { names, m: n });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
}
/** He stands at 300, they before him from `dx` on. */
const put = (page: Page, dx: number, gap = 34): Promise<void> => page.evaluate(({ d, g }) => { const G = window.__game; Object.assign(G.hero, { x: 300, y: 226, face: 1 }); for (const k of Object.keys(G.hero.cds)) G.hero.cds[k] = 0; G.ents.filter((e: E) => e.kind === 'skeleton' && !e.foil).forEach((e: E, i: number) => Object.assign(e, { x: 300 + d + i * g, y: 226 + [0, 8, -8, 5][i % 4], z: 0, vx: 0, vz: 0, face: -1, inv: 0, state: 'idle', st: 0, hp: 1e7, maxHp: 1e7 })); }, { d: dx, g: gap });
/** One more that strikes back, in his reach: the shield up by its key 0.1 s before its arm comes down; then it is out of the way. */
async function perfect(page: Page): Promise<void> {
  const k = await code(page, 'guard'), wind = await page.evaluate(() => window.__game.D.monsters.skeleton.attacks.slash.wind as number); await page.evaluate(() => { const G = window.__game; let m = G.ents.find((e: E) => e.foil); if (!m) { G.dojo.spawn('skeleton', { act: true }); m = G.ents.at(-1); m.foil = true; } /* (one and the same each time: the hall holds only so many) */ m.foe.act = true; m.inv = 0; m.cd = 0; }); await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.foil && e.state !== 'spawn'))).toBe(true);
  await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: E) => e.foil); G.ents.filter((e: E) => e.kind === 'skeleton' && !e.foil).forEach((e: E) => { e.x = 560; }); Object.assign(m, { x: G.hero.x + 34, y: G.hero.y, hp: 1e7, maxHp: 1e7 }); });
  // (its arm waits for the shield: a slow machine has no more than a frame or two in 0.1 s)
  await page.evaluate((w) => { const G = window.__game, m = G.ents.find((e: E) => e.foil), f = (): void => { if (G.hero.state === 'guard') return; if (m.state === 'wind') m.st = Math.min(m.st, w - 0.06); requestAnimationFrame(f); }; f(); }, wind); await page.waitForFunction((w) => window.__game.ents.some((e: E) => e.foil && e.state === 'wind' && e.st > w - 0.1), wind, { polling: 'raf', timeout: 20_000 }); await page.keyboard.down(k); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).dragonGear.ready)).toBeGreaterThan(0); await page.keyboard.up(k); await page.evaluate(() => { const m = window.__game.ents.find((e: E) => e.foil); m.foe.act = false; Object.assign(m, { x: 900, y: 200, state: 'idle', st: 0, cd: 99 }); }); await wait(page, 0.3); await idle(page);
}
const RED = ['红鳞的胸甲', '红鳞的护腿', '红鳞的角盔', '红鳞的爪靴', '红鳞的手甲'], REINS = ['缰绳的皮环', '缰绳的铃坠', '缰绳的扣戒'];
const gear = (page: Page): Promise<Record<string, { n: number; dmg: number }>> => page.evaluate(() => window.__game.stats().gear);
const frames = async (page: Page): Promise<void> => { const f = await page.evaluate(() => { const l = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: l.length, p95: l[Math.floor(l.length * 0.95)], max: l.at(-1) }; }); console.log('[340] canvas calls a frame', JSON.stringify(f)); expect(f.p95).toBeLessThanOrEqual(1500); };
const WAY = { ward: 'KeyA', drill: 'KeyD', wing: 'KeyW', mount: 'KeyS' } as const;
/** 换形 by its panel, as he would. */
async function turn(page: Page, id: keyof typeof WAY): Promise<void> { await page.keyboard.press(await code(page, 'shape')); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.press(WAY[id]); await expect.poll(() => page.evaluate(() => window.__game.state().shape)).toBe(id); }

test('d: 红鳞, 缰绳 and 火种: the fire in her teeth, there and back in every shape, the bell; the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); await hall(page, [...RED, ...REINS, '火种'], 4); await put(page, 60); await shot(page, `h.state === 'idle'`, 'kindling-rest'); const rush = await code(page, 'dragonRush');
  for (const id of ['free', 'ward', 'drill', 'wing', 'mount'] as const) {
    await page.evaluate(() => window.__game.shape('ward')); await put(page, 45); await perfect(page); await page.evaluate((s) => window.__game.shape(s), id); await put(page, 70); await wait(page, 0.3); await shot(page, `s.dragonGear.ready > 0 && h.state === 'idle'`, `ready-${id}`);
    await page.evaluate(() => { (window as any).__calls.frames = []; }); await page.keyboard.press(rush); if (id === 'free') { await wait(page, 0.2); await shot(page, `true`, 'out-free'); await wait(page, 0.22); await shot(page, `s.pet.act === 'leap'`, 'back-free'); } else { await shot(page, `h.mkey === 'dragonRush' && !s.dragonGear.back && h.mt > 0.18`, `out-${id}`); await shot(page, id === 'ward' ? `h.mkey === 'dragonRush' && h.x < 480 && h.mt > 0.15 && h.vx < 0` : `s.dragonGear.back && h.mt > 0.16`, `back-${id}`); } await idle(page); await wait(page, 0.4); expect(await page.evaluate(() => Math.abs(window.__game.hero.x - 300)), id).toBeLessThan(60);
  }
  expect((await gear(page))['红鳞（5 件）'].n).toBe(5); await frames(page);
  // the bell, and the 龙技 that is free; the fire on them goes off
  await page.evaluate(() => window.__game.shape('free')); await put(page, 60, 22); await wait(page, 0.2); await turn(page, 'drill'); await shot(page, `s.dragonGear.bell > 0 && h.state === 'idle'`, 'bell'); await put(page, 60, 22); await page.keyboard.press(await code(page, 'dragonMight')); await shot(page, `h.mkey === 'dragonMight' && h.mt > 0.1`, 'rang'); expect(await page.evaluate(() => window.__game.hero.cds.dragonMight)).toBe(0); await idle(page);
  await page.evaluate(() => window.__game.shape('free')); await put(page, 70, 22); await page.keyboard.press(await code(page, 'dragonBreath')); await shot(page, `s.dragonGear.pops > 0`, 'pop0'); await wait(page, 0.07); await shot(page, `s.dragonGear.pops > 0`, 'pop1'); await wait(page, 0.1); await shot(page, `true`, 'pop2'); await idle(page); const g = await gear(page); expect(g['火种'].dmg).toBeGreaterThan(0); expect(g['缰绳（3 件）'].n).toBe(1);
  await page.evaluate(() => window.__game.shape('mount')); await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await wait(page, 0.3); await shot(page, `h.state === 'run'`, 'wind'); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="dragonRush"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「红鳞」5 件：完美举盾后，换形当场转好。下一次龙突钻个来回，伤害 ×2。'); await page.screenshot({ path: `${SHOTS}/340_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 龙牙: a tooth out of the fire at each 换形, through them all', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await hall(page, ['龙牙'], 4); await put(page, 90, 40); await shot(page, `h.state === 'idle'`, 'tooth-rest'); await turn(page, 'drill'); await shot(page, 's.dragonGear.teeth > 0', 'tooth0'); await wait(page, 0.12); await shot(page, 's.dragonGear.teeth > 0', 'tooth1'); await wait(page, 0.6); await shot(page, 'true', 'tooth2');
  expect((await gear(page))['龙牙'].n).toBeGreaterThanOrEqual(3); expect(errors).toEqual([]); await ctx.close();
});

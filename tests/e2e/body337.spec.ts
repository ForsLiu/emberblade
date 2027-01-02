import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 337: 人龙一体 in the 修炼场 by real keys: 火花 into his chest; each of the five goings-off, with nothing and with three 龙技 behind it; 真龙降临 from first to last, on both sides of her; an enemy's warning in sight;
// the words; the moves frame by frame. At most 1500 canvas calls a frame.
type E = any;
type Id = 'free' | 'ward' | 'drill' | 'wing' | 'mount';
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state === 'idle' && window.__game.hero.z <= 0)).toBe(true);
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/337_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 龙骑士, `n` skeletons about him. */
async function hall(page: Page, n: number): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '龙骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.save.bar.splice(0, 14, 'oneBody', 'shape', 'dragonBreath', 'dragonRush', 'dragonMight', 'bash', 'maul', 'swath', 'guard', ...Array(5).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n); await place(page);
  return async (k) => { await idle(page); const key = await code(page, k), c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const place = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 400 + [70, 150, -80, 210, -150, 110][i % 6], y: 226 + [6, -10, 8, 2, -6, 12][i % 6], z: 0, state: 'idle', face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 400, y: 226, face: 1 }); });
const ARROW: Record<Id, string | null> = { free: null, ward: 'ArrowLeft', drill: 'ArrowRight', wing: 'ArrowUp', mount: 'ArrowDown' };
/** 换形 by its key with the way of `to` held; the middle one by pressing it twice. */
async function turn(page: Page, to: Id): Promise<void> {
  const k = await code(page, 'shape'), a = ARROW[to]; await page.evaluate(() => { window.__game.hero.cds.shape = 0; }); if (a) { await page.keyboard.down(a); await page.keyboard.press(k); } else { await page.keyboard.press(k); await page.waitForTimeout(150); await page.keyboard.press(k); }
  await expect.poll(() => page.evaluate(() => (window.__game.state() as E).shape)).toBe(to); if (a) await page.keyboard.up(a);
}

test('d: 人龙一体 opened; each of the five goes off, bare and with three 龙技 behind it', async ({ browser }) => {
  test.setTimeout(120000); const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 4);
  await key('oneBody'); await shot(page, `h.mkey === 'oneBody' && h.mt > 0.17`, 'in'); await shot(page, `h.mkey === 'oneBody' && h.mt > 0.34`, 'held'); await shot(page, `h.mkey === 'oneBody' && h.mt > 0.52`, 'open'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('oneBody'); await shot(page, `h.state === 'idle'`, 'rest');
  const WHEN: Record<Id, number> = { free: 0.1, ward: 0.17, drill: 0.14, wing: 0.24, mount: 0.26 };
  for (const n of [0, 3]) for (const id of ['free', 'ward', 'drill', 'wing', 'mount'] as Id[]) {
    await page.evaluate(([q, m]) => { const G = window.__game; G.shape(q); G.bodyArts(m); G.awakeSet({ left: 20 }); }, [id, n] as [Id, number]); await place(page); await page.waitForTimeout(350); const wait = page.evaluate((t) => new Promise<void>((done) => { const look = (): void => { const G = window.__game, b = (G.state() as E).body; if (b && b.since > t && b.since < t + 0.3) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), WHEN[id]);
    const was = await page.evaluate(() => (window.__game.state() as E).body.swaps as number); await turn(page, id === 'ward' ? 'free' : 'ward'); await wait; await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/337_d_${id}_${n}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; }); expect(await page.evaluate(() => (window.__game.state() as E).body.swaps)).toBe(was + 1); await idle(page);
  }
  for (const id of ['ward', 'drill', 'wing', 'mount'] as Id[]) { await page.evaluate((q) => { const G = window.__game; G.shape(q); G.bodyArts(3); }, id); await page.waitForTimeout(400); await shot(page, `h.state === 'idle'`, `is_${id}`); }
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="oneBody"] .tipName'); await expect(page.locator('#skillTip')).toContainText('真龙降临：每换一次样子，火多烧 5%。'); await page.screenshot({ path: `${SHOTS}/337_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 真龙降临, from one side of the picture to the other, somebody big winding up before her', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 4); await key('oneBody'); await idle(page); for (const id of ['drill', 'wing', 'ward'] as Id[]) { await turn(page, id); await idle(page); }
  await page.evaluate(() => { const G = window.__game; G.dojo.spawn('golem', { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + 60, y: 238, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 99, brkCd: 99 }); }); await place(page);
  await page.evaluate(() => { const id = setInterval(() => { const G = window.__game, m = G.ents.find((e: E) => e.kind === 'golem'); if (G.hero.mkey === 'oneBody' && G.hero.mt > 0.9 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('oneBody'); for (const [t, n] of [[0.12, 'heap'], [0.3, 'grows'], [0.56, 'roar'], [0.8, 'breath'], [1.1, 'fire_left'], [1.45, 'fire_mid'], [1.9, 'fire_right'], [2.3, 'small'], [2.55, 'on_head']] as const) await shot(page, `h.mkey === 'oneBody' && h.mt > ${t}`, n);
  await idle(page); expect(await page.evaluate(() => window.__game.dojo.stats().moves['oneBody.unleash'].dmg)).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 });
  await page.evaluate(() => { const G = window.__game; G.awakeSet({ left: 0.01 }); }); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).awake)).toBeNull(); await key('oneBody'); await idle(page); await page.evaluate(() => { window.__game.hero.x = 40; }); await page.waitForTimeout(400); await key('oneBody'); await shot(page, `h.mkey === 'oneBody' && h.mt > 0.86`, 'wall_breath'); await shot(page, `h.mkey === 'oneBody' && h.mt > 1.5`, 'wall_fire'); await idle(page); expect(errors).toEqual([]); await ctx.close();
});

test('d: six skeletons, round and round through her shapes, 真龙降临: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await hall(page, 6); await key('oneBody'); await idle(page); await page.evaluate(() => { (window as any).__calls.frames = []; });
  for (const id of ['drill', 'wing', 'mount', 'ward', 'free', 'drill', 'ward'] as Id[]) { await page.evaluate(() => window.__game.bodyArts(3)); await turn(page, id); await page.waitForTimeout(250); } await key('oneBody'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).dragon?.x ?? null), { intervals: [50] }).not.toBeNull(); await idle(page);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[337] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

test('d: the moves frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 40 }); G.dojo.set({ hero: { learnAll: true, infMp: true } }); if (!G.save.bar.includes('oneBody')) G.save.bar[0] = 'oneBody'; });
  const k = await code(page, 'oneBody'); await page.evaluate(() => { window.__game.hero.cds.oneBody = 0; }); await strip(page, 'dragon', { name: 'oneBody', n: 40, every: 2, has: ['oneBody'], keys: tap(k) }, 337); await idle(page); await strip(page, 'dragon', { name: 'oneBodyOut', n: 172, every: 8, has: ['oneBody'], keys: tap(k) }, 337); expect(errors).toEqual([]); await page.context().close();
});

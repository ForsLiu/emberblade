import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 223: 双枪客's own gear in the 修炼场, by real keys (desktop) and fingers (portrait): the star-gold shot in the 弹巢; 荒野's bullet out at the post as
// 换弹 puts a kind in; the panel open in the middle of 枪舞, its ring changing colour; 六响's big bullet; 回头客's bullets on their way back; the chip.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state() as E);
const gear = (page: Page, n: string): Promise<number> => page.evaluate((k) => ((window.__game.stats() as E).gear[k]?.n ?? 0) as number, n);
const wear = (page: Page, gun: string): Promise<void> => page.evaluate((name) => {
  const G = window.__game as E, Q = G.D.equipment as E[], on: Record<string, number> = { weapon: Q.findIndex((q) => q.name === name) }; Q.forEach((q, i) => { if (q.set === 'frontier' || q.set === 'gambler') on[q.slot] = i; });
  G.dojo.set({ gear: on }); const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - 110; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0;
}, gun);
const ready = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; for (const k in h.cds) h.cds[k] = 0; h.backCd = 0; h.mp = 1e4; });
/** Picks a cell of the open panel: its key, or a finger on it. */
async function pick(page: Page, id: string, key: string, tap: boolean): Promise<void> { await expect.poll(async () => (await st(page)).swapOpen).toBe(true); if (tap) await page.locator(`#swapPad [data-w="${id}"]`).tap(); else await page.keyboard.press(key); await expect.poll(async () => (await st(page)).ammo).toBe(id); }

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) test(`${tag}: 荒野, 赌徒, 六响, 回头客`, async ({ browser }) => {
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })(), errors = collectErrors(page, `${tag} `);
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('pistol'); }); if (!tap) await page.click('#dkToggle');
  /** Holds 普攻 or a skill, by its key or with a finger on its button; the way to let go. */
  const hold = async (k: string): Promise<() => Promise<void>> => {
    if (!tap) { const code = k === 'atk' ? 'KeyJ' : await page.evaluate((id) => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf(id)][0] as string; }, k); await page.keyboard.down(code); return () => page.keyboard.up(code); }
    const b = page.locator(k === 'atk' ? '.b[data-a="atk"]' : `.b[data-k="${k}"]`); if (!(await b.count())) await page.locator('#bFlip').tap();
    const q = (await b.boundingBox())!, cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x + q.width / 2, y: q.y + q.height / 2 }] });
    return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  };
  await wear(page, '六响'); expect((await st(page)).sets).toMatchObject({ frontier: { on: 5 }, gambler: { on: 3 } }); await idle(page);
  await page.evaluate(() => { (window as E).__n.frames = []; }); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/223_${tag}_ace.png` });
  // 荒野: a kind put in, a bullet of it off by itself; no cooldown after
  await pressSkill(page, 'ammo', tap); await pick(page, 'glue', 'ArrowLeft', tap); await expect.poll(() => gear(page, '荒野')).toBe(1); expect(await page.evaluate(() => window.__game.hero.cds.ammo)).toBe(0); await page.waitForTimeout(1100);
  await pressSkill(page, 'ammo', tap); await pick(page, 'burst', 'ArrowDown', tap); await expect.poll(() => gear(page, '荒野')).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(1100); await pressSkill(page, 'ammo', tap); const seen = shot(page, `E.projs.some((p) => p.src === '荒野' && p.t > 0.03)`, `223_${tag}_wild`); await pick(page, 'fire', 'ArrowUp', tap); await seen;
  // 六响: 普攻 held, the sixth
  await idle(page); const six = shot(page, `E.projs.some((p) => p.look === 'six' && p.t > 0.1)`, `223_${tag}_six`); const letGo = await hold('atk'); await six; await letGo(); await expect.poll(() => gear(page, '六响')).toBeGreaterThan(0);
  await idle(page); expect(await gear(page, '赌徒（2 件）')).toBeGreaterThanOrEqual(1);
  // 枪舞 with the panel open in it
  await ready(page); await pressSkill(page, 'gunDance', tap); await page.waitForFunction(() => window.__game.hero.mkey === 'gunDance' && window.__game.hero.mt > 0.2); await pressSkill(page, 'ammo', tap); await shot(page, `s.swapOpen && h.mkey === 'gunDance'`, `223_${tag}_dance`);
  await pick(page, 'burst', 'ArrowDown', tap); expect(await page.evaluate(() => window.__game.hero.mkey)).toBe('gunDance'); await shot(page, `h.mkey === 'gunDance' && s.ammo === 'burst'`, `223_${tag}_dance2`); await expect.poll(() => gear(page, '荒野（5 件）')).toBe(1); await idle(page);
  // 回头客: out, a turn, back
  await wear(page, '回头客'); await idle(page); await ready(page); const back = shot(page, `E.projs.filter((p) => p.look === 'home' && p.t > 0.13).length > 0`, `223_${tag}_back`); await pressSkill(page, 'fanfire', tap); await back; await expect.poll(() => gear(page, '回头客')).toBeGreaterThan(3); await idle(page);
  // 致命一枪 aimed full fells the post: the chip, and it is ready again
  await page.evaluate(() => { const G = window.__game as E, p = G.ents.find((e: E) => e.kind === 'post'); p.post.hp = 100; p.hp = 1; p.maxHp = 100; }); await ready(page);
  const chip = shot(page, `(E.stats().gear['赌徒（3 件）']?.n ?? 0) === 1 && (window.__c = (window.__c ?? 0) + 1) > 14`, `223_${tag}_chip`); const up = await hold('deadeye'); await page.waitForFunction(() => ((window.__game.state() as E).charge?.p ?? 0) >= 1); await up(); await chip; expect(await page.evaluate(() => window.__game.hero.cds.deadeye)).toBe(0); expect(await gear(page, '赌徒（3 件）')).toBe(1);
  const p95 = await page.evaluate(() => { const f = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; }); console.log(`[223] ${tag}: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  expect(errors).toEqual([]); await ctx.close();
});

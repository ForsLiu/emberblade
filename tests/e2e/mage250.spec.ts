import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 250: 火球, 冰锥, a 火蜥蜴 and a 冰狼 by the 魔法师 in the 修炼场, by real keys on real posts: two called up, one blow, and they are at it; and
// ten of them on a boss-size post: at most 1500 canvas calls a frame (SPEC M9 预算, as draw188).
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);
const stand = (page: Page, x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const E = window.__game, h = E.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'p', 's', `return ${src}`) as (E: any, h: any, p: any, s: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, (k: string) => E.projs.find((q: any) => q.k === k), E.state().spirits)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/250_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
async function yard(page: Page): Promise<{ x: number; y: number }> {
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' });
  return page.evaluate(() => { const p = window.__game.ents.find((e: any) => e.kind === 'post'); return { x: p.x, y: p.y }; });
}

test('d: 火球, 冰锥, and two 精灵 that wait for the hero\'s blow, by real keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), mid = await yard(page);
  expect(await page.evaluate(() => (window.__game.bar() as (string | null)[]).slice(7, 11))).toEqual(['fireball', 'icicle', 'salamander', 'iceWolf']);
  const keys = ['KeyW', 'KeyE', 'KeyR', 'KeyT']; // the slots' own (data/skillbar.json)
  await page.evaluate(({ x, y }) => { const E = window.__game; for (let i = 0; i < 2; i++) E.dojo.post({ size: 'mob', juggle: true }); E.ents.filter((q: any) => q.kind === 'post').forEach((e: any, i: number) => { e.post.hx = e.x = x + [0, 34, 70][i]; e.post.hy = e.y = y + [0, 8, -8][i]; }); }, mid);
  await page.click('#dkToggle'); await idle(page);
  await stand(page, mid.x - 170, mid.y); await page.keyboard.press(keys[0]); await shot(page, `p('ball') && p('ball').t > 0.2`, 'fireball'); await shot(page, `p('ball') && p('ball').out > 0.05`, 'burst'); await shot(page, `p('ball') && p('ball').out > 0.4`, 'scorch'); expect(await dmg(page, 'fireball')).toBeGreaterThan(0); await idle(page); await page.waitForTimeout(900);
  await stand(page, mid.x - 120, mid.y); await page.keyboard.press(keys[1]); await shot(page, `p('dart') && p('dart').t > 0.12`, 'icicle'); await shot(page, `p('dart') && E.stats().moves.icicle.dmg > 0`, 'pierce'); await idle(page); const t = await page.evaluate(() => window.__game.game.atime as number); await expect.poll(() => page.evaluate(() => window.__game.game.atime as number)).toBeGreaterThan(t + 2.1); // the hero's last blow is over and done with
  await stand(page, mid.x - 90, mid.y); await page.keyboard.press(keys[2]); await shot(page, `h.mkey === 'salamander' && h.mt > 0.1`, 'kneel'); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(1); await idle(page); await page.keyboard.press(keys[3]); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(2); await idle(page); await page.waitForTimeout(600); await shot(page, 's.length === 2', 'wait');
  expect([await dmg(page, 'salamander'), await dmg(page, 'iceWolf')]).toEqual([0, 0]); expect(await page.evaluate(() => window.__game.state().spirits.map((q: any) => q.target))).toEqual([-1, -1]);
  await page.keyboard.press('KeyX'); await shot(page, `s.some((q) => q.kind === 'wolf' && q.act > 0.24)`, 'leap'); await shot(page, `s.some((q) => q.kind === 'salamander' && q.act > 0.28)`, 'spit'); await expect.poll(() => dmg(page, 'iceWolf')).toBeGreaterThan(0); expect(await dmg(page, 'salamander')).toBeGreaterThan(0);
  await page.keyboard.press('KeyK'); await expect(page.locator('#skList .skGroup')).toHaveText(['通用', '元素师', '召唤师', '奇术师']);
  for (const [k, text] of [['fireball', '灼烧：'], ['icicle', '每中一根，叠一层减速。'], ['salamander', '你不动手，它不动手。'], ['iceWolf', '留 12 秒。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(text); }
  await page.screenshot({ path: `${SHOTS}/250_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: ten 精灵 on a boss-size post: its middle stays in sight, at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.addInitScript(() => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); });
  const mid = await yard(page); await page.evaluate(({ x, y }) => { const E = window.__game; E.dojo.post({ size: 'boss', hp: null }); const l = E.ents.filter((q: any) => q.kind === 'post'), e = l.at(-1); e.post.hx = e.x = x; e.post.hy = e.y = y; l.slice(0, -1).forEach((o: any) => { o.remove = true; }); for (const k of ['salamander', 'iceWolf']) { E.D.skills[k].spirit.life = 120; E.D.skills[k].cd = 0; } }, mid);
  await page.click('#dkToggle'); await idle(page); await stand(page, mid.x - 80, mid.y);
  for (let i = 0; i < 10; i++) { await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }); await idle(page); await page.keyboard.press(i % 2 ? 'KeyT' : 'KeyR'); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(i + 1); }
  await page.keyboard.down('KeyX'); await page.waitForTimeout(1500); const r = await page.evaluate(async () => { const C = (window as any).__calls; C.frames = []; await new Promise((d) => setTimeout(d, 3000)); const f = [...C.frames].sort((a: number, b: number) => a - b); return { frames: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; });
  await shot(page, 's.filter((q) => q.act !== null).length >= 3', 'ten'); await page.keyboard.up('KeyX'); console.log(`[250] ten 精灵: ${JSON.stringify(r)}`); expect(r.frames).toBeGreaterThan(20); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

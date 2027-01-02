import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 338: 圣骑士's own gear in the 修炼场 by real keys: 晨祷's 圣光护盾 with the third candle, 曙光's columns, 烛台's wax as 复苏 is let go, 晨钟 at a 完美举盾; each counted in its own row; the words in the equipment info. At most
// 1500 canvas calls a frame.
type E = any;
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/338_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 圣骑士 in `names`, `n` skeletons before him. */
async function hall(page: Page, names: string[], n: number): Promise<void> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '圣骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(({ names: l, m }) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); for (const x of l) { const id = G.D.equipment.findIndex((q: E) => q.name === x); G.dojo.set({ gear: { [G.D.equipment[id].slot]: id } }); } G.save.bar.splice(0, 14, 'altar', 'pray', 'revive', 'aegis', 'sanctum', 'maul', 'swath', 'lightRush', 'lightHammer', 'guard', ...Array(4).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, { names, m: n });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 462 + i * 34, y: 226 + [0, 12, -10, 8, -6][i % 5], face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 410, y: 226, face: 1 }); });
}
const SETS = ['晨祷的白甲', '晨祷的护膝', '晨祷的白翎盔', '晨祷的铁靴', '晨祷的白手甲', '烛台的蜡泪镯', '烛台的灯芯坠', '烛台的铜托戒'];
const gear = (page: Page): Promise<Record<string, { n: number; dmg: number }>> => page.evaluate(() => window.__game.stats().gear);

test('d: 晨祷, 烛台 and 曙光: a column a stage, the 护盾 with the third, the wax; the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); await hall(page, [...SETS, '曙光'], 3); await shot(page, `h.state === 'idle'`, 'daybreak-rest');
  const pray = await code(page, 'pray'), rev = await code(page, 'revive'); await page.evaluate(() => { (window as any).__calls.frames = []; }); await page.keyboard.down(pray); await shot(page, 's.holy.n === 1 && s.paladinGear.columns > 0', 'column'); await shot(page, 's.ward && s.ward.since < 0.1', 'veil'); await shot(page, 's.ward && s.ward.since > 0.25', 'veiled'); await page.keyboard.up(pray); await idle(page);
  await page.evaluate(() => { const h = window.__game.hero; h.cds.revive = 0; h.hp = h.maxHp; }); await page.keyboard.down(rev); await shot(page, 's.pressed?.n >= 3', 'kept'); await page.keyboard.up(rev); await shot(page, 's.paladinGear.spills > 0', 'spill0'); await page.evaluate(() => { const G = window.__game; return new Promise<void>((d) => { const t = G.game.atime, f = (): void => { if (G.game.atime > t + 0.1) d(); else requestAnimationFrame(f); }; f(); }); }); await shot(page, 's.paladinGear.spills > 0', 'spill'); await idle(page);
  const g = await gear(page); expect(g['曙光'].dmg).toBeGreaterThan(0); expect(g['曙光'].n).toBeGreaterThanOrEqual(3); expect(g['烛台'].dmg).toBeGreaterThan(0); expect(g['晨祷（5 件）'].n).toBe(1); const f = await page.evaluate(() => { const l = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: l.length, p95: l[Math.floor(l.length * 0.95)], max: l.at(-1) }; }); console.log('[338] canvas calls a frame', JSON.stringify(f)); expect(f.p95).toBeLessThanOrEqual(1500);
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="pray"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「晨祷」5 件：祈祷到三阶，自动罩上圣光护盾。10 秒一次，中间要打中过敌人。'); await expect(page.locator('#skillTip')).toContainText('「曙光」：每叠一阶圣能，身边落下一道光柱。落过 3 道，要打中敌人才有下一道。'); await page.screenshot({ path: `${SHOTS}/338_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 晨钟: a 完美举盾 by the key rings it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await hall(page, ['晨钟'], 2); await shot(page, `h.state === 'idle'`, 'bell-rest'); const k = await code(page, 'guard');
  // a post that strikes back, in his reach; the shield up 0.1 s before its arm comes down
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; G.dojo.spawn('skeleton', { act: true }); G.ents.at(-1).inv = 0; });
  const wind = await page.evaluate(() => window.__game.D.monsters.skeleton.attacks.slash.wind as number); await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.kind === 'skeleton' && e.state !== 'spawn'))).toBe(true);
  await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: E) => e.kind === 'skeleton'); Object.assign(m, { x: G.hero.x + 34, y: G.hero.y, hp: 1e7, maxHp: 1e7 }); });
  await page.waitForFunction((w) => window.__game.ents.some((e: E) => e.kind === 'skeleton' && e.state === 'wind' && e.st > w - 0.1), wind, { polling: 'raf' }); await page.keyboard.down(k); await shot(page, 's.paladinGear.rings > 0', 'ring0'); await shot(page, 's.guard.sincePerfect > 0.12', 'ring'); await shot(page, 's.guard.sincePerfect > 0.28', 'ring2'); await page.keyboard.up(k);
  expect((await gear(page))['晨钟'].dmg).toBeGreaterThan(0); expect(await page.evaluate(() => (window.__game.state() as E).holy.n)).toBe(1);
  expect(errors).toEqual([]); await ctx.close();
});

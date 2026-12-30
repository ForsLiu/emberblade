import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 305c: the 猎人's pictures put right, by real keys: a pot going up under a boss's warning, a 营火 and what it reaches, 终猎 cut short by a 前滚翻, the ring on 赛琳娜's eye; thirty traps at once within the canvas budget; 你的影子 as each branch.
type E = any;
const BAR = ['hunt', 'beartrap', 'blastTrap', 'campfire', 'brand', 'fullDraw', 'arrowRain'], CODE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyQ'];
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'b', `return ${src}`) as (g: E, h: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.find((e: E) => e.kind === 'boss'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12_000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/305c_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 刺客 of branch `br`; `boss` before him, doing nothing. */
async function yard(page: Page, br: string, boss?: string): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(([b, bar, q]) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch(b); G.save.bar.splice(0, 14, ...(bar as unknown as never[]), ...Array(14 - bar.length).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; if (q) G.dojo.spawn(q, { act: false }); }, [br, BAR, boss] as const);
  if (boss) await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.kind === 'boss' && !['spawn', 'seated'].includes(e.state))), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game, b = G.ents.find((e: E) => e.kind === 'boss'); Object.assign(G.hero, { x: 340, y: 232, face: 1 }); if (b) Object.assign(b, { x: 440, y: 232, face: -1, state: 'idle', cd: 99, hp: 1e7, maxHp: 1e7 }); });
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(CODE[BAR.indexOf(k)]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const wind = (page: Page, mv: string): Promise<void> => page.evaluate((q) => { const G = window.__game, b = G.ents.find((e: E) => e.kind === 'boss'); Object.assign(b, { state: 'wind', mv: q, st: 0, vx: 0, vy: 0, brkCd: 0, hitDone: false, face: -1, cdir: -1, mk: [] }); }, mv);

test('d: a pot under a warning, a 营火 and its embers, the ring on her eye, 终猎 cut short', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 'hunter', 'selene');
  await key('brand'); await expect.poll(() => page.evaluate(() => window.__game.prey?.prey)).toBe(true); await idle(page);
  await page.evaluate(() => { const b = window.__game.ents.find((e: E) => e.kind === 'boss'); b.foe.act = true; Object.assign(b, { state: 'idle', st: 0, x: 440, brkCd: 0, cd: 0.24 }); }); await shot(page, `b.cd <= 0.18 && b.cd > 0`, 'eye'); await page.evaluate(() => { const b = window.__game.ents.find((e: E) => e.kind === 'boss'); b.foe.act = false; Object.assign(b, { state: 'idle', cd: 99, mv: '' }); });
  await page.evaluate(() => { const G = window.__game, b = G.ents.find((e: E) => e.kind === 'boss'); b.x = 700; G.hero.x = 380; }); await key('blastTrap'); await idle(page); await page.evaluate(() => { window.__game.hero.x = 320; }); await key('beartrap'); await idle(page); await key('campfire'); await shot(page, `h.mkey === 'campfire' && h.mt > 0.3`, 'breath'); await idle(page); await shot(page, 'true', 'embers');
  await page.evaluate(() => { const G = window.__game, b = G.ents.find((e: E) => e.kind === 'boss'), q = G.traps.find((t: E) => t.S.blast); b.x = q.x + 4; b.y = q.y; b.state = 'idle'; }); await wind(page, 'thrust'); await shot(page, `!G.traps.some((t) => t.S.blast)`, 'boom0'); await page.waitForTimeout(70); await shot(page, 'true', 'boom1'); await page.waitForTimeout(90); await shot(page, 'true', 'boom2');
  await key('hunt'); await shot(page, `h.mkey === 'hunt' && h.mt > 0.32`, 'whistle'); await idle(page); await key('beartrap'); await idle(page); await page.waitForTimeout(250); await shot(page, 'true', 'next'); await key('hunt'); await shot(page, `h.mkey === 'hunt' && h.mt > 1.15`, 'drawn'); await shot(page, `h.mt > 1.44`, 'over');
  await page.waitForFunction(() => window.__game.hero.mkey === 'hunt' && window.__game.hero.mt > 1.83, undefined, { polling: 'raf' }); await page.evaluate(() => { window.__game.hero.backCd = 0; }); await page.keyboard.press('KeyC'); await page.waitForFunction(() => window.__game.hero.mkey === 'roll', undefined, { polling: 'raf', timeout: 5000 }); await shot(page, `h.mkey === 'roll' && h.mt > 0.1`, 'roll'); expect(errors).toEqual([]); await ctx.close();
});

test('d: thirty traps, embers on every one of them near the fire: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 'hunter');
  for (let i = 0; i < 6; i++) { await page.evaluate((n) => { window.__game.dojo.spawn('skeleton', { act: false }); void n; }, i); } await key('campfire'); await key('beartrap'); await key('blastTrap'); await idle(page);
  await page.evaluate(() => { const G = window.__game, l = G.traps as unknown as E[], two = [l[0], l[1]]; for (let i = 0; l.length < 30; i++) l.push({ ...two[i % 2], x: 200 + (i % 14) * 24, y: 205 + (i % 3) * 18, t: 1 }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 560 + i * 16, y: 215 + (i % 3) * 14, hp: 1e7, maxHp: 1e7 })); (window as any).__calls.frames = []; });
  await page.waitForTimeout(900); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)] }; }); console.log('[305c] canvas calls a frame', JSON.stringify(r)); await shot(page, 'G.traps.length >= 30', 'thirty'); expect(r.n).toBeGreaterThan(10); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

for (const [br, moves] of [['raven', ['sweep', 'jabs']], ['venom', ['numbDart', 'jabs']], ['hunter', ['blastTrap', 'arrowRain']]] as const) test(`d: 你的影子 as a ${br}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await yard(page, br, 'shadow'); await shot(page, `b.state === 'idle'`, `${br}_rest`);
  for (const mv of moves) { await page.evaluate(() => { window.__game.hero.inv = 9; }); await wind(page, mv); await shot(page, `b.mv === '${mv}' && b.state === 'wind' && b.st > 0.4`, `${br}_${mv}0`); await shot(page, `b.mv === '${mv}' && b.state === 'act' && b.st > 0.06`, `${br}_${mv}1`); await shot(page, `b.state !== 'wind' && (b.state !== 'act' || b.st > 0.55)`, `${br}_${mv}2`); }
  expect(errors).toEqual([]); await ctx.close();
});

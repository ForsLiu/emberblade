import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 336: 宣判 in the 修炼场 by real keys: the net up, 罪状 sliding from one to the others, 破甲斩's wave, chains all round, what is left of a 处刑, 化身 with little in the box; 末日审判, himself and as the 夜罚者, an
// enemy's warning in sight; the words; the moves frame by frame. At most 1500 canvas calls a frame.
type E = any;
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/336_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 惩戒骑士, `n` skeletons before him. */
async function hall(page: Page, n: number): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '惩戒骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate((m) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.save.bar.splice(0, 14, 'sentence', 'sunder', 'chains', 'dread', 'burnSin', 'verdict', 'avatar', 'bash', 'maul', 'guard', ...Array(4).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, n);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 455 + i * 34, y: 226 + [0, 12, -10, 8, -6][i % 5], face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 410, y: 226, face: 1 }); });
  return async (k) => { await idle(page); const key = await code(page, k), c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const sins = (page: Page): Promise<number> => page.evaluate(() => (window.__game.state() as E).sentence?.sins ?? -1);

test('d: 宣判 opened, 罪状 handed on, its reactions, 化身; 末日审判', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 4);
  await key('sentence'); await shot(page, `h.mkey === 'sentence' && h.mt > 0.42`, 'open'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('sentence'); await shot(page, 's.sentence.sins === 0', 'rest');
  await key('sunder'); await shot(page, `h.mkey === 'sunder' && G.projs?.length || h.mt > 0.3`, 'wave'); await key('bash'); await shot(page, 's.sentence.handed > 0', 'handing'); await idle(page); await expect.poll(() => sins(page)).toBeGreaterThanOrEqual(6); await shot(page, `h.state === 'idle'`, 'knots');
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => { e.x = G.hero.x + [90, 130, -90, -130][i]; e.y = 226; }); }); await key('chains'); await shot(page, `h.mkey === 'chains' && h.mt > 0.2`, 'round'); await idle(page);
  await page.evaluate(() => { window.__game.hero.face = 1; }); await key('verdict'); await shot(page, `h.mkey === 'verdict' && h.mt > 0.78`, 'rest_of_it'); await idle(page); await page.evaluate(() => window.__game.box(15)); await key('avatar'); await idle(page); expect(await page.evaluate(() => (window.__game.state() as E).night.on)).toBe(true); await page.evaluate(() => window.__game.box(100)); await shot(page, `h.state === 'idle' && h.z === 0`, 'night');
  await expect.poll(() => page.evaluate(() => { window.__game.box(0); return (window.__game.state() as E).night.on; })).toBe(false); await idle(page); await page.evaluate(() => { const G = window.__game; G.hero.x = 410; G.hero.face = 1; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => { e.x = 440 + i * 36; e.y = 226 + i * 4 - 8; }); }); await key('burnSin'); await idle(page);
  await key('sentence'); await shot(page, `h.mkey === 'sentence' && h.mt > 0.8`, 'lowering'); await shot(page, `h.mkey === 'sentence' && h.mt > 1.16`, 'still'); await shot(page, 's.doomed && s.doomed.t > 0.02', 'down'); await shot(page, 's.doomed && s.doomed.t > 0.25', 'stands'); await shot(page, 's.doomed && s.doomed.t > 0.8', 'dust'); await idle(page); expect(await page.evaluate(() => window.__game.dojo.stats().moves['sentence.unleash'].dmg)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 }); await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="sentence"] .tipName'); await expect(page.locator('#skillTip')).toContainText('末日审判：全场每条罪状，伤害加 6%。'); await page.screenshot({ path: `${SHOTS}/336_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 末日审判 by the 夜罚者, somebody big winding up: the warning in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await hall(page, 1);
  await key('sentence'); await idle(page); await page.evaluate(() => { const G = window.__game; G.box(100); G.ents.find((e: E) => e.kind === 'skeleton').remove = true; G.dojo.spawn('golem', { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + 60, y: G.hero.y, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 99, brkCd: 99 }); }); await key('avatar'); await idle(page);
  await page.evaluate(() => { const G = window.__game, id = setInterval(() => { G.box(100); const m = G.ents.find((e: E) => e.kind === 'golem'); if (G.hero.mkey === 'sentence' && G.hero.mt > 1.2 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('sentence'); await shot(page, `h.mkey === 'sentence' && h.mt > 0.9`, 'night_up'); await shot(page, `s.doomed && s.doomed.t > 0.02 && G.ents.some((e) => e.kind === 'golem' && e.state === 'wind')`, 'warning'); expect(await page.evaluate(() => (window.__game.state() as E).night.on)).toBe(true); expect(errors).toEqual([]); await ctx.close();
});

test('d: six skeletons with everything against them, 末日审判: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await hall(page, 6);
  await key('sentence'); await key('sunder'); await idle(page); await page.evaluate(() => { (window as any).__calls.frames = []; }); for (const k of ['chains', 'dread', 'burnSin', 'bash', 'verdict']) await key(k); await page.keyboard.down('KeyX'); await page.waitForTimeout(1500); await page.keyboard.up('KeyX'); await key('sentence'); await expect.poll(() => page.evaluate(() => !!(window.__game.state() as E).doomed)).toBe(true); await idle(page);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[336] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

/** A key pressed on page `page`, and its move begun: on a slow machine he is still idle for a while after the press. */
const begun = async (page: Page, key: string): Promise<void> => { const c = await page.evaluate(() => window.__game.hero.cast as number); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
test('d: the moves frame by frame, himself and the 夜罚者', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 40 }); G.dojo.set({ hero: { learnAll: true, infMp: true } }); if (!G.save.bar.includes('sentence')) G.save.bar[0] = 'sentence'; if (!G.save.bar.includes('avatar')) G.save.bar[1] = 'avatar'; });
  const k = await code(page, 'sentence'), fresh = (): Promise<void> => page.evaluate(() => { const h = window.__game.hero; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); await fresh(); await strip(page, 'judge', { name: 'sentence', n: 40, every: 2, has: ['sentence'], keys: tap(k) }, 336); await idle(page); await strip(page, 'judge', { name: 'sentenceOut', n: 148, every: 7, has: ['sentence'], keys: tap(k) }, 336); await idle(page);
  await page.evaluate(() => { const G = window.__game; G.awakeSet?.({ left: 0.01 }); }); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).awake)).toBeNull(); await fresh(); await begun(page, k); await idle(page); await page.evaluate(() => window.__game.box(100)); await begun(page, await code(page, 'avatar')); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).night.on)).toBe(true); await idle(page); await page.evaluate(() => window.__game.box(100)); await strip(page, 'night', { name: 'sentenceOut', n: 148, every: 7, has: ['sentence'], keys: tap(k) }, 336); expect(errors).toEqual([]); await page.context().close();
});

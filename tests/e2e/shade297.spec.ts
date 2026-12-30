import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 297: 影缚 in the 修炼场 by real keys: torn off the floor, at the other side of whom he fights, striking as he does, changing places; 影葬's waves, an enemy's warning in sight under them; the words. In sight beside
// 你的影子 and the 影子孩子. At most 1500 canvas calls a frame.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const KEYS = { twinShade: 'KeyA', imprint: 'KeyS', jabs: 'KeyD', sweep: 'KeyF', decoy: 'KeyG' } as const;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/297_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
/** The 修炼场 as a Lv 40 影舞者, `n` of kind `kind` in a row before him. */
async function yard(page: Page, n: number, kind = 'skeleton', act = false): Promise<(k: keyof typeof KEYS) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(([m, k, a]) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, 'twinShade', 'imprint', 'jabs', 'sweep', 'decoy', ...Array(9).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < (m as number); i++) G.dojo.spawn(k, { act: a }); }, [n, kind, act] as const);
  await expect.poll(() => page.evaluate((k) => window.__game.ents.filter((e: E) => e.kind === k && e.state !== 'spawn').length, kind)).toBe(n);
  await page.evaluate((k) => { const G = window.__game; G.ents.filter((e: E) => e.kind === k).forEach((e: E, i: number) => Object.assign(e, { x: 440 + i * 34, y: 232 + [0, 9, -9, 7, -6][i % 5], face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 400, y: 232, face: 1 }); }, kind);
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(KEYS[k]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);

test('d: 影缚 opened, striking from the other side, changing places; 影葬', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 3);
  await key('twinShade'); await shot(page, `h.mkey === 'twinShade' && h.mt > 0.3`, 'open'); await idle(page); await page.waitForTimeout(350); await shot(page, `s.twin?.on === 'foe'`, 'stands'); expect(await page.evaluate(() => (window.__game.state() as E).awake.id)).toBe('twinShade');
  await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.06`, 'stab'); await idle(page); expect(await dmg(page, 'twinShade')).toBeGreaterThan(0); await key('jabs'); await shot(page, `h.mkey === 'jabs' && h.mt > 0.4`, 'jabs'); await key('sweep'); await shot(page, `h.mkey === 'sweep' && h.mt > 0.1`, 'sweep'); await idle(page);
  const x = await page.evaluate(() => [window.__game.hero.x, (window.__game.state() as E).twin.x]); await key('imprint'); await shot(page, `h.mkey === 'imprint' && h.mt > 0.1`, 'swap'); await idle(page); const y = await page.evaluate(() => [window.__game.hero.x, (window.__game.state() as E).twin.x]); expect(Math.sign(y[0] - y[1])).toBe(-Math.sign(x[0] - x[1]));
  await key('decoy'); await idle(page); await shot(page, 'true', 'decoy');
  await page.evaluate(() => { window.__game.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: window.__game.hero.x + [-70, 60, 110][i], y: 226 + i * 6 })); });
  await key('twinShade'); await shot(page, `h.mkey === 'twinShade' && h.mt > 0.33`, 'dark'); await shot(page, `s.burial?.i === 1`, 'wave1'); await shot(page, `s.burial?.i === 2 && s.burial.t > 0.3`, 'wave2'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).burial)).toBeNull(); await shot(page, 'true', 'after');
  expect(await dmg(page, 'twinShade')).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.stats().awake)).toMatchObject({ opens: 1, releases: 1 });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="twinShade"] .tipName'); await expect(page.locator('#skillTip')).toContainText('影印没有冷却，和影子换位置。'); await page.screenshot({ path: `${SHOTS}/297_d_tip.png` }); expect(errors).toEqual([]); await ctx.close();
});

test('d: 影葬 over one that winds up: its warning still in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 1);
  await key('twinShade'); await idle(page); await page.evaluate(() => { const G = window.__game; G.ents.find((e: E) => e.kind === 'skeleton').remove = true; for (const [k, dx, dy] of [['golem', 80, 0], ['imp', 170, -14]] as const) { G.dojo.spawn(k, { act: true }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + dx, y: G.hero.y + dy, inv: 0, state: 'idle', hp: 1e6, maxHp: 1e6, cd: 0, brkCd: 99 }); } });
  await page.evaluate(() => { const G = window.__game, id = setInterval(() => { const m = G.ents.find((e: E) => e.kind === 'golem'); if (((G.state() as E).burial?.t ?? 0) > 0 && m) { clearInterval(id); Object.assign(m, { state: 'wind', st: 0, vx: 0 }); } }, 5); });
  await key('twinShade'); await shot(page, `s.burial && s.burial.t > 0 && G.ents.some((e) => e.kind === 'golem' && e.state === 'wind' && e.st > 0.15)`, 'warning'); expect(errors).toEqual([]); await ctx.close();
});

test('d: beside 你的影子 his shadow is not to be taken for it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 1);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E) => { e.remove = true; }); G.dojo.spawn('shadow', { act: false }); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.bid === 'shadow' && e.state !== 'spawn')), { timeout: 10_000 }).toBe(true); await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: E) => e.bid === 'shadow'); Object.assign(m, { x: 470, y: 232, hp: 1e7, maxHp: 1e7 }); Object.assign(G.hero, { x: 400, y: 232, face: 1 }); });
  await key('twinShade'); await idle(page); await page.waitForTimeout(350); await key('decoy'); await idle(page); await shot(page, `s.twin?.on === 'foe'`, 'yours'); expect(errors).toEqual([]); await ctx.close();
});

test('d: beside the 影子孩子 in the corner of a room', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.goto('./?dev');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, cls: 'assassin', branch: 'raven', bar: ['twinShade', 'imprint', 'jabs', 'sweep', 'decoy'], flags: { ...FIXTURE.flags, seen: ['master.raven'] } });
  await openGame(page); await page.click('#tCont'); await departTo(page, 1, false); await page.evaluate(() => new Promise<void>((done) => { const G = window.__game; G.auto(true, { style: 'walk' }); const look = (): void => { if (G.game.cleared) { G.auto(false); done(); } else requestAnimationFrame(look); }; look(); })); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).shade?.phase)).toBe('watch');
  await page.evaluate(() => { const G = window.__game, h = G.hero, k = (G.state() as E).shade; Object.assign(h, { x: k.x + 60, y: 222, vx: 0, state: 'idle', move: null, face: -1 }); G.save.bar[0] = 'twinShade'; h.mp = h.maxMp; h.cds.twinShade = 0; }); await page.keyboard.press('KeyA'); await shot(page, `s.twin && h.state === 'idle'`, 'kid'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a dozen posts, 影缚, 影分身 and 影葬: at most 1500 canvas calls a frame', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT); const key = await yard(page, 6);
  await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 12; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 300 + i * 24; e.post.hy = e.y = 232 + [0, 9, -9, 7, -6][i % 5]; }); }); await key('twinShade'); await key('decoy'); await page.evaluate(() => { (window as any).__calls.frames = []; }); await key('jabs'); await key('twinShade'); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).burial?.i ?? 0)).toBeGreaterThan(2); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log('[297] canvas calls a frame', JSON.stringify(r)); expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});

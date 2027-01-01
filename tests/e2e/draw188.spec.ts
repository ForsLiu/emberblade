import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, VIEWPORTS } from './helpers';

// BACKLOG 188 (SPEC M7 验收·画面省一半): canvas calls, not milliseconds — the same on every machine for the same seed. Three seconds
// of the auto-fighter in the six heaviest places for each branch, then the title and 落星镇 with everybody lit: 95 frames of
// 100 take at most 1500 calls, and no canvas is made or read back once a fight is a second old. The loading words are gone.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')), MOST = 1500, SECS = 3;
const GUNS = ['cannon', 'clock', 'pistol'], WANDS = ['element', 'summon', 'chrono'], WAND = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'mage').weapon as number, GUN = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'gunner').weapon as number;
/** The same save as a 枪手's (BACKLOG 225). */
const MAGE = { cls: 'mage', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: WAND } : b)) };
const GUNNER = { cls: 'gunner', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)) };
const BLADE = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'assassin').weapon as number, KNIVES = { cls: 'assassin', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: BLADE } : b)) };
const SHIELD = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'knight').weapon as number, KNIGHT = { cls: 'knight', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: SHIELD } : b)) }, KNIGHTS = ['paladin', 'judge', 'dragon'];
const DAGGERS = ['raven', 'venom', 'hunter'];
const PLACES = { '黑泥洼第 1 间': [0, 0], '发条矿场首领': [3, 2], '星塔第 1 间': [6, 0], '探底第 6 层': 'dig', '天洞第 1 间': [10, 0], '影子': [10, 2] } as const;
interface Count { n: number; frames: number[]; made: number; read: number }
declare global { interface Window { __calls: Count } }

/** Counts every call of a 2D context, a drawn frame at a time (getTransform draws nothing). */
function counting(): void {
  const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C: Count = window.__calls = { n: 0, frames: [], made: 0, read: 0 };
  for (const k of Object.getOwnPropertyNames(P)) {
    const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue;
    P[k] = function (this: unknown, ...a: unknown[]) { C.n++; if (k === 'getImageData') C.read++; return (f as (...x: unknown[]) => unknown).apply(this, a); };
  }
  const make = document.createElement.bind(document); document.createElement = ((t: string, o?: ElementCreationOptions) => { if (t === 'canvas') C.made++; return make(t, o); }) as typeof document.createElement;
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
}
async function load(page: Page, branch: string): Promise<void> {
  await page.addInitScript(counting); await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, ...(GUNS.includes(branch) ? GUNNER : WANDS.includes(branch) ? MAGE : ['raven', 'venom', 'hunter'].includes(branch) ? KNIVES : KNIGHTS.includes(branch) ? KNIGHT : {}), branch, well: { runs: 3, best: 6, dig: 6, open: true } });
  await openGame(page, '?seed=188'); await expect(page.locator('#loading')).toHaveCount(0);
}
/** The next SECS seconds from what is on screen now; `fight`: a canvas made or read back counts as wrong. */
async function count(page: Page, name: string, fight = true): Promise<void> {
  const r = await page.evaluate(async (ms) => { const C = window.__calls; C.frames = []; C.made = C.read = 0; await new Promise((done) => setTimeout(done, ms)); const f = [...C.frames].sort((a, b) => a - b); return { frames: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1), made: C.made, read: C.read }; }, SECS * 1000);
  console.log(`[188] ${name}: ${JSON.stringify(r)}`);
  expect(r.frames, name).toBeGreaterThan(20); expect(r.p95, name).toBeLessThanOrEqual(MOST); if (fight) expect([r.made, r.read], `${name}: canvases made, read back`).toEqual([0, 0]);
}
async function fight(page: Page, tag: string, place: keyof typeof PLACES): Promise<void> {
  await page.evaluate((at) => { const G = window.__game; G.auto(false); if (at === 'dig') G.well({ mode: 'abyss', seed: 188, start: 6 }); else { G.goto('play', at[0]); if (at[1]) G.room(at[1]); } G.auto(true); }, PLACES[place]);
  await expect.poll(() => page.evaluate(() => window.__game.stats().time)).toBeGreaterThan(1);
  await count(page, `${tag} ${place}`);
}
const desktop = async (browser: Browser): Promise<Page> => (await browser.newContext({ viewport: VIEWPORTS.desktop })).newPage();

for (const branch of ['blood', 'rune', 'saint', ...GUNS, ...WANDS /* BACKLOG 272 */, ...DAGGERS /* 305d */]) test(`d: ${branch}: at most ${MOST} canvas calls a frame in six places`, async ({ browser }) => {
  const page = await desktop(browser), errors = collectErrors(page); await load(page, branch);
  for (const place of Object.keys(PLACES) as (keyof typeof PLACES)[]) await fight(page, branch, place);
  expect(errors).toEqual([]); await page.context().close();
});
// BACKLOG 329: the 骑士's three the same way. BACKLOG 293 (SPEC M10 验收 动作和画面): the 刺客's three where he can go so far; the 影舞者's shadow and 影印 were a call a pixel. The six places for them: BACKLOG 305.
for (const branch of [...DAGGERS, ...KNIGHTS]) test(`d: ${branch}: at most ${MOST} canvas calls a frame in the first chapter and 巡井`, async ({ browser }) => {
  const page = await desktop(browser), errors = collectErrors(page); await load(page, branch); expect(await page.evaluate(() => window.__game.save.cls)).toBe(KNIGHTS.includes(branch) ? 'knight' : 'assassin');
  for (const [name, at] of [['旧矿坑第 1 间', [1, 0]], ['黄铜大厅第 2 间', [4, 1]], ['黄铜大厅首领', [4, 2]], ['巡井', 'rogue']] as const) {
    await page.evaluate((p) => { const G = window.__game; G.auto(false); if (p === 'rogue') G.well({ mode: 'rogue', seed: 188 }); else { G.goto('play', p[0]); if (p[1]) G.room(p[1]); } G.auto(true); }, at);
    await expect.poll(() => page.evaluate(() => window.__game.stats().time)).toBeGreaterThan(1); await count(page, `${branch} ${name}`);
  }
  expect(errors).toEqual([]); await page.context().close();
});
test('d: the title, and 落星镇 with everybody lit', async ({ browser }) => {
  const page = await desktop(browser), errors = collectErrors(page); await load(page, 'saint'); await count(page, '标题', false);
  await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => Object.values(window.__game.save.flags.rescued).filter(Boolean).length)).toBeGreaterThanOrEqual(12);
  await count(page, '落星镇', false); expect(errors).toEqual([]); await page.context().close();
});
for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) test(`${tag}: 天洞 on a phone`, async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, vp), errors = collectErrors(page); await load(page, 'rune');
  for (const place of ['天洞第 1 间', '影子'] as const) await fight(page, tag, place);
  expect(errors).toEqual([]);
  // the canvas gets coarser by itself, and the picture stays as big on the page (logic/res.ts; the frames here are made slow)
  const size = () => page.evaluate(() => { const c = document.getElementById('cv') as HTMLCanvasElement, r = c.getBoundingClientRect(); return { px: c.width / r.width, w: Math.round(r.width), cap: window.__game.res().cap }; });
  const a = await size(); expect([Math.round(a.px * 10) / 10, a.cap]).toEqual([3, 3]);
  await page.evaluate(() => { const G = window.__game; G.D.view.res.slow = 0.001; G.D.view.res.secs = 0.5; G.D.view.res.gain = 99; G.res(true); }); // gain 99: every step counts as a help (what a browser without a graphics card would make of it is chance)
  await expect.poll(async () => (await size()).cap).toBe(1); const b = await size(); expect([Math.round(b.px * 10) / 10, b.w]).toEqual([1, a.w]); await ctx.close();
  // and frames as slow as before (BACKLOG 227): one step down, back, and there it stays
  const two = await newMobilePage(browser, vp), p2 = two.page; await load(p2, 'rune'); await p2.evaluate(() => { const G = window.__game; G.goto('play', 10); G.auto(true); }); await expect.poll(() => p2.evaluate(() => window.__game.stats().time)).toBeGreaterThan(1); const caps = await p2.evaluate(async () => {
    const G = window.__game, seen: number[] = [3]; Object.assign(G.D.view.res, { slow: 0.001, secs: 0.5, gain: 0.0001 }); G.res(true);
    const t0 = performance.now(); while (performance.now() - t0 < 4000) { await new Promise((r) => requestAnimationFrame(r)); const c = G.res().cap; if (c !== seen.at(-1)) seen.push(c); } return seen;
  }); expect(caps).toEqual([3, 2, 3]); await two.ctx.close();
});

// The outline and the cold rim of 你的影子, and the hero's, are laid down from one silhouette cut to a box round them: in every move of the
// shadow, sword raised or swung out, and each of the hero's 7 basic moves they are the same as painted over the whole picture (the soft edge of its smoke rounds a shade apart).
for (const branch of ['blood', 'rune', 'saint', ...GUNS, ...WANDS /* BACKLOG 270 */, ...DAGGERS /* 304 */]) test(`d: ${branch}: no outline is cut short, whatever the move`, async ({ browser }) => {
  const page = await desktop(browser), errors = collectErrors(page); await load(page, branch);
  await page.evaluate(() => { const G = window.__game; G.goto('play', 10); G.room(2); G.game.god = true; });
  await page.waitForFunction(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }, undefined, { timeout: 10_000 });
  const r = await page.evaluate(async () => {
    const G = window.__game, e = G.game.boss, h = G.hero, cv = document.getElementById('cv') as HTMLCanvasElement, cut: string[] = [], c = cv.getContext('2d')!, shot = () => c.getImageData(0, 0, cv.width, cv.height).data; let n = 0, most = 0;
    const cls = G.save.cls as string, own = Object.keys(G.D.bosses.shadow.copies).filter((k) => (G.D.skills[k].cls ?? 'swordsman') === cls); // this class's own (BACKLOG 225)
    G.game.talk = []; G.game.frozen = true; const frame = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    const both = async (name: string) => { G.dbg.wholeRing = false; await frame(); const p = shot(); G.dbg.wholeRing = true; await frame(); const q = shot(); G.dbg.wholeRing = false; n++;
      let far = 0; for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 40) far++; most = Math.max(most, far); if (far > 7) cut.push(`${name}: ${far}`); }; // 7: one pixel of the picture on this canvas
    Object.assign(e, { x: 520, y: 250, z: 0, vx: 0, vy: 0, face: 1, flash: 0 }); Object.assign(h, { x: 380, y: 250, z: 0, state: 'idle', flash: 0 }); G.game.shake = 0;
    for (const mv of Object.keys({ ...G.D.bosses.shadow.attacks, ...Object.fromEntries(own.map((k) => [k, 1])) })) for (const [state, times] of [['wind', [0.15, 0.4, 0.8]], ['act', [0.03, 0.12]], ['recover', [0.05]]] as const) for (const st of times) { Object.assign(e, { mv, state, st }); await both(`${mv} ${state} ${st}`); }
    Object.assign(e, { state: 'idle', mv: '', st: 0, x: 900 });
    if (cls === 'swordsman') for (const mkey of Object.keys(G.D.moves)) for (const k of [0.2, 0.5, 0.8]) { const move = G.D.moves[mkey]; if (!(move.dur > 0)) continue; Object.assign(h, { inv: 1, state: 'move', mkey, move, mt: move.dur * k }); await both(`hero ${mkey} ${k}`); }
    return { n, most, moves: own.length, cut };
  });
  console.log(`[188] ${branch}: ${r.n} poses, at most ${r.most} px apart`); expect(r.moves).toBe(DAGGERS.includes(branch) ? 17 : WANDS.includes(branch) ? 16 : GUNS.includes(branch) ? 18 : 19); expect(r.n).toBeGreaterThan(DAGGERS.includes(branch) || WANDS.includes(branch) ? 110 : GUNS.includes(branch) ? 120 : 130); expect(r.cut).toEqual([]); expect(errors).toEqual([]); await page.context().close();
});

import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, VIEWPORTS } from './helpers';

// BACKLOG 188 (SPEC M7 验收·画面省一半): canvas calls, not milliseconds — the same on every machine for the same seed. Three seconds
// of the auto-fighter in the six heaviest places for each branch, then the title and 落星镇 with everybody lit: 95 frames of
// 100 take at most 1500 calls, and no canvas is made or read back once a fight is a second old. The loading words are gone.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')), MOST = 1500, SECS = 3;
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
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, branch, well: { runs: 3, best: 6, dig: 6, open: true } });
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

for (const branch of ['blood', 'rune', 'saint'] as const) test(`d: ${branch}: at most ${MOST} canvas calls a frame in six places`, async ({ browser }) => {
  const page = await desktop(browser), errors = collectErrors(page); await load(page, branch);
  for (const place of Object.keys(PLACES) as (keyof typeof PLACES)[]) await fight(page, branch, place);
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
  await page.evaluate(() => { const G = window.__game; G.D.view.res.slow = 0.001; G.D.view.res.secs = 0.5; G.res(true); });
  await expect.poll(async () => (await size()).cap).toBe(1); const b = await size(); expect([Math.round(b.px * 10) / 10, b.w]).toEqual([1, a.w]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 205: the 枪手's 加农炮, 火焰喷射器, 发条兵 and 哨戒炮台 in the 修炼场, by real keys (and fingers, landscape). A 炮台 set
// up and the hero standing by: it does not fire; one shot of the hero's, and it does. Ten machines at once: a frame still takes
// at most 1500 canvas calls (BACKLOG 188's budget).
type E = any;
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => { const h = window.__game.hero; return h.state === 'idle' && h.z === 0; })).toBe(true);
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((x) => window.__game.stats().moves[x]?.dmg ?? 0, k);
const machines = (page: Page): Promise<number> => page.evaluate(() => window.__game.state().machines.length);
const clock = (page: Page): Promise<number> => page.evaluate(() => window.__game.game.atime);
/** The 枪手 put on in the 修炼场 (everything learned). */
const ready = (page: Page) => page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }); });

test('d: a 炮台 waits for the hero\'s own shot; 加农炮, 火焰喷射器, 发条兵 by keys; ten machines at once', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await ready(page); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.D.skills.turret.machine.life = 60; }); // long springs: ten are out together however slow the machine is
  await stand(page, 150); await pressSkill(page, 'turret', false); await expect.poll(() => machines(page)).toBe(1); await idle(page);
  const t0 = await clock(page); await expect.poll(() => clock(page)).toBeGreaterThan(t0 + 1.5); expect(await dmg(page, 'turret')).toBe(0); await page.screenshot({ path: `${SHOTS}/205_d_waits.png` });
  await page.keyboard.press('KeyX'); await expect.poll(() => dmg(page, 'atk1')).toBeGreaterThan(0); await expect.poll(() => dmg(page, 'turret')).toBeGreaterThan(0);
  await shot(page, `E.state().machines.some((q) => q.fired !== null && q.fired < 0.06)`, '205_d_fires');
  await idle(page); await pressSkill(page, 'bigShot', false); await shot(page, `h.mkey === 'bigShot' && h.mt > 0.225`, '205_d_cannon'); await shot(page, `E.projs.some((p) => p.look === 'shell' && p.t > 0.12)`, '205_d_shell'); await shot(page, `!E.projs.some((p) => p.look === 'shell')`, '205_d_burst');
  await idle(page); expect(await dmg(page, 'bigShot')).toBeGreaterThan(0); await stand(page, 40); await pressSkill(page, 'flamer', false); await shot(page, `h.mkey === 'flamer' && h.mt > 0.6`, '205_d_flame');
  await idle(page); expect(await dmg(page, 'flamer')).toBeGreaterThan(0); await stand(page, 200); await pressSkill(page, 'windup', false); await shot(page, `E.state().machines.some((q) => q.kind === 'windup' && q.x > h.x + 105)`, '205_d_windup');
  await expect.poll(() => dmg(page, 'windup')).toBeGreaterThan(0); await idle(page);
  await stand(page, 150);
  for (let n = await machines(page); n < 10; n = await machines(page)) { await page.evaluate((i) => { const h = window.__game.hero; h.x += i % 2 ? 22 : -18; h.y = 196 + (i * 17) % 50; }, n); await pressSkill(page, 'turret', false); await expect.poll(() => machines(page)).toBeGreaterThan(n); await idle(page); }
  await stand(page, 100); await page.keyboard.press('KeyX'); await expect.poll(() => dmg(page, 'atk1')).toBeGreaterThan(0);
  const p95 = await page.evaluate(async () => { const C = (window as E).__n; C.frames = []; await new Promise((d) => setTimeout(d, 1500)); const f = [...C.frames].sort((a: number, b: number) => a - b); return f[Math.floor(f.length * 0.95)] as number; });
  console.log(`[205] ten machines: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500); await page.screenshot({ path: `${SHOTS}/205_d_ten.png` });
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="turret"] .tipName'); await expect(page.locator('#skillTip')).toContainText('你不动手，它不开火。'); await page.screenshot({ path: `${SHOTS}/205_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});

test('l: 哨戒炮台 and 火焰喷射器 by touch', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.landscape), errors = collectErrors(page, 'l ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await ready(page); await stand(page, 60);
  await pressSkill(page, 'turret', true); await expect.poll(() => machines(page)).toBe(1); await idle(page); expect(await dmg(page, 'turret')).toBe(0);
  await pressSkill(page, 'flamer', true); await shot(page, `h.mkey === 'flamer' && h.mt > 0.6`, '205_l_flame'); await expect.poll(() => dmg(page, 'turret')).toBeGreaterThan(0); expect(await dmg(page, 'flamer')).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});

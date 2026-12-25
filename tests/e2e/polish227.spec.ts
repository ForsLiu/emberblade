import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 227: the result's loot starts with the best grade, whatever order it was picked up in, and its foot fades while there is
// more under it; a 史诗's pillar waits for the white flash of a boss going down; a 重炮手's locked keys are grey, not the red of MP
// short.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const EQ = JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { cls?: string; slot: string; lv: number; tier: number; name: string }[], GUN = EQ.findIndex((q) => q.cls === 'gunner' && q.slot === 'weapon' && q.lv === 40 && q.tier === 1);
const GUNNER = { cls: 'gunner', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)) };
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state());
async function open(browser: Browser, tag: string, over: object = {}, query = ''): Promise<{ page: Page; tap: boolean; errors: string[]; done: () => Promise<void> }> {
  const tap = tag !== 'd', vp = tag === 'd' ? VIEWPORTS.desktop : tag === 'l' ? VIEWPORTS.landscape : VIEWPORTS.portrait;
  const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  const errors = collectErrors(page, `${tag} `); await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, ...over });
  await openGame(page, query); await press(page, '#tCont', tap); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  return { page, tap, errors, done: async () => { expect(errors).toEqual([]); await ctx.close(); } };
}

for (const tag of ['d', 'l', 'p']) test(`${tag}: a 史诗 picked up last stands first in the result; more under the foot shows`, async ({ browser }) => {
  const { page, done } = await open(browser, tag), low = EQ.flatMap((q, i) => (q.tier <= 2 ? [i] : [])).slice(0, 26), epic = EQ.findIndex((q) => q.tier === 4), set = EQ.findIndex((q) => q.tier === 3);
  await page.evaluate(() => { const G = window.__game; G.goto('play', 0); G.room(G.state().rooms - 1); G.game.god = true; }); await page.waitForFunction(() => { const G = window.__game; return G.game.mode === 'play' && G.game.boss && G.game.boss.state !== 'spawn'; }, undefined, { timeout: 15_000 });
  // on the floor of the boss's room, the 史诗 last; the boss down, all of it is picked up on the way out
  await page.evaluate((ids) => { const G = window.__game; ids.forEach((v, i) => G.items.push({ isItem: true, k: 'eq', v, x: 120 + i * 4, y: 215, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6, shown: true })); G.game.boss.hp = 1; G.auto(true); }, [...low, set, epic]);
  await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 60_000 }); const li = page.locator('#rLoot li');
  await expect(li.nth(0)).toContainText(EQ[epic].name); await expect(li.nth(0)).toHaveClass(/epic/); await expect(li.nth(1)).toHaveClass(/set/); // (the boss may leave a 神器 of its own)
  const grades = (await li.allTextContents()).map((t) => ['普通', '高级', '稀有', '神器', '史诗'].findIndex((n) => t.includes(`【${n}】`))); expect(grades).toEqual([...grades].sort((a, b) => b - a)); await expect(page.locator('#rLoot')).toContainText(EQ[set].name); expect(await li.count()).toBeGreaterThanOrEqual(28);
  const seen = await page.evaluate(() => { const l = document.getElementById('rLoot')!, b = l.getBoundingClientRect(), f = l.firstElementChild!.getBoundingClientRect(); return { top: l.scrollTop, in: f.top >= b.top - 1 && f.bottom <= b.bottom - 4 && f.bottom <= innerHeight, more: l.scrollHeight - l.clientHeight }; });
  expect(seen.top).toBe(0); expect(seen.in).toBe(true); expect(seen.more).toBeGreaterThan(20); await expect(page.locator('#rLoot')).toHaveClass(/under/); await page.screenshot({ path: `${SHOTS}/227_${tag}_loot.png` });
  await page.evaluate(() => { const l = document.getElementById('rLoot')!; l.scrollTop = l.scrollHeight; }); await expect(page.locator('#rLoot')).not.toHaveClass(/under/); await done();
});

test('d: the pillar of a 史诗 rises as the white flash dies away', async ({ browser }) => {
  const { page, done } = await open(browser, 'd'), epic = EQ.findIndex((q) => q.tier === 4);
  await page.evaluate(() => { const G = window.__game; G.goto('play', 8); G.game.god = true; }); await expect.poll(async () => (await st(page)).mode).toBe('play'); await page.waitForTimeout(600);
  await page.evaluate((id) => { const G = window.__game; G.items.push({ isItem: true, k: 'eq', v: id, x: G.hero.x + 130, y: 215, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6, shown: true }); }, epic);
  await expect.poll(async () => (await st(page)).pillars.length, { timeout: 8_000 }).toBeGreaterThan(0);
  /** Gold in the pillar's column high over the piece, the flash `left` s from its end. */
  const gold = (left: number): Promise<number> => page.evaluate(async (left) => {
    const G = window.__game; G.game.frozen = true; const cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, S = cv.width / 480, p = G.state().pillars[0], x = Math.round((p.x - G.game.camX - 10) * S);
    const look = async (h: number) => { G.game.flashT = left; G.D.view.pillar.epic.w = h; await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))); return c.getImageData(x, Math.round(70 * S), Math.round(20 * S), Math.round(30 * S)).data; };
    const on = await look(24), off = await look(0.01); let n = 0; for (let i = 0; i < on.length; i += 4) n += Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]); G.D.view.pillar.epic.w = 24; G.game.flashT = 0; return n / (on.length / 4);
  }, left);
  expect(await gold(0.4)).toBeLessThan(1); expect(await gold(0)).toBeGreaterThan(10); await done();
});

for (const tag of ['d', 'l']) test(`${tag}: a 重炮手's locked keys are grey`, async ({ browser }) => {
  const { page, tap, done } = await open(browser, tag, { ...GUNNER, branch: 'cannon' });
  await page.evaluate(() => { const G = window.__game; G.goto('play', 0); G.game.god = true; }); await expect.poll(async () => (await st(page)).mode).toBe('play'); await page.waitForTimeout(700);
  if (tap) { await page.evaluate(() => { const G = window.__game; G.hero.mp = G.hero.maxMp; }); await expect(page.locator('#btns .b.idle')).toHaveCount(0); }
  await page.evaluate(() => { const G = window.__game; G.D.branches.cannon.core.heat.lock = 60; G.heat(99); }); await pressSkill(page, 'bigShot', tap); await expect.poll(async () => (await st(page)).heat.lock).toBeGreaterThan(0); await page.waitForTimeout(1200);
  if (tap) await expect.poll(() => page.locator('#btns .b.idle').count()).toBeGreaterThan(0);
  else { // the frame of its cell, and red once the MP is short too
    const edge = (): Promise<number[]> => page.evaluate(() => { const r = window.__game.keyRects.bigShot, cv = document.getElementById('cv') as HTMLCanvasElement, b = cv.getBoundingClientRect(), k = cv.width / b.width; return [...cv.getContext('2d')!.getImageData(Math.round((r.x + r.w / 2 - b.left) * k), Math.round((r.y - b.top) * k), 1, 1).data].slice(0, 3); });
    const [r, , b] = await edge(); expect(r).toBeLessThan(b + 5); await page.evaluate(() => { const G = window.__game; setInterval(() => { G.hero.mp = 0; }, 10); }); await expect.poll(async () => { const c = await edge(); return c[0] - c[2]; }).toBeGreaterThan(30);
  } await page.screenshot({ path: `${SHOTS}/227_${tag}_locked.png` }); await done();
});

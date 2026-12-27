import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 260: the 召唤师's three of chapter two in the 修炼场, by real keys: a 石魔像 put down as a post and half a turn round it with the line over them all; a 替身 with it, it
// drops where he stood; a 雷鸟 that dives; 共鸣爆发 over four lines, gone, and whole again. Pictures of each, of the HUD, and the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', 'b', 'q', `return ${src}`) as (g: E, h: E, s: E, b: E, q: (k: string) => E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game, s = G.state(); if (ok(G, G.hero, s, G.stats().branch, (k: string) => s.spirits.find((o: E) => o.kind === k))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/260_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 石魔像 as a post, 替身 with it; 雷鸟 dives; 共鸣爆发, gone and back', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '召唤师' });
  const mid = await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 20, y: p.y }; for (let i = 0; i < 3; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + [-34, 34, -8, 60][i]; e.post.hy = e.y = at.y + [4, -4, -14, 9][i]; }); return at; });
  const key = async (k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await idle(page); await page.keyboard.press(code); };
  const stand = (x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
  const dmg = (k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k), out = (n: number): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(n);
  await page.click('#dkToggle'); await idle(page); await stand(mid.x - 34, mid.y);
  // 石魔像: the staff thumped, up out of the floor, among them
  await key('stoneGolem'); await shot(page, `h.mkey === 'stoneGolem' && h.mt > 0.26`, 'golem_thump'); await shot(page, `h.mkey === 'stoneGolem' && h.mt > 0.42`, 'golem_rise'); await out(1); await idle(page); const at = await page.evaluate(() => window.__game.state().spirits[0]);
  // half a turn round it: the line sweeps, it strikes who is near, it never moves
  await stand(mid.x - 90, mid.y - 20); await page.keyboard.press('KeyX'); await shot(page, `q('golem').act > 0.2 && q('golem').act < 0.3`, 'golem_lift'); await shot(page, `q('golem').act > 0.3`, 'golem_slam'); await expect.poll(() => dmg('stoneGolem')).toBeGreaterThan(0); await idle(page); await stand(mid.x - 70, mid.y - 30); await page.keyboard.press('KeyX'); await page.waitForTimeout(200);
  const n = await page.evaluate(() => window.__game.stats().branch.sweepHits); await page.keyboard.down('ArrowDown'); await shot(page, `b.sweepHits > ${n}`, 'round'); await page.waitForTimeout(300); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowDown'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => { const q = window.__game.state().spirits[0]; return { x: q.x, y: q.y }; })).toEqual({ x: at.x, y: at.y });
  // 替身 with it: he is there, it drops where he stood
  await idle(page); await stand(mid.x - 95, mid.y); const d0 = await dmg('stoneGolem'); await key('trade'); await shot(page, `b.trades === 1 && q('golem').fall > 0.03`, 'golem_fall'); await shot(page, `b.trades === 1 && q('golem').fall === null`, 'golem_land'); expect(await page.evaluate(() => window.__game.state().spirits[0].x)).toBe(mid.x - 95); await expect.poll(() => dmg('stoneGolem')).toBeGreaterThan(d0);
  // 雷鸟: the hand to the sky, over their heads, a dive for the third blow
  await stand(mid.x - 95, mid.y); await key('thunderbird'); await shot(page, `h.mkey === 'thunderbird' && h.mt > 0.18`, 'bird_call'); await out(2); await idle(page); await page.keyboard.down('KeyX'); await shot(page, `q('bird').act > 0.13`, 'bird_dive'); await expect.poll(() => dmg('thunderbird')).toBeGreaterThan(0); await shot(page, `q('bird').act === null && s.lines.length === 2 && s.lines[0].lit`, 'bird'); await page.keyboard.up('KeyX');
  // and the other two; four lines go off at once
  for (const [i, k] of ['salamander', 'iceWolf'].entries()) { await stand(mid.x - 95, mid.y); await key(k); await out(3 + i); } await idle(page); await stand(mid.x - 95, mid.y); await page.keyboard.press('KeyX'); await shot(page, `s.lines.length === 4 && s.lines.every((l) => l.lit) && h.state === 'idle'`, 'four'); await stand(mid.x - 95, mid.y);
  await key('chord'); await shot(page, `h.mkey === 'chord' && h.mt > 0.14 && h.mt < 0.2`, 'chord_pull'); await shot(page, `s.lines[0].cut`, 'chord'); await shot(page, `h.mkey === 'chord' && h.mt > 0.32`, 'chord_pieces'); await expect.poll(() => dmg('chord')).toBeGreaterThan(0); await shot(page, `s.lines[0].cut && h.cds.chord < 12.75`, 'chord_mend'); await expect.poll(() => page.evaluate(() => window.__game.state().lines.some((l: E) => l.cut))).toBe(false);
  await page.keyboard.press('KeyK'); for (const [k, line] of [['thunderbird', '你每打中 3 下，它俯冲一次。'], ['stoneGolem', '和它换位，落地大砸，算重击，能打断首领。'], ['chord', '一个敌人只挨一下，每多搭一条线，再加 40%。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(line); await page.screenshot({ path: `${SHOTS}/260_d_tip_${k}.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 269: the 魔法师's six 残光 ticked in the 修炼场 by the panel's own boxes and set off by real keys, pictures to look at (docs/ART.md 残光的特效); then each branch in 巡井: a shard of
// its own taken in with a real blow, on the HUD and in the pause menu.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().boonMage)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/269_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Branch `b` at 300, the panel's boxes of `on` ticked (and no others), skeletons of `hp` HP at [dx, dy] from him. */
async function setUp(page: Page, b: string, on: string[], at: [number, number][], hp = 1e6): Promise<void> {
  await idle(page); await page.evaluate(([k, c]) => { const G = window.__game; if (G.save.branch !== k) G.branch(k); G.dojo.set({ lv: 40 }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [b, at.length] as const);
  if (!(await page.locator('#dkBoon_starfire').isVisible())) await page.click('#dkToggle');
  for (const id of ['starfire', 'applause', 'tremor', 'homing', 'early', 'oldDebt']) await page.locator(`#dkBoon_${id}`).setChecked(on.includes(id)); await page.click('#dkToggle');
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate(([xs, v]) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 300, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.post.hx = m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + (xs as number[][])[i][0], y: h.y + (xs as number[][])[i][1], hp: v, maxHp: v })); }, [at, hp] as const);
}
const skill = async (page: Page, k: string): Promise<void> => { await idle(page); await page.evaluate((id) => { const G = window.__game; if (!(G.bar() as (string | null)[]).includes(id)) G.save.bar[13] = id; }, k); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); };
const tally = (page: Page, id: string): Promise<{ n: number; dmg: number }> => page.evaluate((k) => window.__game.stats().boons[k], id);

test('d: the six in the 修炼场', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo); await page.evaluate(() => { const G = window.__game; G.cls('mage'); G.branch('element'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); });
  await expect(page.locator('#dkBoon_starfire')).toBeAttached();
  // 星火: fire on the one in front, then a blow that fells it
  await setUp(page, 'element', ['starfire'], [[50, 0], [95, -12], [115, 12]]); await skill(page, 'icicle'); await page.waitForTimeout(500); await page.evaluate(() => { const l = window.__game.ents.filter((m: E) => m.foe && !m.remove); l[0].hp = 1; for (const m of l.slice(1)) m.fx = {}; Object.assign(l[0], { x: window.__game.hero.x + 40 }); });
  await skill(page, 'gust'); await shot(page, `s.hops.length > 0 && s.hops[0] > 0.45`, 'starfire'); await expect.poll(async () => (await tally(page, 'starfire')).n).toBe(1); await shot(page, `!s.hops.length && G.ents.filter((m) => m.foe && !m.dead && m.fx.slow).length === 2`, 'starfire_on');
  // 满堂彩: ice, fire, thunder, fire …
  await setUp(page, 'element', ['applause'], [[70, -8], [85, 10]]); for (const k of ['icicle', 'fireball', 'strike', 'icicle', 'strike', 'fireball', 'icicle', 'fireball']) { await skill(page, k); if ((await tally(page, 'applause')).n) break; if (k === 'fireball') await page.waitForTimeout(400); }
  await expect.poll(async () => (await tally(page, 'applause')).n).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).__n = window.__game.stats().boons.applause.n; }); for (const k of ['strike', 'fireball', 'icicle', 'strike', 'fireball', 'icicle']) { const p = shot(page, `G.stats().boons.applause.n > window.__n`, 'applause').then(() => true, () => false); await skill(page, k); if (await Promise.race([p, page.waitForTimeout(700).then(() => null)])) break; }
  expect((await tally(page, 'applause')).dmg).toBeGreaterThan(0);
  // 余颤
  await setUp(page, 'summon', ['tremor'], [[80, 0]]); await skill(page, 'salamander'); await skill(page, 'iceWolf'); await idle(page); await page.keyboard.down('KeyX'); await page.waitForTimeout(500); await page.keyboard.up('KeyX'); await skill(page, 'trade'); await shot(page, `s.tremor > 0.01 && s.tremor < 0.9`, 'tremor'); await shot(page, `s.tremor > 0.01 && s.tremor < 0.35`, 'tremor_late'); expect((await tally(page, 'tremor')).n).toBe(1);
  // 归巢: called until there is no room
  await setUp(page, 'summon', ['homing'], [[120, -6], [140, 8]]); for (let i = 0; i < 12 && !(await tally(page, 'homing')).n; i++) await skill(page, i % 2 ? 'iceWolf' : 'salamander'); await idle(page); await skill(page, 'salamander'); await shot(page, `s.homes.length > 0 && s.homes[0] > 0.24`, 'homing'); await shot(page, `!s.homes.length`, 'homing_boom'); expect((await tally(page, 'homing')).dmg).toBeGreaterThan(0);
  // 早到
  await setUp(page, 'chrono', ['early'], [[35, 0]]); await page.evaluate(() => { window.__game.lights(99); }); await skill(page, 'gust'); await shot(page, `s.soon > 0 && G.state().pasts[0].left < 0.15 && G.state().pasts[0].left > 0`, 'early'); await shot(page, `s.soon > 0 && G.state().pasts[0].left < -0.05`, 'early_strikes'); expect((await tally(page, 'early')).n).toBe(1);
  // 旧账
  await setUp(page, 'chrono', ['oldDebt'], [[45, 0], [150, 6]]); await page.evaluate(() => { const l = window.__game.ents.filter((m: E) => m.foe && !m.remove); l[0].hp = 60; }); await skill(page, 'halt'); await page.evaluate(() => { const l = window.__game.ents.filter((m: E) => m.foe && !m.remove); l[1].x = window.__game.hero.x + 150; }); await page.keyboard.down('KeyX');
  await shot(page, `s.slips.length > 0 && s.slips[0] > 0.17`, 'oldDebt'); await page.keyboard.up('KeyX'); await shot(page, `!s.slips.length`, 'oldDebt_paid'); expect((await tally(page, 'oldDebt')).dmg).toBeGreaterThan(0);
  // a line of its own in the panel's table
  await page.click('#dkToggle'); const line = page.locator('#dkMoves tr[data-move="旧账"]'); await expect(line).toBeVisible(); await page.evaluate(() => { document.querySelector('#dkMoves tr[data-move="旧账"]')!.scrollIntoView({ block: 'center' }); }); /* (the table is made anew all the time) */ await page.screenshot({ path: `${SHOTS}/269_d_panel.png` });
  expect(errors).toEqual([]); await ctx.close();
});

for (const [branch, id] of [['element', 'applause'], ['summon', 'homing'], ['chrono', 'early']] as const) test(`d: 巡井, ${branch}: a shard of its own taken in`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await page.goto('./?dev'); await page.waitForFunction(() => !!window.__game); await page.evaluate((b) => { const G = window.__game; Object.assign(G.save, { cls: 'mage', branch: b, cleared: 5, finished: true, started: true, lv: 25 }); G.fixSave?.(); G.bar('tidy'); G.wellShort(true); G.goto('town'); }, branch);
  await go('#ovTown button[data-act="well"]'); await go('.wlRow[data-mode="rogue"] button'); await expect.poll(() => page.evaluate(() => window.__game.state().well?.d ?? null)).toBe(1);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.wave(99); }); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length)).toBe(3);
  // whichever three the seed drew: the first is made the one to look at
  const s = await page.evaluate((k) => { const l = window.__game.ents.filter((e: E) => e.prop?.kind === 'boon'); if (!l.some((e: E) => e.prop.who === k)) l[0].prop.who = k; const e = l.find((q: E) => q.prop.who === k); return { x: e.x, y: e.y }; }, id);
  await walkTo(page, s.x - 34, s.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/269_d_well_${branch}.png` });
  await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.state().well.boons)).toEqual([id]); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/269_d_taken_${branch}.png` });
  await page.keyboard.press('Escape'); await expect(page.locator(`#pBoons [data-boon="${id}"]`)).toBeVisible(); await page.screenshot({ path: `${SHOTS}/269_d_pause_${branch}.png` });
  expect(errors).toEqual([]); await ctx.close();
});

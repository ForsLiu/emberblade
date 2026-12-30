import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 303: the 刺客's six 残光 ticked in the 修炼场 by the panel's own boxes and set off by real keys, pictures to look at (docs/ART.md 残光的特效); then each branch in 巡井: a shard of its own taken in with a
// real blow, on the HUD and in the pause menu.
type E = any;
const SIX = ['slipPast', 'leftShade', 'aftertaste', 'dirtyTrick', 'linkedTraps', 'looseArrows'];
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().boonKnife)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/303_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Branch `b` at 300, the panel's boxes of `on` ticked (and no others), skeletons of `hp` HP at [dx, dy] from him. */
async function setUp(page: Page, b: string, on: string[], at: [number, number][], hp = 1e6): Promise<void> {
  await idle(page); await page.evaluate(([k, c]) => { const G = window.__game; if (G.save.branch !== k) G.branch(k); G.dojo.set({ lv: 40 }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [b, at.length] as const);
  if (!(await page.locator('#dkBoon_slipPast').isVisible())) await page.click('#dkToggle'); for (const id of SIX) await page.locator(`#dkBoon_${id}`).setChecked(on.includes(id)); await page.click('#dkToggle');
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate(([xs, v]) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 300, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.post.hx = m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + (xs as number[][])[i][0], y: h.y + (xs as number[][])[i][1], hp: v, maxHp: v, km: 0, lm: 0, face: -1 })); }, [at, hp] as const);
}
const skill = async (page: Page, k: string): Promise<void> => { await idle(page); await page.evaluate((id) => { const G = window.__game; if (!(G.bar() as (string | null)[]).includes(id)) G.save.bar[13] = id; }, k); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); };
const tally = (page: Page, id: string): Promise<{ n: number; dmg: number }> => page.evaluate((k) => window.__game.stats().boons[k], id);

test('d: the six in the 修炼场', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo); await page.evaluate(() => { const G = window.__game; G.cls('assassin'); G.branch('raven'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await expect(page.locator('#dkBoon_slipPast')).toBeAttached();
  // 错身: a 前滚翻 through two of them
  await setUp(page, 'raven', ['slipPast'], [[40, -4], [66, 8]]); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(40); await page.keyboard.press('KeyC'); await shot(page, 's.passes > 0', 'slipPast0'); await page.waitForTimeout(40); await shot(page, 's.passes > 0', 'slipPast1'); await page.keyboard.up('ArrowRight'); await expect.poll(async () => (await tally(page, 'slipPast')).n).toBe(2); expect((await tally(page, 'slipPast')).dmg).toBeGreaterThan(0);
  // 借影: one laid; off to somebody; back
  await setUp(page, 'raven', ['leftShade'], [[190, -8], [225, 8], [260, 0]]); await skill(page, 'imprint'); await idle(page); await page.evaluate(() => { window.__game.hero.x = 512; }); await skill(page, 'imprint'); await shot(page, 's.blooms.length > 0 && s.blooms[0] > 0.03', 'leftShade0'); await shot(page, 's.blooms.length > 0 && s.blooms[0] > 0.15', 'leftShade1'); expect((await tally(page, 'leftShade')).dmg).toBeGreaterThan(0);
  // 回味: poison on, the fingers
  await setUp(page, 'venom', ['aftertaste'], [[34, 0], [58, 10]]); await skill(page, 'fang'); await skill(page, 'sand'); await skill(page, 'detonate'); await shot(page, 's.sips.length > 0 && s.sips[0] > 0.3', 'aftertaste'); expect((await tally(page, 'aftertaste')).n).toBeGreaterThan(0);
  // 脏招: one sort after another
  await setUp(page, 'venom', ['dirtyTrick'], [[40, 0], [66, 6]]); await skill(page, 'fang'); await skill(page, 'sand'); await skill(page, 'acid'); await shot(page, 's.tricks.includes(3)', 'dirtyTrick3'); await skill(page, 'numbDart'); await shot(page, 's.tricks.includes(4)', 'dirtyTrick4'); await skill(page, 'rend'); await shot(page, 's.tricks.includes(5)', 'dirtyTrick5'); await page.waitForTimeout(70); await shot(page, 's.tricks.includes(5)', 'dirtyTrick5b'); expect((await tally(page, 'dirtyTrick')).dmg).toBeGreaterThan(0);
  // 连环: two laid, the 猎物 put on the near one
  await setUp(page, 'hunter', ['linkedTraps'], [[260, 0], [300, 8]]); await skill(page, 'brand'); await idle(page); await page.evaluate(() => { const G = window.__game; for (const m of G.ents.filter((q: E) => q.foe)) m.x += 200; G.hero.x = 400; }); await skill(page, 'beartrap'); await idle(page); await page.evaluate(() => { window.__game.hero.x = 300; }); await skill(page, 'beartrap'); await idle(page); await page.waitForTimeout(400);
  await page.evaluate(() => { const G = window.__game; const m = G.ents.filter((q: E) => q.foe)[0]; Object.assign(m, { x: G.hero.x + 32, y: G.hero.y }); }); await shot(page, 'G.stats().boons.linkedTraps.n > 0', 'linkedTraps0'); await page.waitForTimeout(70); await shot(page, 'true', 'linkedTraps1'); await page.waitForTimeout(150); await shot(page, 'true', 'linkedTraps2'); expect((await tally(page, 'linkedTraps')).n).toBe(1);
  // 散箭: marked, arrows into it, felled
  await setUp(page, 'hunter', ['looseArrows'], [[120, 0], [180, -14], [230, 12], [60, 26]]); await skill(page, 'brand'); await idle(page); for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(350); } await idle(page); await page.evaluate(() => { window.__game.ents.filter((q: E) => q.foe)[0].hp = 1; }); await page.keyboard.press('KeyX');
  await shot(page, 's.loose.some((u) => u > 0.45)', 'looseArrows'); await expect.poll(async () => (await tally(page, 'looseArrows')).dmg).toBeGreaterThan(0);
  // a line of its own in the panel's table
  await page.click('#dkToggle'); const line = page.locator('#dkMoves tr[data-move="散箭"]'); await expect(line).toBeVisible(); await page.evaluate(() => { document.querySelector('#dkMoves tr[data-move="散箭"]')!.scrollIntoView({ block: 'center' }); }); await page.screenshot({ path: `${SHOTS}/303_d_panel.png` });
  expect(errors).toEqual([]); await ctx.close();
});

for (const [branch, id] of [['raven', 'slipPast'], ['raven', 'leftShade'], ['venom', 'dirtyTrick'], ['venom', 'aftertaste'], ['hunter', 'linkedTraps'], ['hunter', 'looseArrows']] as const) test(`d: 巡井, ${branch}: ${id} taken in`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await page.goto('./?dev'); await page.waitForFunction(() => !!window.__game); await page.evaluate((b) => { const G = window.__game; Object.assign(G.save, { cls: 'assassin', branch: b, cleared: 5, finished: true, started: true, lv: 25 }); G.fixSave?.(); G.bar('tidy'); G.wellShort(true); G.goto('town'); }, branch);
  await go('#ovTown button[data-act="well"]'); await go('.wlRow[data-mode="rogue"] button'); await expect.poll(() => page.evaluate(() => window.__game.state().well?.d ?? null)).toBe(1);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.wave(99); }); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length)).toBe(3);
  // whichever three the seed drew: the first is made the one to look at
  const s = await page.evaluate((k) => { const l = window.__game.ents.filter((e: E) => e.prop?.kind === 'boon'); if (!l.some((e: E) => e.prop.who === k)) l[0].prop.who = k; const e = l.find((q: E) => q.prop.who === k); return { x: e.x, y: e.y }; }, id);
  await walkTo(page, s.x - 34, s.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/303_d_well_${id}.png` });
  await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.state().well.boons)).toEqual([id]); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/303_d_taken_${id}.png` });
  await page.keyboard.press('Escape'); await expect(page.locator(`#pBoons [data-boon="${id}"]`)).toBeVisible(); await page.screenshot({ path: `${SHOTS}/303_d_pause_${id}.png` });
  expect(errors).toEqual([]); await ctx.close();
});

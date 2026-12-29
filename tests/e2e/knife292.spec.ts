import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 292: the four 通用 史诗 匕首 in the 修炼场, their action by real keys, pictures to look at (docs/ART.md 刺客的史诗武器 and what each draws), on the ends of a 猎人's bow
// and with a 毒牙's drop; then 百星井 by its real buttons: a 刺客 with a master goes down 巡井, clears the first floor and takes a 残光 in with a real blow.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** 匕首 `name` in hand, foes of `kind` standing at [dx, dy] from the hero. */
async function setUp(page: Page, name: string, at: [number, number][], kind = 'skeleton'): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([n, k, c]) => { const G = window.__game; G.dojo.set({ lv: 40, gear: { weapon: G.D.equipment.findIndex((q: E) => q.name === n) } }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn(k, { act: false }); }, [name, kind, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 380, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], vx: 0 })); }, at);
}
test('d: 星钉, 旱雷, 燕子, 袖里刀; a 残光 in 巡井', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('assassin'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  await setUp(page, '星钉', [[110, 0], [170, 8]]); await shot(page, `h.state === 'idle'`, '292_d_hand1');
  await pressSkill(page, 'sweep', false); await shot(page, `G.state().epics.rain.filter((s) => s.age > s.at).length === 3`, '292_d_nails'); await shot(page, `G.state().epics.rain[4]?.age > G.state().epics.rain[4]?.at + 0.05`, '292_d_nails2');
  await setUp(page, '旱雷', [[110, 0], [175, 6]]); await shot(page, `h.state === 'idle'`, '292_d_hand2');
  await pressSkill(page, 'knifeFan', false); await shot(page, `G.state().epics.bolts.length > 0`, '292_d_thunder'); await shot(page, `G.state().epics.bolts[0] > 0.12`, '292_d_thunder2'); expect(await page.evaluate(() => window.__game.state().epics.bolts.length)).toBe(1);
  await setUp(page, '燕子', [[34, 0]]); await shot(page, `h.state === 'idle'`, '292_d_hand3');
  await pressSkill(page, 'sweep', false); await shot(page, `G.state().epics.orbit[0]?.age > 0.3`, '292_d_swallow'); await shot(page, `G.state().epics.orbit[0]?.age > 0.52`, '292_d_swallow2'); await shot(page, `G.state().epics.orbit[0]?.age > 1.15`, '292_d_swallow3');
  await setUp(page, '袖里刀', [[40, 0]], 'hawk'); await shot(page, `h.state === 'idle'`, '292_d_hand4');
  // 拧刀 is the 重击 everybody has
  await page.evaluate(() => { const b = window.__game.ents.find((m: E) => m.kind === 'boss'); Object.assign(b, { hp: 1e6, maxHp: 1e6 }); }); await page.keyboard.down('KeyX'); await page.waitForFunction(() => { const G = window.__game, b = G.ents.find((m: E) => m.kind === 'boss'), h = G.hero; Object.assign(b, { x: h.x + 40, kb: 0 }); return h.mkey === 'atk3'; });
  await page.evaluate(() => { const b = window.__game.ents.find((m: E) => m.kind === 'boss'); Object.assign(b, { state: 'wind', st: 0, mv: 'thrust', brkCd: 0 }); }); await page.keyboard.up('KeyX'); await shot(page, `G.state().epics.flaws > 0 && G.state().epics.flare > 0.04`, '292_d_cross'); await shot(page, `G.state().epics.flare > 0.16 || G.state().epics.flare < 0`, '292_d_cross2');
  // the same four as a 猎人 and a 毒牙 have them
  for (const [b, n] of [['hunter', '星钉'], ['hunter', '旱雷'], ['hunter', '燕子'], ['hunter', '袖里刀'], ['venom', '燕子'], ['raven', '旱雷'], ['raven', '袖里刀'], ['raven', '星钉'], ['venom', '袖里刀']] as const) {
    await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate((x) => window.__game.branch(x), b);
    await setUp(page, n, [[90, 0]]); await shot(page, `h.state === 'idle'`, `292_d_${b}_${['星钉', '旱雷', '燕子', '袖里刀'].indexOf(n) + 1}`);
  }
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  // 巡井
  await page.evaluate(() => { const G = window.__game; G.goto('title'); G.save.cls = 'assassin'; const at = (n: string): number => G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag = ['独眼凯的旧匕首', '星钉', '旱雷', '燕子', '袖里刀'].map((n) => ({ id: at(n), lv: 0, fails: 0, new: false, lock: false })); for (const s in G.save.worn) G.save.worn[s] = -1; G.save.worn.weapon = 0; Object.assign(G.save, { branch: 'raven', cleared: 5, finished: true, started: true, lv: 20 }); G.fixSave?.(); G.bar('tidy'); G.wellShort(true); G.goto('town'); });
  expect(await page.evaluate(() => window.__game.save.cls)).toBe('assassin');
  await go('#ovTown button[data-act="equip"]'); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/292_d_bag.png` }); await page.keyboard.press('Escape');
  await go('#ovTown button[data-act="well"]'); await page.screenshot({ path: `${SHOTS}/292_d_well.png` }); await go('.wlRow[data-mode="rogue"] button');
  await expect.poll(() => page.evaluate(() => window.__game.state().well?.d ?? null)).toBe(1);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.wave(99); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length)).toBe(3);
  const s = await page.evaluate(() => { const l = window.__game.ents.filter((e: E) => e.prop?.kind === 'boon'); return { x: l[0].x, y: l[0].y, id: l[0].prop.who }; });
  await walkTo(page, s.x - 34, s.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/292_d_shard.png` });
  await page.keyboard.press('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.state().well.boons)).toEqual([s.id]); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/292_d_taken.png` });
  expect(errors).toEqual([]); await ctx.close();
});

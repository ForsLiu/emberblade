import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 212: the four 通用 史诗 guns in the 修炼场, their action by a real key or finger, pictures to look at (docs/ART.md 枪手的
// 史诗武器 and what each draws); then 百星井 by its real buttons: a 枪手 with a master goes down 巡井, clears the first floor and
// takes a 残光 in with a real shot.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** Gun `name` in hand, foes of `kind` standing at [dx, dy] from the hero. */
async function setUp(page: Page, name: string, at: [number, number][], kind = 'skeleton'): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([n, k, c]) => { const G = window.__game; G.dojo.set({ lv: 40, gear: { weapon: G.D.equipment.findIndex((q: E) => q.name === n) } }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn(k, { act: false }); }, [name, kind, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 380, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], vx: 0 })); }, at);
}
for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 礼花, 惊雷, 流萤, 冷枪; a 残光 in 巡井`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); if (!tap) await page.click('#dkToggle');
    await setUp(page, '礼花', [[110, 0], [170, 8]]); await shot(page, `h.state === 'idle'`, `212_${tag}_hand1`);
    await pressSkill(page, 'kick', tap); await shot(page, `G.state().epics.rain.some((s) => s.age - s.at > 0.1 && s.age - s.at < 0.2) && G.state().epics.rain[0]?.age > 0.28`, `212_${tag}_fireworks`);
    await setUp(page, '惊雷', [[155, 0], [190, 6]]); await shot(page, `h.state === 'idle'`, `212_${tag}_hand2`);
    await pressSkill(page, 'grenade', tap); await shot(page, `G.state().epics.bolts.length > 0`, `212_${tag}_thunder`);
    await setUp(page, '流萤', [[34, 0]]); await shot(page, `h.state === 'idle'`, `212_${tag}_hand3`);
    await pressSkill(page, 'grenade', tap); await shot(page, `G.state().epics.orbit[0]?.age > 0.3`, `212_${tag}_firefly`);
    await setUp(page, '冷枪', [[60, 0]], 'hawk'); await shot(page, `h.state === 'idle'`, `212_${tag}_hand4`);
    await page.evaluate(() => { const b = window.__game.ents.find((m: E) => m.kind === 'boss'); Object.assign(b, { state: 'wind', st: 0, mv: 'thrust', brkCd: 0, hp: 1e6, maxHp: 1e6 }); });
    await pressSkill(page, 'kick', tap); await shot(page, `G.state().epics.flaws > 0 && G.state().epics.flare > 0.04`, `212_${tag}_flaw`);
    // the 枪托, the same gun turned round
    await setUp(page, '冷枪', [[30, 0]]); await (tap ? page.locator('.b[data-a="atk"]').dispatchEvent('pointerdown', { pointerId: 9, isPrimary: true }) : page.keyboard.down('KeyX')); await shot(page, `h.mkey === 'atk3' && !!h.move?.hits && h.mt > 0.12`, `212_${tag}_butt`); await (tap ? page.locator('.b[data-a="atk"]').dispatchEvent('pointerup', { pointerId: 9, isPrimary: true }) : page.keyboard.up('KeyX'));
    // 巡井
    await page.evaluate(() => { const G = window.__game; G.goto('title'); G.save.cls = 'gunner'; Object.assign(G.save.bag[G.save.worn.weapon], { id: G.D.equipment.findIndex((q: E) => q.name === '玛格的旧枪') }); Object.assign(G.save, { branch: 'pistol', cleared: 5, finished: true, started: true, lv: 20 }); G.fixSave?.(); G.bar('tidy'); G.wellShort(true); G.goto('town'); });
    expect(await page.evaluate(() => window.__game.save.cls)).toBe('gunner');
    await go('#ovTown button[data-act="well"]'); await page.screenshot({ path: `${SHOTS}/212_${tag}_well.png` }); await go('.wlRow[data-mode="rogue"] button');
    await expect.poll(() => page.evaluate(() => window.__game.state().well?.d ?? null)).toBe(1);
    await page.evaluate(() => { const G = window.__game; G.game.god = true; G.wave(99); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length)).toBe(3);
    const s = await page.evaluate(() => { const l = window.__game.ents.filter((e: E) => e.prop?.kind === 'boon'); return { x: l[0].x, y: l[0].y, id: l[0].prop.who }; });
    await walkTo(page, s.x - 34, s.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/212_${tag}_shard.png` });
    if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    await expect.poll(() => page.evaluate(() => window.__game.state().well.boons)).toEqual([s.id]); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/212_${tag}_taken.png` });
    expect(errors).toEqual([]); await ctx.close();
  });
}

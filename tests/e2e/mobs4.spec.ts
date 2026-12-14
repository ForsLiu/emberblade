import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 106: 夜蝠, 石像鬼 and 晨曦卫兵 put down in the 修炼场 (放怪) and drawn from docs/ART.md — a group of bats at
// chest height, the gargoyle's claw and horn wind-ups (the aim band on the floor), the guard's spear and shield wind-ups,
// and the guard kneeling after a real attack takes it down. Desktop, landscape and portrait.

const dojo = (page: Page) => page.evaluate(() => window.__game.state().dojo);

/** Warning-red-ish pixels in the floor band (the gargoyle's aim band); a portrait phone has a 50 px HUD strip above the world. */
function redOnFloor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, top = document.body.classList.contains('portrait') ? 50 : 0, S = cv.height / (270 + top), c = cv.getContext('2d')!;
    const d = c.getImageData(0, Math.round((186 + top) * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}

/** Freezes the game on the first frame where the spawned foe of `kind` satisfies `cond` (a JS expression on `e`). */
function freezeWhen(page: Page, kind: string, cond: string): Promise<void> {
  return page.evaluate(([k, c]) => new Promise<void>((done, fail) => {
    const G = window.__game, f = new Function('e', `return ${c}`) as (e: unknown) => boolean, t0 = performance.now();
    const check = () => {
      const e = G.ents.find((m: { kind: string; foe?: object; remove?: boolean }) => m.kind === k && m.foe && !m.remove);
      if (e && f(e)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12000) fail(new Error(`${k}: ${c} never happened`)); else requestAnimationFrame(check);
    };
    check();
  }), [kind, cond]);
}

/** Takes every foe away and puts down one `kind` (acting; ready to attack unless `cd`) `dx` px in front of the hero, lined up. */
async function only(page: Page, kind: string, dx: number, cd = 0): Promise<void> {
  await page.evaluate(([k, d, c]) => {
    const G = window.__game; G.game.frozen = false; G.dojo.clearFoes(); G.projs.length = 0;
    G.hero.x = 300; G.hero.y = 222; G.hero.face = 1; G.hero.vx = 0; G.hero.vy = 0;
    G.dojo.spawn(k as string, { act: true });
    const e = G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!;
    Object.assign(e, { x: 300 + (d as number), y: 222, state: 'idle', st: 0, inv: 0, cd: c, face: -1 });
  }, [kind, dx, cd] as const);
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 放怪: 夜蝠, 石像鬼 and 晨曦卫兵 and their wind-ups`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await press(page, '#ovTitle button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('title');
    await page.evaluate(() => { const G = window.__game; G.seed(106); G.game.god = true; });

    // the three new kinds are in the 放怪 list by their names (a real panel control picks one)
    if (mobile) await press(page, '#dkToggle', true);
    for (const [k, name] of [['bat', '夜蝠'], ['gargoyle', '石像鬼'], ['guard', '晨曦卫兵']]) await expect(page.locator(`#dkFoeKind option[value="${k}"]`)).toHaveText(name);
    await press(page, '#dkClear', mobile); // the posts out of the way
    await page.selectOption('#dkFoeKind', 'gargoyle');
    await press(page, '#dkFoeAdd', mobile);
    expect((await dojo(page)).foes).toMatchObject([{ kind: 'gargoyle', act: true }]);
    if (mobile) await press(page, '#dkToggle', true); // fold it to watch

    // all of them standing: a group of four bats at chest height, the gargoyle, the guard
    await page.evaluate(() => {
      const G = window.__game; G.dojo.clearFoes();
      G.hero.x = 200; G.hero.y = 222; G.hero.face = 1;
      for (const k of ['bat', 'bat', 'bat', 'bat', 'gargoyle', 'guard']) G.dojo.spawn(k, { act: false });
      const fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
      const spots: [number, number][] = [[262, 212], [276, 226], [290, 216], [304, 230], [350, 222], [400, 222]];
      fs.forEach((e: { x: number; y: number; face: number; state: string; st: number; inv: number }, i: number) => Object.assign(e, { x: spots[i][0], y: spots[i][1], face: -1, state: 'idle', st: 0, inv: 0 }));
      G.game.camX = 120;
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__game.game.frozen = true; window.__game.game.camX = 120; });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_mobs.png` });
    const lifts = await page.evaluate(() => window.__game.ents.filter((m: { kind: string; foe?: object }) => m.foe && m.kind === 'bat').map((m: { z: number }) => m.z));
    expect(lifts).toEqual([0, 0, 0, 0]); // flying is drawing only: the bats stand on their ground spots for every hit check

    // 夜蝠's bite wind-up and the swoop
    await only(page, 'bat', 24);
    await freezeWhen(page, 'bat', "e.state === 'wind' && e.st > 0.3");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_bat_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'bat', "e.state === 'bite'");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_bat_bite.png` });

    // 石像鬼: claw up close; the horn from afar, its aim band on the floor from the wind-up start, then the charge
    await only(page, 'gargoyle', 32);
    await freezeWhen(page, 'gargoyle', "e.state === 'wind' && e.mv === 'claw' && e.st > 0.3");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_gargoyle_claw.png` });
    await only(page, 'gargoyle', 130, 99); // not yet: a frame without the band to compare with
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(120);
    const base = await redOnFloor(page);
    await page.evaluate(() => { const G = window.__game; G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!.cd = 0; G.game.frozen = false; });
    await freezeWhen(page, 'gargoyle', "e.state === 'wind' && e.mv === 'horn'");
    await page.waitForTimeout(120);
    const early = await redOnFloor(page) - base;
    expect(early, 'aim band from the first frame of the wind-up').toBeGreaterThan(200);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'gargoyle', "e.state === 'wind' && e.mv === 'horn' && e.st > 0.6");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_gargoyle_horn.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'gargoyle', "e.state === 'lunge' && e.st > 0.15");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_gargoyle_lunge.png` });

    // 晨曦卫兵: the shield shove right up close, the spear thrust farther out
    await only(page, 'guard', 22);
    await freezeWhen(page, 'guard', "e.state === 'wind' && e.mv === 'shove' && e.st > 0.25");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_guard_shove_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'guard', "e.state === 'shove'");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_guard_shove.png` });
    await only(page, 'guard', 46);
    await freezeWhen(page, 'guard', "e.state === 'wind' && e.mv === 'spear' && e.st > 0.3");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_guard_spear_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'guard', "e.state === 'spear'");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_guard_spear.png` });

    // a real attack takes the guard down: it kneels (a living person), then is gone
    await page.evaluate(() => {
      const G = window.__game, e = G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!;
      Object.assign(e, { hp: 1, state: 'idle', st: 0, cd: 99, x: G.hero.x + 30, y: G.hero.y, face: -1 }); G.hero.face = 1; G.game.frozen = false;
    });
    await page.keyboard.press('x');
    await freezeWhen(page, 'guard', "e.end === 'yield' && e.st > 0.3");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_106_guard_yield.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'guard')), { timeout: 4000 }).toBe(false);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

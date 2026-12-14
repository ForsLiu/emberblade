import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 108: 星塔傀儡 and 时之残影 put down in the 修炼场 (放怪) and drawn from docs/ART.md — the construct's crystal
// gathering light, the slow orb in flight, the brass fist; the echo's staff, its first strike, the warning left on the
// floor while it plays the move back in reverse, and the second strike on the same spot. Desktop, landscape and portrait.

const dojo = (page: Page) => page.evaluate(() => window.__game.state().dojo);

/** Warning-red-ish pixels in the floor band (the echo's 倒放 warning); a portrait phone has a 50 px HUD strip above the world. */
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
  test(`${tag}: 修炼场 放怪: 星塔傀儡 and 时之残影, the orb and 倒放`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await press(page, '#ovTitle button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('title');
    await page.evaluate(() => { const G = window.__game; G.seed(108); G.game.god = true; });

    // the two new kinds are in the 放怪 list by their names (a real panel control picks one)
    if (mobile) await press(page, '#dkToggle', true);
    for (const [k, name] of [['construct', '星塔傀儡'], ['echo', '时之残影']]) await expect(page.locator(`#dkFoeKind option[value="${k}"]`)).toHaveText(name);
    await press(page, '#dkClear', mobile); // the posts out of the way
    await page.selectOption('#dkFoeKind', 'echo');
    await press(page, '#dkFoeAdd', mobile);
    expect((await dojo(page)).foes).toMatchObject([{ kind: 'echo', act: true }]);
    if (mobile) await press(page, '#dkToggle', true); // fold it to watch

    // both standing
    await page.evaluate(() => {
      const G = window.__game; G.dojo.clearFoes();
      G.hero.x = 200; G.hero.y = 222; G.hero.face = 1;
      for (const k of ['construct', 'echo']) G.dojo.spawn(k, { act: false });
      const fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
      const spots: [number, number][] = [[300, 222], [350, 222]];
      fs.forEach((e: { x: number; y: number; face: number; state: string; st: number; inv: number }, i: number) => Object.assign(e, { x: spots[i][0], y: spots[i][1], face: -1, state: 'idle', st: 0, inv: 0 }));
      G.game.camX = 120;
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__game.game.frozen = true; window.__game.game.camX = 120; });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_mobs.png` });

    // 星塔傀儡: the crystal gathers light, the orb flies slowly along its row, the brass fist up close
    await only(page, 'construct', 160);
    await freezeWhen(page, 'construct', "e.state === 'aim' && e.st > 0.45");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_construct_aim.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'construct', "e.state === 'aim' && e.st > 0.9");
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__game.projs.filter((p: { k: string }) => p.k === 'orb').length)).toBe(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_construct_orb.png` });
    await only(page, 'construct', 30);
    await freezeWhen(page, 'construct', "e.state === 'wind' && e.mv === 'punch' && e.st > 0.3");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_construct_punch_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'construct', "e.state === 'punch'");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_construct_punch.png` });

    // 时之残影: the staff raised, the first strike, the warning left while it plays back, the second strike
    await only(page, 'echo', 30, 99); // not yet: a frame without the warning to compare with
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(120);
    const base = await redOnFloor(page);
    await page.evaluate(() => { const G = window.__game; G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!.cd = 0; G.game.frozen = false; });
    await freezeWhen(page, 'echo', "e.state === 'wind' && e.st > 0.35");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_echo_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'echo', "e.state === 'rewind' && e.hitDone");
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_echo_strike.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'echo', "e.state === 'recover' && e.st > 0.3");
    await page.waitForTimeout(120);
    expect(await redOnFloor(page) - base, 'the warning stays on the floor between the strikes').toBeGreaterThan(100);
    await page.screenshot({ path: `${SHOTS}/${tag}_108_echo_reverse.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await freezeWhen(page, 'echo', "e.state === 'recover' && e.st > 0.52");
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__game.projs.some((p: { k: string }) => p.k === 'rewind'))).toBe(false); // struck again: the warning is gone
    await page.screenshot({ path: `${SHOTS}/${tag}_108_echo_again.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

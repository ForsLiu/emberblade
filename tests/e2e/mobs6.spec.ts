import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 110: 审判官 and the elite 夜魇 put down in the 修炼场 (放怪) and drawn from docs/ART.md — the inquisitor's chain
// swung overhead with its aim band on the floor from the first frame, the chain flying out and dragging the hero in, the
// mace; the wraith's armored claw wind-up (red-yellow outline from the shared status check), the sweep, the ink pool's
// marked circle and the ink welling up. Desktop, landscape and portrait.

const dojo = (page: Page) => page.evaluate(() => window.__game.state().dojo);

/** Warning-red-ish pixels in the floor band; a portrait phone has a 50 px HUD strip above the world. */
function redOnFloor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, top = document.body.classList.contains('portrait') ? 50 : 0, S = cv.height / (270 + top), c = cv.getContext('2d')!;
    const d = c.getImageData(0, Math.round((186 + top) * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}

/** With the game frozen: how many pixels (logical) of the status outline are the armor red #ff3b2f or yellow #ffd23f (dbg.noOutline on vs off). */
function armorOutline(page: Page): Promise<number> {
  return page.evaluate(() => new Promise((done) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, S = cv.width / G.view.w;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    (async () => {
      G.dbg.noOutline = true; await frame(); const off = c.getImageData(0, 0, cv.width, cv.height).data;
      G.dbg.noOutline = false; await frame(); const on = c.getImageData(0, 0, cv.width, cv.height).data;
      let armor = 0;
      for (let i = 0; i < on.length; i += 4) {
        if (Math.max(Math.abs(on[i] - off[i]), Math.abs(on[i + 1] - off[i + 1]), Math.abs(on[i + 2] - off[i + 2])) <= 10) continue;
        if (on[i] > 235 && ((Math.abs(on[i + 1] - 59) < 25 && on[i + 2] < 80) || (Math.abs(on[i + 1] - 210) < 25 && on[i + 2] < 100))) armor++;
      }
      done(Math.round(armor / (S * S)));
    })();
  }));
}

/** Freezes the game on the first frame where the spawned foe of `kind` satisfies `cond` (a JS expression on `e`). */
function freezeWhen(page: Page, kind: string, cond: string): Promise<void> {
  return page.evaluate(([k, c]) => new Promise<void>((done, fail) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean, t0 = performance.now();
    const check = () => {
      const e = G.ents.find((m: { kind: string; foe?: object; remove?: boolean }) => m.kind === k && m.foe && !m.remove);
      if (e && f(e, G)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12000) fail(new Error(`${k}: ${c} never happened`)); else requestAnimationFrame(check);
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
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
const shot = async (page: Page, name: string) => { await page.waitForTimeout(120); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 放怪: 审判官 and 夜魇, the chain, the ink pool and the elite's armor`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await press(page, '#ovTitle button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('title');
    await page.evaluate(() => { const G = window.__game; G.seed(110); G.game.god = true; });

    // the two new kinds are in the 放怪 list by their names (a real panel control picks one)
    if (mobile) await press(page, '#dkToggle', true);
    for (const [k, name] of [['inquisitor', '审判官'], ['wraith', '夜魇']]) await expect(page.locator(`#dkFoeKind option[value="${k}"]`)).toHaveText(name);
    await press(page, '#dkClear', mobile); // the posts out of the way
    await page.selectOption('#dkFoeKind', 'wraith');
    await press(page, '#dkFoeAdd', mobile);
    expect((await dojo(page)).foes).toMatchObject([{ kind: 'wraith', act: true }]);
    if (mobile) await press(page, '#dkToggle', true); // fold it to watch

    // both standing
    await page.evaluate(() => {
      const G = window.__game; G.dojo.clearFoes();
      G.hero.x = 200; G.hero.y = 222; G.hero.face = 1;
      for (const k of ['inquisitor', 'wraith']) G.dojo.spawn(k, { act: false });
      const fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
      const spots: [number, number][] = [[290, 222], [350, 222]];
      fs.forEach((e: { x: number; y: number; face: number; state: string; st: number; inv: number }, i: number) => Object.assign(e, { x: spots[i][0], y: spots[i][1], face: -1, state: 'idle', st: 0, inv: 0 }));
      G.game.camX = 120;
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__game.game.frozen = true; window.__game.game.camX = 120; });
    await shot(page, `${tag}_110_mobs`);

    // 审判官: the chain swung overhead with the aim band on the floor from the first frame; it flies and drags the hero in
    await only(page, 'inquisitor', 120, 99);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(120);
    const base = await redOnFloor(page);
    await page.evaluate(() => { const G = window.__game; G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!.cd = 0; G.game.frozen = false; });
    await freezeWhen(page, 'inquisitor', "e.state === 'aim' && e.st > 0");
    await page.waitForTimeout(120);
    expect(await redOnFloor(page) - base, 'the aim band is on the floor from the first frame').toBeGreaterThan(100);
    await unfreeze(page);
    await freezeWhen(page, 'inquisitor', "e.state === 'aim' && e.st > 0.6");
    await shot(page, `${tag}_110_chain_wind`);
    const x0 = await page.evaluate(() => window.__game.hero.x);
    await unfreeze(page);
    await freezeWhen(page, 'inquisitor', "G.projs.some((p) => p.k === 'chain' && !p.hitHero)");
    await shot(page, `${tag}_110_chain_fly`);
    await unfreeze(page);
    await freezeWhen(page, 'inquisitor', "G.projs.some((p) => p.k === 'chain' && p.drag > 0)");
    await shot(page, `${tag}_110_chain_drag`);
    await unfreeze(page);
    await freezeWhen(page, 'inquisitor', "!G.projs.some((p) => p.k === 'chain')");
    expect(await page.evaluate(() => window.__game.hero.x) - x0, 'dragged toward the inquisitor').toBeGreaterThan(50);
    await only(page, 'inquisitor', 30);
    await freezeWhen(page, 'inquisitor', "e.state === 'wind' && e.mv === 'mace' && e.st > 0.3");
    await shot(page, `${tag}_110_mace_wind`);
    await unfreeze(page);
    await freezeWhen(page, 'inquisitor', "e.state === 'mace'");
    await shot(page, `${tag}_110_mace`);
    // beaten (real attack key), it kneels and gives up
    await page.evaluate(() => { const G = window.__game, e = G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!; e.hp = 1; G.hero.face = 1; G.hero.x = e.x - 24; G.hero.y = e.y; G.game.frozen = false; });
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('x'); await page.waitForTimeout(120);
      if (await page.evaluate(() => window.__game.ents.some((m: { kind: string; dead?: boolean }) => m.kind === 'inquisitor' && m.dead))) break;
    }
    await freezeWhen(page, 'inquisitor', "e.end === 'yield'");
    await shot(page, `${tag}_110_inquisitor_yield`);

    // 夜魇: idle has no armor; the claw wind-up is armored (outline), then the sweep; the ink pool's circle, then the ink
    await only(page, 'wraith', 40, 99);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(120);
    expect(await armorOutline(page), 'no armor outline while idle').toBe(0);
    await page.evaluate(() => { const G = window.__game; G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove)!.cd = 0; G.game.frozen = false; });
    await freezeWhen(page, 'wraith', "e.state === 'wind' && e.mv === 'claw' && e.st > 0.45");
    await shot(page, `${tag}_110_wraith_claw_wind`);
    expect(await armorOutline(page), 'red / yellow armor outline in the wind-up').toBeGreaterThan(40);
    await unfreeze(page);
    await freezeWhen(page, 'wraith', "e.state === 'act' && e.hitDone");
    await shot(page, `${tag}_110_wraith_claw`);
    await only(page, 'wraith', 140);
    await freezeWhen(page, 'wraith', "e.state === 'wind' && e.mv === 'pool' && e.st > 0.4");
    await shot(page, `${tag}_110_wraith_eye`);
    await unfreeze(page);
    await freezeWhen(page, 'wraith', "G.projs.some((p) => p.k === 'bomb' && p.pool && p.t > 0.6)");
    expect(await page.evaluate(() => window.__game.projs.filter((p: { k: string; pool?: boolean }) => p.k === 'bomb' && p.pool).length)).toBe(1);
    await shot(page, `${tag}_110_wraith_pool`);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

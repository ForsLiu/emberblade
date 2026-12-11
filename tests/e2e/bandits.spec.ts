import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 31: 劫匪喽啰, 火枪劫匪 and 灰狼 drawn from docs/ART.md; the gunner's aim line on the floor before it fires; a
// living bandit kneels and gives up instead of crumbling.

/** Warning-red-ish pixels in the floor band (the bandana is red too, so tests compare against a frame without the line). */
function redOnFloor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / 480, c = cv.getContext('2d')!;
    const d = c.getImageData(0, Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
function freezeWhen(page: Page, kind: string, cond: string): Promise<void> {
  return page.evaluate(([k, c]) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', `return ${c}`) as (e: unknown) => boolean;
    const check = () => { const e = G.ents.find((m: { kind: string }) => m.kind === k); if (e && f(e)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), [kind, cond]);
}

test('d: bandits and grey wolves, the gunner aim line, a bandit giving up', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  // 旧矿坑 with one of each new kind in its first wave
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.save.cleared = 1; G.save.lv = 5; G.D.dungeons[1].rooms[0][0] = [['bandit', 1], ['gunner', 1], ['wolf', 1]]; G.goto('play', 1); });
  await expect.poll(() => page.evaluate(() => {
    const ks = new Set(window.__game.ents.filter((e: { state: string }) => e.state !== 'spawn').map((e: { kind: string }) => e.kind));
    return ks.has('bandit') && ks.has('gunner') && ks.has('wolf');
  }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, picked: Record<string, boolean> = {};
    G.hero.x = 140; G.hero.y = 222;
    let x = 220;
    for (const e of G.ents) {
      if (picked[e.kind] || !['bandit', 'gunner', 'wolf'].includes(e.kind)) { e.remove = true; continue; }
      picked[e.kind] = true; Object.assign(e, { x, y: 222, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle', st: 0, cd: 99, face: -1 }); x += 60;
    }
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_bandits.png`, clip: { x: 280, y: 380, width: 720, height: 280 } });
  expect(await page.evaluate(() => window.__game.ents.filter((e: { remove?: boolean }) => !e.remove).map((e: { kind: string }) => e.kind).sort())).toEqual(['bandit', 'gunner', 'wolf']);

  // the gunner alone, 180 px from the hero and lined up: it takes aim and the line shows on the floor
  await page.evaluate(() => {
    const G = window.__game, gn = G.ents.find((e: { kind: string }) => e.kind === 'gunner')!;
    for (const e of G.ents) if (e !== gn) e.remove = true;
    G.hero.x = 200; G.hero.y = 222; G.hero.face = 1; Object.assign(gn, { x: 380, y: 222, state: 'idle', st: 0, cd: 99 });
  });
  await page.waitForTimeout(100);
  const base = await redOnFloor(page);
  await page.evaluate(() => { const G = window.__game; G.ents.find((e: { kind: string }) => e.kind === 'gunner')!.cd = 0; G.game.frozen = false; });
  await freezeWhen(page, 'gunner', "e.state === 'aim' && !e.hitDone && e.st > 0.6");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_gunner_aim.png` });
  expect(await redOnFloor(page) - base, 'aim line on the floor').toBeGreaterThan(300);
  // the shot: an orange streak along the line
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await freezeWhen(page, 'gunner', "e.state === 'aim' && e.hitDone && window.__game.projs.some((p) => p.k === 'shot')");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_gunner_shot.png` });

  // a real attack button takes the gunner down: it kneels with its hands up, then goes in dust
  await page.evaluate(() => {
    const G = window.__game, gn = G.ents.find((e: { kind: string }) => e.kind === 'gunner')!;
    G.projs.length = 0; Object.assign(gn, { hp: 1, state: 'idle', st: 0, cd: 99, x: G.hero.x + 30, y: G.hero.y });
    G.hero.face = 1; G.game.frozen = false;
  });
  await page.keyboard.press('x');
  await freezeWhen(page, 'gunner', "e.end === 'yield' && e.st > 0.3");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_yield.png`, clip: { x: 200, y: 360, width: 720, height: 300 } });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'gunner')), { timeout: 3000 }).toBe(false);
  expect(errors).toEqual([]);
  await ctx.close();
});

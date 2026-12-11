import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 32: 失控发条兵 and the elite 星骸魔像 drawn from docs/ART.md; the golem's super armor shows (red-yellow outline,
// docs/PILLARS.md 状态提示, plus a little cold cyan shield over its head) only in its wind-up and attack; a heavy hit on the
// wind-up interrupts it; the thrown rock's landing circle shows on the floor.

/**
 * With the game frozen: pixels around the golem that change when status outlines are hidden (dbg.noOutline), and how
 * many of them are the armor red #ff3b2f or yellow #ffd23f.
 */
function outline(page: Page): Promise<{ diff: number; armor: number }> {
  return page.evaluate(() => new Promise((done) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, V = G.view, S = cv.width / V.w;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    (async () => {
      G.dbg.noOutline = true; await frame(); const off = c.getImageData(0, 0, cv.width, cv.height).data;
      G.dbg.noOutline = false; await frame(); const on = c.getImageData(0, 0, cv.width, cv.height).data;
      let diff = 0, armor = 0;
      for (let i = 0; i < on.length; i += 4) {
        if (Math.max(Math.abs(on[i] - off[i]), Math.abs(on[i + 1] - off[i + 1]), Math.abs(on[i + 2] - off[i + 2])) <= 10) continue;
        diff++;
        if (on[i] > 235 && ((Math.abs(on[i + 1] - 59) < 25 && on[i + 2] < 80) || (Math.abs(on[i + 1] - 210) < 25 && on[i + 2] < 100))) armor++;
      }
      done({ diff, armor: Math.round(armor / (S * S)) });
    })();
  }));
}
/** Cold cyan (#5fd0e0) pixels in a box over the golem's head, in logical px. */
function shieldPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const G = window.__game, e = G.ents.find((m: { kind: string }) => m.kind === 'golem'), cv = document.getElementById('cv') as HTMLCanvasElement, V = G.view, S = cv.width / V.w;
    const x = (e.x - G.game.camX - V.x0 - 10) * S, y = (V.top + e.y - e.z - e.h - 18) * S;
    const d = cv.getContext('2d')!.getImageData(Math.round(x), Math.round(y), Math.round(20 * S), Math.round(14 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 95) < 30 && Math.abs(d[i + 1] - 208) < 30 && Math.abs(d[i + 2] - 224) < 30) n++;
    return Math.round(n / (S * S));
  });
}
const golemStatus = (page: Page) => page.evaluate(() => { const m = window.__game.state().monsters.find((e: { kind: string }) => e.kind === 'golem'); return m ? m.status : 'none'; });
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('G', `return ${c}`) as (g: unknown) => boolean;
    const check = () => { if (f(G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}

async function run(page: Page, tag: string, tap: boolean): Promise<void> {
  const errors = collectErrors(page, tag + ' ');
  await openGame(page);
  await enterDungeon(page, 0, tap);
  // one of each in the first wave of 旧矿坑 (the rooms that use them are BACKLOG 33, 34)
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.save.cleared = 1; G.save.lv = 5; G.D.dungeons[1].rooms[0][0] = [['clock', 1], ['golem', 1]]; G.goto('play', 1); });
  await expect.poll(() => page.evaluate(() => {
    const ks = new Set(window.__game.ents.filter((e: { state: string }) => e.state !== 'spawn').map((e: { kind: string }) => e.kind));
    return ks.has('clock') && ks.has('golem');
  }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, picked: Record<string, boolean> = {};
    G.hero.x = 150; G.hero.y = 222; G.hero.face = 1;
    for (const e of G.ents) {
      if (picked[e.kind] || !['clock', 'golem'].includes(e.kind)) { e.remove = true; continue; }
      picked[e.kind] = true; Object.assign(e, { x: e.kind === 'clock' ? 220 : 300, y: 222, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle', st: 0, cd: 99, face: -1, inv: 0 });
    }
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${tag}_clockgolem.png` });
  // idle: no armor, no outline, no shield
  expect(await golemStatus(page)).toBe(null);
  expect((await outline(page)).diff, 'no outline while idle').toBe(0);
  expect(await shieldPixels(page), 'no shield while idle').toBe(0);

  if (!tap) {
    // the clockwork soldier drills (steam, spinning drill)
    await page.evaluate(() => { const G = window.__game, c = G.ents.find((e: { kind: string }) => e.kind === 'clock'); Object.assign(c, { x: G.hero.x + 34, cd: 0 }); G.game.frozen = false; });
    await freezeWhen(page, "G.ents.some((e) => e.kind === 'clock' && e.state === 'drill' && e.st > 0.1)");
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_clock_drill.png`, clip: { x: 200, y: 380, width: 600, height: 280 } });
  }

  // the golem's slam wind-up: armored (red-yellow outline from the shared status check) with the cold cyan shield
  await page.evaluate(() => {
    const G = window.__game, gm = G.ents.find((e: { kind: string }) => e.kind === 'golem');
    for (const e of G.ents) if (e !== gm) e.remove = true;
    G.hero.x = 150; G.hero.y = 222; G.hero.inv = 0; G.hero.state = 'idle';
    Object.assign(gm, { x: 230, y: 222, state: 'wind', mv: 'slam', st: 0.3, brkCd: 0, cd: 99, face: -1 }); G.game.frozen = true;
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${tag}_golem_armor.png` });
  expect(await golemStatus(page)).toBe('armor');
  const o = await outline(page);
  expect(o.armor, 'red / yellow outline pixels').toBeGreaterThan(40);
  expect(await shieldPixels(page), 'cold cyan shield over its head').toBeGreaterThan(15);

  // a heavy hit (重劈's data) interrupts it: 打断！, out of armor, no outline, no shield
  const r = await page.evaluate(() => {
    const G = window.__game, gm = G.ents.find((e: { kind: string }) => e.kind === 'golem');
    G.hitTarget(G.hero, gm, G.D.moves.atk3.hits[0], G.hero.x);
    return gm.state;
  });
  expect(r).toBe('interrupted');
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await freezeWhen(page, "G.ents.some((e) => e.kind === 'golem' && e.state === 'interrupted' && e.st > 0.08)");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${tag}_golem_interrupt.png` });
  expect(await golemStatus(page)).toBe(null);
  expect((await outline(page)).diff, 'no outline while interrupted').toBe(0);
  expect(await shieldPixels(page)).toBe(0);

  if (!tap) {
    // the slam: a floor crack over its whole reach
    await page.evaluate(() => {
      const G = window.__game, gm = G.ents.find((e: { kind: string }) => e.kind === 'golem');
      Object.assign(gm, { x: 230, state: 'wind', mv: 'slam', st: 0.5, brkCd: 3, cd: 99 }); G.game.frozen = false;
    });
    await freezeWhen(page, "G.ents.some((e) => e.kind === 'golem' && e.state === 'act' && e.hitDone)");
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_golem_slam.png` });
    // the rock: thrown at the hero, its landing circle on the floor from release
    await page.evaluate(() => {
      const G = window.__game, gm = G.ents.find((e: { kind: string }) => e.kind === 'golem');
      Object.assign(gm, { x: 330, state: 'idle', st: 0, cd: 0, brkCd: 0 }); G.game.frozen = false;
    });
    await freezeWhen(page, "G.projs.some((p) => p.k === 'bomb' && p.rock && p.t > 0.35)");
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_golem_rock.png` });
    expect(await page.evaluate(() => window.__game.projs.filter((p: { k: string; rock?: boolean }) => p.k === 'bomb' && p.rock).length)).toBe(1);
  }
  expect(errors).toEqual([]);
}

test('d: clockwork soldier and the elite golem (armor outline, shield, interrupt, rock)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  await run(page, 'd', false);
  await ctx.close();
});

test('p: the elite golem on a portrait phone', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  await run(page, 'p', true);
  await ctx.close();
});

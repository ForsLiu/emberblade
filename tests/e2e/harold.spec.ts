import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 30: 铁笼匠哈罗德 redrawn from his card with his own four moves, in front of the toppled cage. Screenshots of each
// wind-up (the tuning crystal on his gauntlet flashes starlight white while it can be interrupted), the aim strip of
// 调音光束 and the cold cyan beam, the three circles of 铁栏 and the bars falling, the cyan 共鸣环; on a first clear he is
// lit (the grey wipes off from the gauntlet side), says d3.lit and leaves a blueprint that speaks when the hero walks up;
// the lock pillar breaks to three real hits once the room is clear; a star shade on a replay.

/** Freezes the game from inside the page on the first frame where `cond` holds for the boss. */
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
/** Pixels of a colour close to (r, g, b) in a box around the boss (canvas px). */
function pixelsNearBoss(page: Page, rgb: [number, number, number], tol = 30): Promise<number> {
  return page.evaluate(([r, g, b, t]) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, v = G.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const e = G.game.boss, cam = G.game.camX, sx = (e.x - cam - v.x0 - 50) * S, sy = top + (e.y - e.z - 80) * S;
    const d = cv.getContext('2d')!.getImageData(Math.max(0, Math.round(sx)), Math.max(0, Math.round(sy)), Math.round(100 * S), Math.round(80 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r) < t && Math.abs(d[i + 1] - g) < t && Math.abs(d[i + 2] - b) < t) n++;
    return n;
  }, [...rgb, tol] as [number, number, number, number]);
}
/** Pixels in the floor band that pass `test` (red: warning red over the dark floor; cyan: the cold cyan beam or ring). */
function floorPixels(page: Page, kind: 'red' | 'cyan'): Promise<number> {
  return page.evaluate((k) => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, v = window.__game.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const d = cv.getContext('2d')!.getImageData(0, top + Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      if (k === 'red' ? r > 90 && r > g * 2.2 && r > b * 2.2 : g > 120 && b > 130 && r < g * 0.7) n++;
    }
    return n;
  }, kind);
}
/** From the title to 灰烬林 with the first two dungeons cleared (`cleared` in all), through the real buttons. */
async function toAsh(page: Page, cleared: number, tap = false): Promise<void> {
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.evaluate((c) => { window.__game.save.cleared = c; window.__game.save.lv = [1, 5, 9, 13, 17, 20][c]; window.__game.save.flags.rescued.bruno = true; }, cleared);
  await departTo(page, 2, tap);
}
/** Into the boss room with god mode; the boss has landed, the monsters are gone (the lock pillar stays). */
async function bossRoom(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await expect.poll(() => page.evaluate(() => { const G = window.__game, b = G.game.boss; return !!b && G.ents.includes(b) && /idle|walk/.test(b.state) && b.z === 0; }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game; G.game.wave = 99; G.projs.length = 0; for (const e of G.ents) if (e !== G.game.boss && e.kind !== 'prop') e.remove = true; });
}
/** Starts move `mv` (rage for 共鸣环) with the hero `dx` px to the left and freezes once `at` s into the wind-up. */
async function windUp(page: Page, mv: string, dx: number, at: number): Promise<void> {
  await page.evaluate(([m, d]) => {
    const G = window.__game, b = G.game.boss, h = G.hero;
    G.game.frozen = false; b.x = 560; b.y = 222; b.face = -1; b.cdir = -1; b.cd = 99; b.brkCd = 0; b.phase = m === 'ring' ? 2 : 1; if (m === 'ring') b.hp = b.maxHp * 0.4;
    h.x = b.x - (d as number); h.y = b.y; G.game.camX = 260; b.state = 'wind'; b.mv = m; b.st = 0; b.hitDone = false; b.jumped = false; b.mk = [];
  }, [mv, dx]);
  await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at} && Math.floor(G.game.atime * 12) % 2 === 0`);
  await page.waitForTimeout(150);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);

test('d: 哈罗德\'s wind-ups flash the crystal; the beam strip, the bars, the cyan ring; lit, the blueprint, the lock; a shade on a replay', async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await toAsh(page, 2);
  await bossRoom(page);
  expect(await page.evaluate(() => [window.__game.game.boss.bid, window.__game.D.bosses.harold.card])).toEqual(['harold', true]);
  expect(await bubbleKey(page), 'he says d3.tune as he arrives').toBe('d3.tune');
  // the lock pillar in front of the cage, at x 900
  expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop').map((e: any) => [e.prop.kind, e.x, e.state]))).toEqual([['lock', 900, 'idle']]);
  // at rest the crystal is dark gold, never starlight white; grey with cold cyan veins
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; b.face = -1; G.hero.x = 400; G.hero.y = 222; G.game.camX = 260; G.game.talk.length = 0; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_idle.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'no starlight white at rest').toBe(0);
  expect(await pixelsNearBoss(page, [141, 143, 153], 10), 'statue grey').toBeGreaterThan(40);
  expect(await pixelsNearBoss(page, [95, 208, 224], 20), 'cold cyan veins').toBeGreaterThan(3);
  // the cage behind the room
  await page.evaluate(() => { window.__game.game.camX = 560; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_cage.png` });
  const floor0 = await floorPixels(page, 'red');

  for (const [mv, dx, at] of [['punch', 50, 0.3], ['beam', 150, 0.6], ['bars', 100, 0.35], ['ring', 120, 0.6]] as const) {
    await windUp(page, mv, dx, at);
    await page.screenshot({ path: `${SHOTS}/d_harold_${mv}.png` });
    expect(await pixelsNearBoss(page, [255, 246, 216], 12), `${mv}: the crystal flashes starlight white`).toBeGreaterThan(20);
  }
  // 调音光束: the aim strip runs to the wall during the wind-up (compared with the same frame as 铁拳, which draws nothing)
  await windUp(page, 'beam', 150, 0.6);
  const strip = await floorPixels(page, 'red');
  await page.evaluate(() => { window.__game.game.boss.mv = 'punch'; });
  await page.waitForTimeout(150);
  expect(strip - (await floorPixels(page, 'red')), '调音光束: the aim strip on the floor').toBeGreaterThan(1500);
  // then it fires cold cyan along the same strip
  await windUp(page, 'beam', 150, 0.6);
  await unfreeze(page);
  await freezeWhen(page, "e.state === 'act' && e.mv === 'beam' && e.st > 0.1");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_beam_fire.png` });
  expect(await floorPixels(page, 'cyan'), 'the beam is cold cyan').toBeGreaterThan(1500);
  // 铁栏: three circles round the hero's feet from the start of the wind-up, then the bars fall
  await windUp(page, 'bars', 100, 0.35);
  expect(await floorPixels(page, 'red'), '铁栏: three circles on the floor').toBeGreaterThan(floor0 + 300);
  expect(await page.evaluate(() => window.__game.game.boss.mk.map((m: { x: number }) => Math.round(m.x)))).toEqual([460, 416, 504]);
  await unfreeze(page);
  await freezeWhen(page, "e.state === 'act' && e.mv === 'bars' && e.st > e.mk[0].at - 0.12");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_bars_fall.png` });
  // 共鸣环: a cold cyan ring from his feet, no jump
  await windUp(page, 'ring', 120, 0.6);
  expect(await page.evaluate(() => window.__game.game.boss.z)).toBe(0);
  await unfreeze(page);
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, f = () => { if (G.projs.some((p: { k: string; r: number }) => p.k === 'ring' && p.r > 80)) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_ring_wave.png` });
  expect(await floorPixels(page, 'cyan'), 'the ring is cold cyan').toBeGreaterThan(200);

  // the lock pillar does not give during the fight
  await page.evaluate(() => { const G = window.__game; G.game.frozen = false; G.projs.length = 0; const b = G.game.boss; b.x = 300; b.state = 'idle'; b.cd = 99; });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { const h = window.__game.hero; h.x = 880; h.y = 212; h.face = 1; window.__game.game.boss.cd = 99; });
    await page.keyboard.press('KeyX'); await page.waitForTimeout(450);
  }
  expect(await page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0), 'the swings were made').toBeGreaterThan(0);
  expect(await page.evaluate(() => [window.__game.save.flags.cage_broken, window.__game.ents.find((e: any) => e.kind === 'prop').state])).toEqual([false, 'idle']);

  // first clear: he kneels, is lit, says d3.lit, a blueprint drops
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.x = 560; b.y = 222; G.hero.x = 500; G.hero.y = 222; G.game.camX = 260; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'lit' && e.st > 0.35");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_lit.png` });
  expect(await page.evaluate(() => window.__game.save.flags.rescued.harold)).toBe(true);
  await unfreeze(page);
  await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d3.lit');
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_lit_line.png` });
  const plan = await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop' && e.prop.kind === 'plan').map((e: any) => ({ x: e.x, y: e.y })));
  expect(plan.length, 'the blueprint is on the floor').toBe(1);
  // the hero walks up to the blueprint (real keys): it says d3.plan over itself
  await page.evaluate(() => { const G = window.__game; G.game.frozen = false; G.game.talk.length = 0; G.hero.x = 400; G.hero.y = 222; });
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => bubbleKey(page), { timeout: 8000, intervals: [50] }).toBe('d3.plan');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400); // past the bubble's fade-in
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_plan.png` });
  const b = await page.evaluate(() => window.__game.state().bubble);
  expect(b!.text).toContain('《摘星仪式·第十二号笼》');
  await unfreeze(page);
  // he walks out to the right
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss')), { timeout: 20000 }).toBe(false);
  expect(await page.evaluate(() => [window.__game.game.absorb, window.__game.stats().litWho])).toEqual([null, ['harold']]);
  // the room is clear: three real hits break the lock pillar
  await page.evaluate(() => { window.__game.game.camX = 560; });
  for (let i = 0; i < 3; i++) { // (each swing lunges forward: step back in front of the pillar first)
    await page.evaluate(() => { const h = window.__game.hero; h.x = 880; h.y = 212; h.face = 1; });
    await page.keyboard.press('KeyX'); await page.waitForTimeout(450);
  }
  await expect.poll(() => page.evaluate(() => window.__game.save.flags.cage_broken)).toBe(true);
  await page.screenshot({ path: `${SHOTS}/d_harold_lock_broken.png` });

  // replay: a star shade; no blueprint, the broken lock is not back
  await page.evaluate(() => { const G = window.__game; G.game.god = false; G.save.cleared = 3; G.save.lv = 13; G.goto('town'); });
  await departTo(page, 2);
  await bossRoom(page);
  expect(await page.evaluate(() => [window.__game.game.boss.shade, window.__game.ents.filter((e: any) => e.kind === 'prop').length])).toEqual([true, 0]);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; G.hero.x = 440; G.hero.y = 222; G.game.camX = 260; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_shade.png` });
  expect(await pixelsNearBoss(page, [95, 208, 224], 40), 'the shade\'s cold cyan rim').toBeGreaterThan(30);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'shatter' && e.st > 0.15");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_harold_shatter.png` });
  await unfreeze(page);
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss')), { timeout: 5000 }).toBe(false);
  expect(await page.evaluate(() => [window.__game.state().bubble, window.__game.ents.some((e: any) => e.kind === 'prop')])).toEqual([null, false]);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('p: 哈罗德 in portrait: the beam strip and the lighting', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'p ');
  await openGame(page);
  await toAsh(page, 2, true);
  await bossRoom(page);
  await page.evaluate(() => { window.__game.game.talk.length = 0; });
  await windUp(page, 'beam', 150, 0.6);
  await page.screenshot({ path: `${SHOTS}/p_harold_beam.png` });
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'lit' && e.st > 0.35");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_harold_lit.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});

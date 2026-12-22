import { test, expect } from '@playwright/test';
import { collectErrors, departTo, openGame, press } from './helpers';

// BACKLOG 173 (SPEC M6 验收“音乐”): from the title through 落星镇, a dungeon, its boss, the result and 天洞 to an ending, the
// right loop is on (`state().audio.music`); and every loop, rendered off line, is heard and does not clip.

test('标题 → 地下城 → 首领 → 打赢 → 落星镇 → 天洞 → 影子 → 三处 → 结局: the right music each time', async ({ page }) => {
  const errors = collectErrors(page); await openGame(page);
  const music = (): Promise<string | null> => page.evaluate(() => window.__game.state().audio.music), is = (k: string | null) => expect.poll(music, { timeout: 15_000 }).toBe(k);
  await page.locator('#ovTitle h1, #tLogo').first().click(); await is('title');
  // a new character: the words, then 落星镇 for the first time
  await press(page, '#ovTitle button[data-act="new"]', false); await press(page, '#rsCards [data-new]', false); await press(page, '#ovName button[data-act="nameOk"]', false); await press(page, '#ovClass button[data-act="classOk"]', false);
  await expect(page.locator('#ovStory')).toHaveClass(/show/); for (let n = 0; n < 3; n++) await press(page, '#ovStory', false);
  await expect(page.locator('#ovTown')).toHaveClass(/show/); await is('town'); await departTo(page, 0, false); await is('ch1');
  await page.evaluate(() => { const G = window.__game; Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.game.god = true; G.room(G.state().rooms - 1); }); await is('boss');
  await page.keyboard.press('KeyP'); await expect.poll(() => page.evaluate(() => window.__game.state().audio.duck)).toBe(0.5); expect(await music()).toBe('boss');
  await press(page, '#ovPause button[data-act="resume"]', false); await expect.poll(() => page.evaluate(() => { const G = window.__game, a = G.state().audio, b = G.game.boss; return a.duck === 1 || b.state === 'wind'; })).toBe(true);
  // its signature move, wound up
  await page.evaluate(() => { const G = window.__game, b = G.game.boss, A = G.D.bosses[b.bid].attacks; w: for (const k of Object.keys(A)) if (A[k].sig) { A[k].wind = 3; Object.assign(b, { state: 'wind', st: 0, mv: k, inv: 0 }); break w; } });
  await expect.poll(() => page.evaluate(() => window.__game.state().audio.duck)).toBeCloseTo(0.501, 2);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); }); await is(null);
  // out by the door once it is over: the result, silent; its own button back to 落星镇
  await page.evaluate(() => { window.__game.auto(true); });
  await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 40_000 }); await page.evaluate(() => { window.__game.auto(false); });
  await page.waitForTimeout(200); expect(await music()).toBeNull();
  await press(page, '#ovResult button[data-act="town"]', false); await is('town');
  await page.keyboard.press('KeyM'); await is(null); await page.keyboard.press('KeyM'); await is('town');
  await page.evaluate(() => window.__game.volume({ music: 0 })); await is(null); await page.evaluate(() => window.__game.volume({ music: 6 })); await is('town');
  await press(page, '#ovTown button[data-act="depart"]', false); await press(page, '#dgList button[data-dg="0"]', false); await is('ch1');
  await page.evaluate(() => { const G = window.__game; G.game.dungeon = 10; G.room(0); }); await is('hole');
  await page.evaluate(() => { window.__game.room(2); }); await is('shadow');
  await expect.poll(() => page.evaluate(() => window.__game.game.boss.state !== 'spawn'), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; Object.assign(b, { x: 380, y: 222, z: 0, cd: 99, hp: 1, inv: 0 }); b.tide.t = 99; Object.assign(h, { x: 344, y: 222, face: 1 }); G.hitTarget(h, b, { mult: 1 }, h.x); });
  await expect.poll(() => page.evaluate(() => window.__game.state().audio.held), { timeout: 15_000 }).toBe('lit'); expect(await music()).toBeNull();
  await page.evaluate(() => { window.__game.auto(true, { ending: 'cut' }); }); await is('cut');
  await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 20_000 }); expect(await music()).toBe('cut');
  expect(errors).toEqual([]);
});

for (const part of [0, 1, 2, 3]) test(`every loop, all of it, is heard under the sound effects and does not clip at 10 (${part + 1}/4)`, async ({ page }) => {
  const errors = collectErrors(page); await openGame(page);
  for (const k of (await page.evaluate(() => Object.keys(window.__game.D.music.tracks) as string[])).filter((_, i) => i % 4 === part)) {
    const r = await page.evaluate(async (k) => { const G = window.__game, s = { track: k }; return { def: await G.loud(s), top: await G.loud({ ...s, raw: true, vol: { master: 10, music: 10 } }), off: await G.loud({ ...s, secs: 4, vol: { music: 0 } }) }; }, k);
    console.log(`[173] ${k}: ${r.def.loud.toFixed(1)} dBFS, peak ${r.def.peak.toFixed(1)}, at 10 ${r.top.peak.toFixed(1)}`);
    expect(r.def.loud, k).toBeGreaterThan(-44); expect(r.def.loud, k).toBeLessThan(-34); expect(r.top.peak, k).toBeLessThanOrEqual(-1); expect(r.off.peak, k).toBe(-Infinity);
  }
  expect(errors).toEqual([]);
});

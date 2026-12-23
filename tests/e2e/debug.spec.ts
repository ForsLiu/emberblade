import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, fastFights, VIEWPORTS } from './helpers';

// BACKLOG 04: ?seed=N fixes the seed; window.__game.auto() clears the room the same way twice; stats() is filled in.

/** `enter` clicks real buttons into dungeon 1 (from the title, or from the last result via 落星镇). */
async function playOnce(page: Page, enter: () => Promise<void>): Promise<{ stats: any; end: any }> {
  await page.evaluate(() => Object.assign(window.__game.save, { gold: 0, bag: [{ id: 0, lv: 0, fails: 0 }], worn: { weapon: 0, top: -1, bottom: -1, head: -1, shoes: -1, gloves: -1, bracelet: -1, necklace: -1, ring: -1 } }));
  await enter();
  await expect.poll(() => page.evaluate(() => window.__game.state().mode)).toBe('play');
  await page.evaluate(() => window.__game.auto(true));
  await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 150_000, intervals: [500] }).toBe('result');
  return page.evaluate(() => {
    const G = window.__game, s = G.state();
    G.auto(false);
    return { stats: G.stats(), end: { hp: s.hero.hp, gold: s.gold, worn: s.worn, room: s.room, rooms: s.rooms } };
  });
}

test('seeded auto-fight replays exactly and stats() adds up', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await page.goto('./?seed=4242');
  await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  expect(await page.evaluate(() => window.__game.state().fixedSeed)).toBe(4242);

  const a = await playOnce(page, () => enterDungeon(page));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
  // the replay starts from the same save state: the first clear (and with it 坠星斩, BACKLOG 24) is taken back, and the
  // levels with what they taught (BACKLOG 85: 裂骨斩 at Lv3 goes on the bar and into `fresh`)
  // the second time at the long runs' speed: faster must not change a thing (BACKLOG 184); the first stays the one whole dungeon at 1
  await fastFights(page);
  const b = await playOnce(page, async () => { await page.evaluate(() => { const G = window.__game; G.save.cleared = 0; G.save.lv = 1; G.save.exp = 0; G.save.fresh = []; G.bar('tidy'); }); await page.click('#rNext'); await departTo(page); });
  await page.evaluate(() => window.__game.speed(1));
  expect(a.stats.seed).toBe(4242);
  expect(b).toEqual(a);
  expect([a.end.room, a.end.rooms], 'the bot went through every room and the result came from the boss room').toEqual([2, 3]);

  const s = a.stats;
  expect(s.deaths).toBe(0);
  expect(s.maxCombo).toBeGreaterThan(1);
  expect(s.dmgDealt).toBeGreaterThan(0);
  const moves = Object.values(s.moves) as { uses: number; dmg: number; share: number }[];
  expect(moves.reduce((t, m) => t + m.dmg, 0)).toBe(s.dmgDealt);
  expect(moves.reduce((t, m) => t + m.share, 0)).toBeCloseTo(1, 6);
  expect(s.moves.atk1.uses).toBeGreaterThan(0);
  expect(Object.values(s.drops as Record<string, number>).reduce((t, n) => t + n, 0)).toBeGreaterThanOrEqual(1);

  // the other helpers
  expect(await page.evaluate(() => window.__game.addGold(500))).toBe(500 + b.end.gold);
  await page.evaluate(() => window.__game.goto('title'));
  await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  await page.evaluate(() => window.__game.room(99));
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.kind)).toBe('boss');
  // BACKLOG 23: the walking bot fights the boss with real inputs; stats().bossMoves counts the boss's wind-ups
  await page.evaluate(() => window.__game.auto(true, { style: 'walk' }));
  expect(await page.evaluate(() => window.__game.state().botStyle)).toBe('walk');
  await expect.poll(() => page.evaluate(() => Object.values(window.__game.stats().bossMoves as Record<string, { starts: number }>).reduce((t, m) => t + m.starts, 0)), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  const keys = await page.evaluate(() => Object.keys(window.__game.stats().bossMoves));
  for (const k of keys) expect(k).toMatch(/^hawk\.(sweep|thrust|spin|fog)$/);
  await page.evaluate(() => window.__game.auto(false));
  expect(await page.evaluate(() => window.__game.state().botStyle)).toBe('fast');
  expect(errors).toEqual([]);
  await ctx.close();
});

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// 百星井's look (BACKLOG 150, docs/ART.md 场景·百星井): from the 第二章结尾 save (tests/fixtures/ch2end.json: all ten
// dungeons first-cleared, so other dungeons bleed in from floor 4), 探底 started on floors 1, 4, 8 and 12, a 星影 boss
// room, and a floor's last room cleared (the 井灯 lit, the 井口's cage down). Shots of each are looked at by hand: the
// shaft's walls and timber braces, the star-dust veins, the 夜雾 along the bottom from floor 4, no moon, no star
// white-gold on the enemies. What is drawn comes from `state().well.look` (logic/wellLook.ts), checked here too.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const WELL = JSON.parse(fs.readFileSync('data/well.json', 'utf8'));
const LOOK = WELL.look as { sky: number; fog: { from: number }; floor: number }, GEAR = WELL.gear as { shaftX: number };

type Look = { d: number; dg: number; bleed: number | null; side: string; sky: boolean; dust: number; fog: number; floorMix: boolean; boss: boolean };
const well = (page: Page) => page.evaluate(() => window.__game.state().well as { d: number; kind: string; lit: boolean; cage: boolean; look: Look } | null);

async function down(page: Page, start: number, short = false): Promise<void> {
  await page.evaluate(([d, s]) => window.__game.well({ mode: 'abyss', seed: 150, start: d, short: s }), [start, short] as const);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  // past the monsters' spawn (their white status outline) while the floor's banner is still up
  await page.waitForFunction(() => { const G = window.__game; return G.game.time > 0.3 && G.ents.length > 0 && G.ents.every((e: { state: string }) => e.state !== 'spawn'); }, null, { timeout: 10_000 });
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 百星井 floors 1, 4, 8, 12, a boss room and a floor's end are drawn from the floor as built`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    for (const d of [1, 2, 4, 5, 8, 12]) {
      await down(page, d);
      const w = (await well(page))!, L = w.look;
      expect(L.d).toBe(d);
      expect(L.sky).toBe(d <= LOOK.sky);
      expect(L.fog > 0).toBe(d >= LOOK.fog.from);
      expect(L.fog).toBeLessThanOrEqual(12);
      expect(L.bleed !== null).toBe(d >= LOOK.fog.from); // ten dungeons cleared: another always bleeds in from floor 4
      expect(L.floorMix).toBe(d >= LOOK.floor);
      if (L.bleed !== null) {
        expect(L.bleed).not.toBe(L.dg);
        // the seam between the two dungeons is on screen (a portrait view shows only part of the buffer)
        const s = await page.evaluate(() => window.__game.wellDrawn);
        expect(s.seam).not.toBeNull(); expect(s.seam).toBeGreaterThan(s.x0); expect(s.seam).toBeLessThan(s.x0 + s.w);
      }
      await page.screenshot({ path: `${SHOTS}/${tag}_150_floor${d}.png` });
      await page.evaluate(() => window.__game.goto('town'));
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }

    // a 星影 boss room: a `short` floor is only its third room, a boss room on boss floors
    let bossFloor = 0;
    for (let d = 1; d <= 12 && !bossFloor; d++) {
      await down(page, d, true);
      if ((await well(page))!.kind === 'boss') bossFloor = d;
      else { await page.evaluate(() => window.__game.goto('town')); await expect(page.locator('#ovTown')).toHaveClass(/show/); }
    }
    expect(bossFloor).toBeGreaterThan(0);
    expect((await well(page))!.look.boss).toBe(true);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/${tag}_150_boss.png` });

    // the floor's end: cleared by the auto-fighter (god mode), the lamp lit and the cage down
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    // frozen the frame the cage comes down (before the auto-fighter can wander into the lamp's light and go home)
    await page.waitForFunction(() => {
      const w = window.__game.state().well; if (!w || !(w.lit && w.cage)) return false;
      window.__game.game.frozen = true; window.__game.auto(false); for (const k in window.__game.inp.held) window.__game.inp.held[k] = false; return true;
    }, null, { timeout: 200_000, polling: 'raf' });
    expect(await page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_150_end.png` });
    // the 井口 at the far right with its cage down: the hero set just short of it, the camera catching up
    await page.evaluate((x) => { const G = window.__game; G.hero.x = x; G.game.frozen = false; }, GEAR.shaftX - 80);
    // the camera caught up: the 井口 on screen
    await page.waitForFunction((x) => { const G = window.__game.game; const sx = x - G.camX; return sx > 40 && sx < 440 && (G.frozen = true); }, GEAR.shaftX, { timeout: 10_000 });
    const w = (await well(page))!;
    expect([w.d, w.cage]).toEqual([bossFloor, true]);
    await page.screenshot({ path: `${SHOTS}/${tag}_150_shaft.png` });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

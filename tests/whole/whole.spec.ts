import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, cutInvitation, departTo, fastFights, keepInvitation, leaveTrain, newMobilePage, openGame, pickMaster, press, SHOTS, VIEWPORTS, wearBest } from '../e2e/helpers';
import { lakeByHand } from '../e2e/lakeHand';
import { choice, handOf, type End } from '../e2e/shadowHand';

// BACKLOG 199 (SPEC M7 验收·总测试): one character all the way to an ending, no save swapped in on the way: from a new game, and
// from the save the game stored at the end of M1. The auto-fighter fights (its HP kept up, as in `npm run e2e`); every panel, the
// gate, 拜师, 镜湖 and the last blow go by the real buttons, keys and touches. What a level or a save is short of is played for,
// as a player would: the highlighted dungeon once more.
const END_TITLE = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')) as Record<End, { title: string }>;
const HOLE = 10, LAST = 9, LAKE_LV = 35, HOLE_LV = JSON.parse(fs.readFileSync('data/dungeons.json', 'utf8'))[HOLE].lv as number;
type Branch = 'blood' | 'rune' | 'saint';

const st = (page: Page) => page.evaluate(() => window.__game.state());
const save = (page: Page) => page.evaluate(() => window.__game.save);
const on = (page: Page, id: string) => page.evaluate((k) => document.getElementById(k)!.classList.contains('show'), id);

/** Lets the auto-fighter play what is on (in 发条矿场 and 审判庭地牢 the walking one: it breaks the blows that hold people captive) to its result (or, after 观星台, the words that follow). */
async function fight(page: Page): Promise<void> {
  await page.evaluate(() => window.__game.auto(true, { style: [3, 7].includes(window.__game.game.dungeon) ? 'walk' : 'fast', story: true }));
  await expect.poll(async () => { const s = await st(page); return s.mode === 'result' || s.scene === 'ovStory'; }, { timeout: 900_000, intervals: [500] }).toBe(true);
  await page.evaluate(() => window.__game.auto(false));
}
/** From wherever a trip ends back to 落星镇: the result, the 训练场, 拜师, the gate and its words. */
async function home(page: Page, tap: boolean, branch: Branch, cut: boolean): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500); const s = await st(page);
    if (await on(page, 'ovTown')) return;
    if (await on(page, 'ovStory')) await press(page, '#ovStory', tap);
    else if (await on(page, 'ovResult')) await press(page, '#rNext', tap);
    else if (s.gate) { if (cut) await cutInvitation(page); else await keepInvitation(page, tap); await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 }); }
    else if (s.train) { if (s.train.sign) await leaveTrain(page); else await pickMaster(page, branch, tap, '', 'gate'); }
  }
  throw new Error(`not back in 落星镇: ${JSON.stringify(await st(page)).slice(0, 400)}`);
}
/** 天洞 to `end`: the ending's words, the result, the credits, the title. */
async function finish(page: Page, ctx: Parameters<typeof handOf>[0], tap: boolean, end: End, tag: string): Promise<void> {
  const hand = await handOf(ctx, page, tap); await departTo(page, HOLE, tap);
  await page.evaluate(() => { const G = window.__game; G.auto(true, { style: 'fast' }); const look = () => { if (G.game.choice) G.auto(false); else requestAnimationFrame(look); }; look(); });
  await expect.poll(async () => { const c = await choice(page); return !!c && c.phase === 'lit' && c.t > 0.7; }, { timeout: 900_000, intervals: [200] }).toBe(true);
  expect(await page.evaluate(() => window.__game.game.boss?.bid)).toBe('shadow'); await page.screenshot({ path: `${SHOTS}/${tag}_199_lit.png` });
  await hand.strike(end);
  await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 30_000 }); await expect(page.locator('#sTitle')).toHaveText(END_TITLE[end].title);
  await page.screenshot({ path: `${SHOTS}/${tag}_199_end.png` });
  for (let i = 0; i < 14 && (await st(page)).scene === 'ovStory'; i++) { await page.waitForTimeout(450); await press(page, '#ovStory', tap); }
  await expect(page.locator('#ovResult')).toHaveClass(/show/); await expect(page.locator('#rNext')).toHaveText('继续'); await press(page, '#rNext', tap);
  await expect(page.locator('#ovCredits')).toHaveClass(/show/); await page.screenshot({ path: `${SHOTS}/${tag}_199_credits.png` });
  await press(page, '#ovCredits', tap); await expect.poll(() => page.locator('#ovCredits .panel').evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).f)).toBe(0);
  await press(page, '#ovCredits button[data-act="title"]', tap); await expect(page.locator('#ovTitle')).toHaveClass(/show/);
}
/** From 落星镇 to the end of the story. */
async function story(page: Page, ctx: Parameters<typeof handOf>[0], tap: boolean, r: { tag: string; branch: Branch; cut: boolean; end: End }): Promise<void> {
  const trips: string[] = [];
  for (let n = 0; n < 40; n++) {
    await expect(page.locator('#ovTown')).toHaveClass(/show/); fs.writeFileSync(`test-results/whole-${r.tag}.json`, await page.evaluate(() => localStorage.getItem('ember-trial-roster')!)); await wearBest(page, tap); // (the save before each trip, to go on from by hand when one fails)
    const s = await save(page), lv = (await st(page)).lv as number;
    if (s.cleared >= HOLE && s.beat && lv >= HOLE_LV) { console.log(`${r.tag} (${r.branch}) Lv ${lv} at 天洞 after ${trips.length} trips: ${trips.join(' ')}`); await finish(page, ctx, tap, r.end, r.tag); return; }
    if (!s.branch && s.cleared >= 5 && lv >= 20) { await press(page, '#bTrain', tap); await pickMaster(page, r.branch, tap); trips.push(`拜师@${lv}`); continue; }
    if (s.flags.rescued.mag && !s.flags.awakened && lv >= LAKE_LV) {
      await press(page, '#bLake', tap); await expect.poll(() => page.evaluate(() => window.__game.state().lake?.phase ?? null)).toBe('fight');
      await lakeByHand(page, r.tag, tap, false); trips.push(`镜湖@${lv}`); continue;
    }
    // the next one if it is open, else the highlighted one again
    await press(page, '#ovTown button[data-act="depart"]', tap); await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    // 玛格 still on the scaffold (维克多 fell with no 处刑斩 broken): back for her first, as 皮普 says (town.d8NoMag)
    const to = s.cleared === 8 && !s.flags.rescued.mag ? 7 : Math.min(s.cleared, LAST);
    const next = page.locator(`#dgList button[data-dg="${to}"]`), open = (await next.count()) > 0 && await next.isEnabled();
    const at = open ? to : Number(await page.locator('#dgList button.pri').getAttribute('data-dg'));
    await press(page, `#dgList button[data-dg="${at}"]`, tap); await expect.poll(async () => (await st(page)).mode).toBe('play');
    trips.push(`${at + 1}@${lv}`); console.log(`${r.tag}: ${await page.evaluate((d) => window.__game.D.dungeons[d].name, at)} at Lv ${lv}`); await fight(page); await home(page, tap, r.branch, r.cut);
  }
  throw new Error(`no end after 40 trips: ${trips.join(' ')}`);
}

const RUNS = [
  { tag: 'new', from: null, vp: VIEWPORTS.desktop, tap: false, branch: 'saint', cut: true, end: 'cut' },
  { tag: 'm1', from: 'M1', vp: VIEWPORTS.landscape, tap: true, branch: 'blood', cut: false, end: 'star' },
] as const;
for (const r of RUNS) {
  test(`${r.from ? `the ${r.from} save` : 'a new game'} → ${END_TITLE[r.end].title} (${r.branch})`, async ({ browser }) => {
    test.setTimeout(3_600_000);
    const { ctx, page } = r.tap ? await newMobilePage(browser, r.vp) : await (async () => { const c = await browser.newContext({ viewport: r.vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${r.tag} `);
    if (r.from) {
      const { storage } = JSON.parse(fs.readFileSync(`tests/fixtures/saves/${r.from}.json`, 'utf8')) as { storage: Record<string, string> };
      await page.goto('./'); await page.evaluate((a) => { localStorage.clear(); for (const k in a) localStorage.setItem(k, a[k]); }, storage);
    }
    await openGame(page); await fastFights(page); await page.evaluate(() => window.__game.seed(199));
    if (r.from) await press(page, '#tCont', r.tap);
    else {
      await press(page, '#ovTitle button[data-act="new"]', r.tap); await press(page, '#rsCards [data-new]', r.tap); await press(page, '#ovName button[data-act="nameOk"]', r.tap); await press(page, '#ovClass button[data-act="classOk"]', r.tap);
      for (let n = 0; n < 3; n++) { await expect(page.locator('#ovStory')).toHaveClass(/show/); await press(page, '#ovStory', r.tap); }
    }
    await story(page, ctx, r.tap, r);
    const s = await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('ember-trial-roster')!); return o.slots[o.last]; }); // as it was stored
    expect([s.finished, s.over, s.endings, s.branch, s.flags.invitation, s.flags.awakened, s.well.open]).toEqual([true, true, [r.end], r.branch, r.cut ? 'cut' : 'kept', true, true]);
    expect(errors).toEqual([]); await ctx.close();
  });
}

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// The M5 run (SPEC M5 验收 e2e M5 刷图): from the 已通关 save fixture (tests/fixtures/ch2end.json: beat, Lv40, twelve lit,
// awakened, the Lv40 rares worn, chapter 2's five dungeons cleared on 普通 and none on 冒险; the branch set per screen),
// loaded the way a player would (the roster in storage, 继续 on the title); each M5 task adds the next leg with the real
// buttons. Legs so far:
// 1. 难度 (BACKLOG 127): 出发 → the select screen shows the 难度 tabs; on 冒险 星阶 can be picked, on 王者 it says
//    先用冒险打通。 → 冒险 星阶 (the auto-fighter; the HUD says 冒险) → the result's first sentence has （冒险） → back in
//    落星镇, 出发 → on 王者 星阶 can be picked now.
// 2. 史诗保底 (BACKLOG 129): `__game.pity({ king: 3 })` → the line under the tabs says 史诗保底：下一趟必出 → 王者 星阶 (the
//    auto-fighter, god mode so a fall cannot end the leg early) → the boss's first piece is a 史诗 of this branch,
//    stats().epics counts it as the 保底's, `pity.king` is back to 0 and the line says 还差 3 趟.
// 3. 掉落演出 (BACKLOG 130): in that 王者 run the 史诗 lands with its gold pillar and the game slowed (shot of that frame);
//    the result's 史诗 row has the gold frame and star.
// 4. (BACKLOG 140, the rest of SPEC M5 验收 e2e) in that slow-down real arrow keys still walk the hero and stats().maxLock
//    does not grow; the boss dropped 3 pieces → 落星镇: the real equipment panel wears that 史诗; `__game.give` this
//    branch's 防具套 5 pieces and 首饰套 3, worn with real taps; the info says （5/5） and （3/3） with every count lit → the
//    糖摊's first line is shop.set, the forge's 强化 tab's is forge.epic → 王者 星阶 again (the auto-fighter): stats().gear
//    shows the 史诗's effect, the 防具套's 5-piece one and the 首饰套's 3-piece one each went off → back to 落星镇.
// 5. (BACKLOG 142, SPEC M5.5 1b) the 史诗 lands at 0.2×: on the held frame the whole screen flashes, a ring spreads on the
//    floor and the banner / merged numbers / 升级 are at 0.3 (shot), and a shot just after the 0.3 s; every result says the
//    史诗保底 line under the loot when the run dropped no 史诗 (the 保底 run, which did, says none).
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const STAIRS = 8;
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
// each branch's own sets (SPEC M5 验收: 这一派的防具套 5 件、首饰套 3 件)
const SETS = { saint: ['academy', 'whiteCrown'], blood: ['bloodOath', 'wolfFang'], rune: ['gravekeeper', 'swordTomb'] } as const;

const st = (page: Page) => page.evaluate(() => window.__game.state());
/** BACKLOG 142: the result's 史诗保底 line — this run's difficulty's runs left when it dropped no 史诗 (星阶 can drop one), else none. */
async function checkPityLine(page: Page): Promise<void> {
  const r = await page.evaluate(() => { const G = window.__game, d = G.state().diff as 'normal'; return { drops: G.stats().epics.drops as number, left: Math.max(0, G.D.difficulty[d].pity - G.save.pity[d]) }; });
  if (r.drops > 0) await expect(page.locator('#rPity')).toBeHidden();
  else await expect(page.locator('#rPity')).toHaveText(r.left ? `史诗保底：还差 ${r.left} 趟` : '史诗保底：下一趟必出');
}

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: string, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

const stairs = (page: Page) => page.locator(`#dgList button[data-dg="${STAIRS}"]`);
const tab = (page: Page, d: string) => page.locator(`#dgTabs button[data-diff="${d}"]`);

// SPEC M5 验收: desktop 剑圣, landscape 血刃, portrait 灵阵师 (the other way round from M4)
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'blood'], ['p', VIEWPORTS.portrait, true, 'rune']] as const) {
  test(`${tag}: M5 from the 已通关 save — 难度 tabs, 冒险 星阶, 王者 opens (${branch})`, async ({ browser }) => {
    test.setTimeout(2_500_000); // three 星阶 runs (冒险, 王者 for the 保底, 王者 in the new gear), each polled up to 780 s
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);
    const s0 = await st(page);
    expect(s0.beat).toBe(true);
    expect(s0.diffOpen).toEqual(Array(10).fill('adventure'));

    // 1. the select screen: the 难度 row, 普通 picked; 冒险: 星阶 open; 王者: 星阶 says 先用冒险打通。
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await expect(page.locator('#dgDiff')).toBeVisible();
    await expect(page.locator('#dgDiffT')).toHaveText('难度');
    await expect(page.locator('#dgTabs button')).toHaveText(['普通', '冒险', '王者']);
    await expect(tab(page, 'normal')).toHaveClass(/on/);
    await press(page, '#dgTabs button[data-diff="king"]', mobile);
    await expect(tab(page, 'king')).toHaveClass(/on/);
    await expect(stairs(page)).toBeDisabled();
    await expect(stairs(page)).toHaveAttribute('data-lock', '先用冒险打通。');
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_king_locked.png` });
    await press(page, '#dgTabs button[data-diff="adventure"]', mobile);
    await expect(tab(page, 'adventure')).toHaveClass(/on/);
    await expect(stairs(page)).toBeEnabled();
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_tabs.png` });
    expect(await page.evaluate(() => window.__game.save.diff.cur)).toBe('adventure'); // kept for next time

    // 2. 冒险 星阶 with the auto-fighter: the HUD says 冒险, the monsters are 2 levels up
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).diff).toBe('adventure');
    await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
    await expect.poll(async () => (await st(page)).monsters.length, { timeout: 30_000 }).toBeGreaterThan(0);
    const mon = (await st(page)).monsters[0], base = await page.evaluate(() => window.__game.D.dungeons[8].lv);
    expect(mon.lv).toBeGreaterThanOrEqual(base + 2);
    await page.screenshot({ path: `${SHOTS}/${tag}_127_hud.png` });
    await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    await expect(page.locator('#rLine')).toContainText('星阶（冒险）');
    await checkPityLine(page);
    await page.screenshot({ path: `${SHOTS}/${tag}_127_result.png` });
    expect((await page.evaluate(() => window.__game.save.diff.won))[STAIRS]).toBe(1);

    // 3. back in 落星镇, 出发: on 王者 星阶 can be picked now (the tab is still 冒险 from last time)
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await expect(tab(page, 'adventure')).toHaveClass(/on/);
    await press(page, '#dgTabs button[data-diff="king"]', mobile);
    await expect(stairs(page)).toBeEnabled();
    await expect(page.locator(`#dgList button[data-dg="${STAIRS + 1}"]`)).toHaveAttribute('data-lock', '先用冒险打通。');
    expect((await st(page)).diffOpen[STAIRS]).toBe('king');
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_king_open.png` });

    // 4. (leg 2, BACKLOG 129) 史诗保底: the count at 3 on 王者 → the line says the next run gives one → 王者 星阶 → a 史诗 from the boss
    await expect(page.locator('#dgPity')).toBeVisible();
    await page.evaluate(() => { window.__game.pity({ king: 3 }); window.__game.diff('king'); });
    await expect(page.locator('#dgPity')).toHaveText('史诗保底：下一趟必出');
    await page.locator('#dgPity').scrollIntoViewIfNeeded(); // the phones' list scrolls: show the line in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_129_pity_due.png` });
    const bag0 = (await page.evaluate(() => window.__game.save.bag.length));
    const slow0 = (await st(page)).slowmo.n; // slow-downs so far this page (an earlier run may have dropped a 史诗 by luck)
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).diff).toBe('king');
    // leg 3 (BACKLOG 130): the frame the 史诗 lands in is held (the game frozen the step its slow-down starts) for the shot
    await page.evaluate(() => { window.__game.holdEpic(); });
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    await expect.poll(async () => { const s = await st(page), fz = await page.evaluate(() => window.__game.game.frozen as boolean); return (s.slowmo.n > slow0 && fz) || s.mode !== 'play'; }, { timeout: 780_000, intervals: [500] }).toBe(true);
    const sm = await st(page);
    expect(sm.slowmo.n, 'a 史诗 landed and slowed the game, once').toBe(slow0 + 1);
    expect(sm.slowmo.scale).toBe(0.2); // M5.5 (BACKLOG 142): 0.3 → 0.2
    expect(sm.pillars.some((p: { tier: number }) => p.tier === 4), 'its gold pillar stands').toBe(true);
    expect(sm.epicShow.rings, 'the ring spreads (one per 史诗 landed: the 王者 boss can drop two) (BACKLOG 142)').toBeGreaterThanOrEqual(1);
    expect(sm.epicShow.yieldA, 'the words step back').toBe(0.3);
    expect(sm.guard.flash, 'the whole screen flashes').toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_142_landing.png` });
    // leg 4 (BACKLOG 140): in the slow-down real arrow keys still walk the hero, and the longest lock does not grow
    const lock0 = (await page.evaluate(() => window.__game.stats())).maxLock;
    await page.evaluate(() => {
      const G = window.__game, w = window as unknown as { __slowWalk: number; __slowFree: number }, x0 = G.hero.x as number; G.auto(false); w.__slowWalk = 0; w.__slowFree = 0;
      const look = () => {
        const s = G.state(), on = s.slowmo.left > 0 && !G.game.frozen;
        if (on && ['idle', 'walk', 'run'].includes(G.hero.state) && G.hero.z <= 0 && !G.game.absorb?.on) w.__slowFree++; // frames the hero stood free to walk (a move, guard or the star core's absorb it was in when the 史诗 landed has to end first)
        if (on && Math.abs(G.hero.x - x0) > 1) w.__slowWalk = Math.abs(G.hero.x - x0);
        if (s.slowmo.left > 0 || G.game.frozen) requestAnimationFrame(look);
      };
      look();
    });
    const toPillar = await page.evaluate(() => { const G = window.__game, p = G.state().pillars.find((q: { tier: number }) => q.tier === 4); return p && p.x < G.hero.x ? 'ArrowLeft' : 'ArrowRight'; });
    await page.keyboard.down(toPillar);
    // BACKLOG 142: the landing ring half spread (frozen there for the shot, then on)
    await page.evaluate(() => { window.__game.holdRing(0.5); window.__game.game.frozen = false; });
    await expect.poll(() => page.evaluate(() => window.__game.game.frozen as boolean), { timeout: 5000, intervals: [20] }).toBe(true);
    expect((await st(page)).epicShow.rings, 'the ring is still spreading').toBeGreaterThanOrEqual(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_142_ring.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await expect.poll(async () => (await st(page)).slowmo.left, { timeout: 5000, intervals: [20] }).toBe(0);
    await page.keyboard.up(toPillar);
    await page.screenshot({ path: `${SHOTS}/${tag}_142_after.png` }); // 0.3 s on: the pillar stands, the words coming back
    // the slow-down is 0.3 s of real time (0.09 s of game time): the hero still in a move from before the 史诗 landed cannot walk
    // in it, and that says nothing about the slow-down (dropShow.test covers that case); a hero standing free for a few frames must walk
    const slow = await page.evaluate(() => { const w = window as unknown as { __slowWalk: number; __slowFree: number }; return { walk: w.__slowWalk, free: w.__slowFree }; });
    if (slow.free >= 4) expect(slow.walk, `the hero walked in the slow-down (${JSON.stringify(slow)})`).toBeGreaterThan(1);
    else test.info().annotations.push({ type: 'slow-walk', description: `the hero was in a move all through the slow-down (${JSON.stringify(slow)})` });
    expect((await page.evaluate(() => window.__game.stats())).maxLock, 'the slow-down locks nothing').toBe(lock0);
    await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
    await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    const ep = await page.evaluate(() => window.__game.stats().epics);
    expect(ep.boss, 'the 王者 boss drops 3 pieces').toBe(3);
    expect(ep.pity).toBe(1);
    expect(ep.drops).toBeGreaterThanOrEqual(1);
    expect((await st(page)).pity.king).toBe(0);
    const got = await page.evaluate((n) => { const G = window.__game; return G.save.bag.slice(n).map((b: { id: number }) => G.D.equipment[b.id] as { tier: number; branch?: string }).filter((q: { tier: number }) => q.tier === 4).map((q: { branch?: string }) => q.branch ?? ''); }, bag0);
    expect(got.length).toBeGreaterThanOrEqual(1);
    for (const b of got) expect(['', branch]).toContain(b); // a branch's own only for this branch
    await page.screenshot({ path: `${SHOTS}/${tag}_129_result.png` });
    // the result marks the 史诗 row (gold frame and star), 神器 rows in pink (BACKLOG 130)
    await expect(page.locator('#rLoot li.epic').first()).toBeVisible();
    expect(await page.locator('#rLoot li.epic').count()).toBe(got.length);
    await page.locator('#rLoot li.epic').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_130_result.png` });
    await expect(page.locator('#rPity'), 'a 史诗 dropped: no 史诗保底 line').toBeHidden();
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#dgPity')).toHaveText('史诗保底：还差 3 趟');
    await press(page, '#ovSelect button[data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 5. (leg 4) the equipment panel: wear the 史诗 that dropped with real taps; then this branch's two sets
    const epic = await page.evaluate((n) => { const G = window.__game; const i = G.save.bag.findIndex((b: { id: number }, j: number) => j >= n && G.D.equipment[b.id].tier === 4); return { i, name: G.D.equipment[G.save.bag[i].id].name as string }; }, bag0);
    const [armor, acc] = SETS[branch];
    const sets = await page.evaluate(([a, c]) => {
      const G = window.__game, E = G.D.equipment as { name: string; set?: string }[];
      const one = (id: string) => ({ name: G.D.sets[id].name as string, ix: E.filter((q) => q.set === id).map((q) => G.give(q.name) as number) });
      return { armor: one(a), acc: one(c) };
    }, [armor, acc] as const);
    expect(sets.armor.ix).toHaveLength(5);
    expect(sets.acc.ix).toHaveLength(3);
    await page.evaluate(() => window.__game.goto('town')); // the town panel picks up the new pieces
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="equip"]', mobile);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await wearFromBag(page, epic.i, mobile);
    for (const i of [...sets.armor.ix, ...sets.acc.ix]) await wearFromBag(page, i, mobile);
    expect((await st(page)).sets).toEqual({ [armor]: { n: 5, on: 5 }, [acc]: { n: 3, on: 3 } });
    for (const [s, n] of [[sets.armor, 5], [sets.acc, 3]] as const) {
      await press(page, `#eqBag button[data-bag="${s.ix[0]}"]`, mobile);
      const fx = page.locator('#eqDetail .gearFx');
      await expect(fx.locator('div').first()).toHaveText(`套装：${s.name}（${n}/${n}）`);
      await expect(fx.locator('div')).toHaveCount(n === 5 ? 4 : 3); // the head line and every count's line
      await expect(fx.locator('div.dim')).toHaveCount(0); // all lit
      await page.screenshot({ path: `${SHOTS}/${tag}_140_set${n}.png` });
    }
    await press(page, `#eqBag button[data-bag="${epic.i}"]`, mobile);
    await expect(page.locator('#eqDetail .gearFx')).toContainText('特效：');
    await page.screenshot({ path: `${SHOTS}/${tag}_140_epic.png` });
    await press(page, '#ovEquip button[data-act="panelBack"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 6. the 糖摊's first line is shop.set, the forge's 强化 tab's is forge.epic
    const say = { shop: LINES['shop.set'][1], forge: LINES['forge.epic'][1] };
    await press(page, '#bShop', mobile);
    await expect(page.locator('#ovShop')).toHaveClass(/show/);
    await expect(page.locator('#shLine')).toHaveText(say.shop);
    await press(page, '#ovShop button[data-act="town"]', mobile);
    await press(page, '#bForgePanel', mobile);
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    await expect(page.locator('#fLine')).toHaveText(say.forge);
    await page.screenshot({ path: `${SHOTS}/${tag}_140_forge.png` });
    await press(page, '#ovForge button[data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 7. 王者 星阶 again in the new gear (the auto-fighter): the 史诗, the 防具套's 5 pieces and the 首饰套's 3 each went off
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await press(page, '#dgTabs button[data-diff="king"]', mobile);
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).diff).toBe('king');
    expect((await st(page)).worn.weapon).toBe(epic.i);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });
    let gear = await page.evaluate(() => window.__game.stats().gear) as Record<string, { n: number }>;
    // Until BACKLOG 145 (饿狼 grabs the boss as two): the auto-fighter often finds no two enemies in reach for 饿狼 in a whole
    // 王者 星阶, so when the 保底 gave 饿狼 and it did not go off, play the run once more with the real buttons (QUESTIONS Q145).
    if (epic.name === '饿狼' && !(gear[epic.name]?.n)) {
      test.info().annotations.push({ type: 'hungry-wolf', description: `饿狼 did not go off in one run (${JSON.stringify(gear)}): once more` });
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await press(page, '#ovTown button[data-act="depart"]', mobile);
      await press(page, '#dgTabs button[data-diff="king"]', mobile);
      await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
      await expect.poll(async () => (await st(page)).mode).toBe('play');
      await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
      await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });
      const more = await page.evaluate(() => window.__game.stats().gear) as Record<string, { n: number }>;
      for (const k of new Set([...Object.keys(gear), ...Object.keys(more)])) gear = { ...gear, [k]: { n: (gear[k]?.n ?? 0) + (more[k]?.n ?? 0) } }; // both runs together
    }
    for (const k of [epic.name, `${sets.armor.name}（5 件）`, `${sets.acc.name}（3 件）`]) expect(gear[k]?.n ?? 0, `${k} went off (${JSON.stringify(gear)})`).toBeGreaterThanOrEqual(1);
    await checkPityLine(page);
    await page.screenshot({ path: `${SHOTS}/${tag}_140_result.png` });
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

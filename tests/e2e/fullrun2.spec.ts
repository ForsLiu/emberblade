import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { lakeByHand } from './lakeHand';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// The chapter 2 run (BACKLOG 107 onward; the chapter 1 run stays in fullrun.spec.ts): from the 第一章结尾 save fixture
// (tests/fixtures/ch1end.json: five first clears, Lv20, eight lit, Lv20 rares worn, a master), loaded the way a player
// would (the roster in storage, 继续 on the title), each task adds the next leg with the real buttons. Legs so far:
// 1. 王道关 (BACKLOG 107): 出发 → 王道关; the auto-fighter clears it; at 雷纳德's outstretched hand the desktop and
//    portrait runs hold back, the landscape run strikes on; the first clear teaches this branch's Lv20 skill; once he
//    falls the auto-fighter stops and real arrow keys walk the hero past him (d6.waited / d6.struck) into the door; the result's real button goes back to 落星镇 and 皮普 points to 星塔.
// 2. 星塔 (BACKLOG 109): below Lv25, 王道关 once more by the real buttons; then 星塔: the auto-fighter lights 艾米 and
//    interrupts 倒转; the first clear teaches this branch's Lv25 skill; back in 落星镇 艾米 stands at the guild door, 玛格 is away (town.d7).
// 3. 审判庭地牢 (BACKLOG 111): below Lv30, 星塔 once more by the real buttons; then 审判庭地牢: in the chapel (room 3) the
//    auto-fighter is off; the desktop run walks up to the king with real arrow keys and lights him with three real attack
//    presses, the portrait run walks past him with real arrow keys, the landscape run lets the auto-fighter knock on him; in the
//    boss room the walking auto-fighter breaks 处刑斩 from behind, which lets 玛格 go; the first clear teaches this branch's Lv30
//    skill; back in 落星镇 玛格 is back under the beacon and the king (when lit) sits on the bench by it.
// 4. 镜湖 (BACKLOG 113): below Lv35, 审判庭地牢 once more by the real buttons; then the real 镜湖 button: real keys strike
//    奥娜, catch her light with a 完美格挡 and press the 觉醒技 (tests/e2e/lakeHand.ts); out on the right to 落星镇 (town.awake).
// 5. 星阶 (BACKLOG 118): the real buttons; the bot waits for 赛琳娜's interrupts and lights her (d9.guard, d9.lit, d9.reply,
//    rescued.selene, no star core, maxLock 0); back in 落星镇 she stands at the gate, her dragon asleep at her feet (town.d9).
// 6. 观星台 (BACKLOG 119): the real buttons; the auto-fighter clears it; at 奥古斯丁's questions the desktop run waits
//    through all three, the landscape run strikes at the second, the portrait run at every one (augustine_heard 3, 2, 0);
//    once he falls the auto-fighter stops and real arrow keys walk the hero onto the 摘星杖 (d10.take); 第二章结尾 one line
//    per real click, the credits, the real button back to the title, 继续 → 落星镇 says town.done (beat, cleared 10).
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
// SPEC M4 验收: desktop 灵阵师, landscape 剑圣, portrait 血刃 (the other way round from M3.6)
const SKILL = { blood: 'bloodRush', rune: 'requiem', saint: 'rift' } as const;
const SKILL2 = { blood: 'bloodLink', rune: 'deathKnight', saint: 'flurry' } as const; // 星塔 (BACKLOG 109)
const SKILL3 = { blood: 'guillotine', rune: 'plagueCircle', saint: 'wheel' } as const; // 审判庭地牢 (BACKLOG 111)
const AWAKE = { blood: 'bloodStar', rune: 'commander', saint: 'swordField' } as const; // 镜湖 (BACKLOG 113)
const MAX_LOCK = 3;

const st = (page: Page) => page.evaluate(() => window.__game.state());

/** One trip's numbers (BACKLOG 121): where, the levels gained on it, the longest lock, the 觉醒 opens and 解放. */
interface Leg { where: string; lvUps: number; maxLock: number; opens: number; releases: number }
/** Reads this trip's stats (at its result, or after the lake / the staff) and checks its maxLock (镜湖 ≤ 8, the rest ≤ 3). */
async function leg(page: Page, legs: Leg[], where: string, max = MAX_LOCK): Promise<Leg> {
  const s = await page.evaluate(() => window.__game.stats());
  expect(s.maxLock, `${where}: maxLock ${s.maxLock}`).toBeLessThanOrEqual(max);
  const l = { where, lvUps: s.lvUps ?? 0, maxLock: s.maxLock, opens: s.awake.opens, releases: s.awake.releases };
  legs.push(l);
  return l;
}

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: keyof typeof SKILL, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await fastFights(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** Records every bubble line shown from now on (window.__lines). */
const recordLines = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __lines: string[] }; w.__lines = [];
  setInterval(() => { const k = window.__game.state().bubble?.key; if (k && w.__lines[w.__lines.length - 1] !== k) w.__lines.push(k); }, 50);
});
const lines = (page: Page) => page.evaluate(() => (window as unknown as { __lines: string[] }).__lines);

/** Which of 奥古斯丁's three questions each screen waits through (SPEC M4 验收: 电脑三问都等、横屏第二问时打、竖屏一问也不等). */
const WAITS = { d: [true, true, true], l: [true, false, true], p: [false, false, false] } as const;

for (const [tag, vp, mobile, branch, strike] of [['d', VIEWPORTS.desktop, false, 'rune', false], ['l', VIEWPORTS.landscape, true, 'saint', true], ['p', VIEWPORTS.portrait, true, 'blood', false]] as const) {
  test(`${tag}: chapter 2 from the 第一章结尾 save — 王道关, 星塔, 审判庭地牢, 镜湖, 星阶, 观星台 (${branch}, ${strike ? 'strikes' : 'holds back at'} the hand)`, async ({ browser }) => {
    // BACKLOG 120: chapter 2 is 45–90 min for a player now (SPEC M4 验收·平衡): the auto-fighter needs about 20–25 min of
    // game time for it, played in real time here (was about 13), and each dungeon up to 5 min
    test.setTimeout(2_100_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.ch2');
    await recordLines(page);
    const lv0 = await page.evaluate(() => window.__game.save.lv), legs: Leg[] = [];

    // 1. 王道关 by the real buttons; the auto-fighter plays it to the result
    await departTo(page, 5, mobile);
    expect((await st(page)).dungeon).toBe(5);
    await page.evaluate((s) => {
      const G = window.__game; G.auto(true, { style: 'fast', story: s });
      // his outstretched hand and what the bot does at it play at speed 1 (BACKLOG 161)
      const check = () => { if (G.game.boss?.state === 'pause') G.speed(1); else requestAnimationFrame(check); };
      check();
    }, !strike);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 480_000, intervals: [100] }).toBe('pause');
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_hand.png` });
    // he falls: the auto-fighter stops at once; once he stands again the hero walks past him with real arrow keys
    await page.evaluate(() => new Promise<void>((done) => {
      const G = window.__game, check = () => { if (G.game.boss?.dead) { G.auto(false); done(); } else requestAnimationFrame(check); };
      check();
    }));
    await expect.poll(() => page.evaluate(() => { const G = window.__game; return G.game.boss?.end === 'stay' && !G.game.absorb; }), { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(500);
    const pass = strike ? 'd6.struck' : 'd6.waited';
    if (await page.evaluate(() => window.__game.hero.x > window.__game.game.boss.x)) {
      // already on the door side: back past him first
      await page.keyboard.down('ArrowLeft');
      await expect.poll(() => lines(page), { timeout: 15_000 }).toContain(pass);
      await page.keyboard.up('ArrowLeft');
    }
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await st(page)).mode, { timeout: 30_000, intervals: [200] }).toBe('result');
    await page.keyboard.up('ArrowRight');
    await fastFights(page);
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_king_result.png` });

    const s = await page.evaluate(() => window.__game.stats()), save = await page.evaluate(() => window.__game.save);
    expect(save.cleared).toBe(6);
    expect(save.flags.reynard_waited).toBe(!strike);
    expect((s.learned as { k: string }[]).map((l) => l.k)).toContain(SKILL[branch]);
    await leg(page, legs, '王道关');
    const said = await lines(page);
    for (const k of ['d6.block', 'd6.reply', 'd6.hand', 'd6.lose', strike ? 'd6.struck' : 'd6.waited']) expect(said, k).toContain(k);
    expect(said).not.toContain(strike ? 'd6.waited' : 'd6.struck');

    await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d6');

    // 2. 星塔 (BACKLOG 109): Lv25 first; if not there yet, 王道关 again with the real buttons (once at most)
    if ((await page.evaluate(() => window.__game.save.lv)) < 25) {
      await departTo(page, 5, mobile);
      await page.evaluate(() => window.__game.auto(true, { style: 'fast', story: true }));
      await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => window.__game.auto(false));
      await leg(page, legs, 'replay');
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect(await page.evaluate(() => window.__game.save.lv)).toBeGreaterThanOrEqual(25);
    await departTo(page, 6, mobile);
    expect((await st(page)).dungeon).toBe(6);
    // every run lights 艾米 (the bot knocks on grey statues) and interrupts 倒转 when it can
    await page.evaluate(() => window.__game.auto(true, { style: 'fast', story: true }));
    await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_tower_result.png` });
    const s2 = await page.evaluate(() => window.__game.stats()), save2 = await page.evaluate(() => window.__game.save);
    expect(save2.cleared).toBe(7);
    expect(save2.flags.rescued.amy).toBe(true);
    expect((s2.learned as { k: string }[]).map((l) => l.k)).toContain(SKILL2[branch]);
    await leg(page, legs, '星塔');
    const said2 = await lines(page);
    for (const k of ['d7.amy', 'd7.engine', 'd7.yield', 'd7.reply']) expect(said2, k).toContain(k);
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d7');
    const folk = ((await st(page)).town?.people ?? []).map((p: { id: string }) => p.id);
    expect(folk).toContain('amy'); expect(folk).not.toContain('mag');
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_tower_town.png` });

    // 3. 审判庭地牢 (BACKLOG 111): Lv30 first; if not there yet, 星塔 again with the real buttons (once at most)
    if ((await page.evaluate(() => window.__game.save.lv)) < 30) {
      await departTo(page, 6, mobile);
      await page.evaluate(() => window.__game.auto(true, { style: 'fast', story: true }));
      await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => window.__game.auto(false));
      await leg(page, legs, 'replay');
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect(await page.evaluate(() => window.__game.save.lv)).toBeGreaterThanOrEqual(30);
    await departTo(page, 7, mobile);
    expect((await st(page)).dungeon).toBe(7);
    const lightKing = tag !== 'p', byHand = tag === 'd';
    // the auto-fighter clears the two rooms of monsters; it stops at the chapel's door (the desktop and portrait runs walk the chapel themselves)
    await page.evaluate((s) => window.__game.auto(true, { style: 'fast', story: s }), lightKing);
    if (byHand || !lightKing) {
      await page.evaluate(() => new Promise<void>((done) => {
        const G = window.__game, check = () => { if (G.game.room === 2) { G.auto(false); done(); } else requestAnimationFrame(check); };
        check();
      }));
      // the chapel: the door is open from the start; no bubble, nothing pointing at him
      expect(await page.evaluate(() => window.__game.game.doorOpen)).toBe(true);
      await page.waitForTimeout(1500);
      expect((await st(page)).bubble).toBeNull();
      await page.screenshot({ path: `${SHOTS}/${tag}_full2_chapel.png` });
      if (byHand) {
        // walk up to him with real arrow keys and strike three times with the real attack key
        const k = await page.evaluate(() => { const e = window.__game.ents.find((m: { kind: string; prop?: { who: string } }) => m.kind === 'prop' && m.prop?.who === 'king'); return { x: e.x as number, y: e.y as number }; });
        await walkTo(page, k.x - 26, k.y, 4);
        for (let i = 0; i < 6 && !(await page.evaluate(() => !!window.__game.save.flags.rescued.king)); i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(450); }
        expect(await page.evaluate(() => !!window.__game.save.flags.rescued.king)).toBe(true);
        await expect.poll(() => lines(page), { timeout: 10_000 }).toContain('d8.sorry');
        await page.screenshot({ path: `${SHOTS}/${tag}_full2_king_lit.png` });
      }
      // on through the open door with real arrow keys
      await page.keyboard.down('ArrowRight');
      await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 30_000 }).toBe(3);
      await page.keyboard.up('ArrowRight');
    }
    // the boss room: the walking bot (SPEC M4 自动战斗: it goes round behind him and breaks 处刑斩; the fast one, with this
    // gear, often beat him before he swung it once)
    await page.evaluate(() => new Promise<void>((done) => {
      const G = window.__game, check = () => { if (G.game.room === 3) { G.auto(true, { style: 'walk', story: true }); done(); } else requestAnimationFrame(check); };
      check();
    }));
    await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_crypt_result.png` });
    const s3 = await page.evaluate(() => window.__game.stats()), save3 = await page.evaluate(() => window.__game.save);
    expect(save3.cleared).toBe(8);
    expect(save3.flags.rescued.mag).toBe(true);
    expect(!!save3.flags.rescued.king).toBe(lightKing);
    expect((s3.learned as { k: string }[]).map((l) => l.k)).toContain(SKILL3[branch]);
    await leg(page, legs, '审判庭地牢');
    const said3 = await lines(page);
    for (const k of ['d8.rule', 'd8.mag', 'd8.yield', ...(lightKing ? ['d8.king', 'd8.sorry'] : [])]) expect(said3, k).toContain(k);
    if (!lightKing) expect(said3).not.toContain('d8.king');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const lv3 = await page.evaluate(() => window.__game.save.lv);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe(lv3 >= 35 ? 'town.d8' : 'town.d8Lv');
    const folk3 = ((await st(page)).town?.people ?? []).map((p: { id: string }) => p.id);
    expect(folk3).toContain('mag'); expect(folk3.includes('king')).toBe(lightKing);
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_crypt_town.png` });

    // 4. 镜湖 (BACKLOG 113): Lv35 first; if not there yet, 审判庭地牢 again with the real buttons (once at most)
    if (lv3 < 35) {
      await expect(page.locator('#bLake')).toBeDisabled();
      await departTo(page, 7, mobile);
      // the portrait run never lights the king, the replay through the chapel included (story-free there)
      await page.evaluate((s) => window.__game.auto(true, { style: 'fast', story: s }), lightKing);
      await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => window.__game.auto(false));
      await leg(page, legs, 'replay');
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect(await page.evaluate(() => window.__game.save.lv)).toBeGreaterThanOrEqual(35);
    await press(page, '#bLake', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().lake?.phase ?? null)).toBe('fight');
    await lakeByHand(page, `${tag}_full2`, mobile, false);
    const s4 = await page.evaluate(() => window.__game.stats()), save4 = await page.evaluate(() => window.__game.save);
    expect(save4.flags.awakened).toBe(true);
    expect(s4.guard.perfect).toBeGreaterThanOrEqual(1);
    await leg(page, legs, '镜湖', 8);
    expect(await page.evaluate(() => window.__game.bar())).toEqual(expect.arrayContaining(['guard', AWAKE[branch]]));
    await expect(page.locator('#bLake')).toBeHidden();
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.awake');

    // 5. 星阶 (BACKLOG 118): awakened, the real buttons; the bot waits for each interrupt and lights 赛琳娜 (no star core)
    await departTo(page, 8, mobile);
    expect((await st(page)).dungeon).toBe(8);
    await page.evaluate(() => window.__game.auto(true, { style: 'fast', story: true }));
    await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_stairs_result.png` });
    const s5 = await page.evaluate(() => window.__game.stats()), save5 = await page.evaluate(() => window.__game.save);
    expect(save5.cleared).toBe(9);
    expect(save5.flags.rescued.selene).toBe(true);
    expect(s5.maxLock, `星阶 maxLock ${s5.maxLock}`).toBe(0);
    // SPEC M4 验收: 星阶 and 观星台 each opened the state and let it loose at least once
    const l5 = await leg(page, legs, '星阶');
    expect([l5.opens, l5.releases].map((n) => n >= 1), `星阶 觉醒 ${l5.opens} / 解放 ${l5.releases}`).toEqual([true, true]);
    const said5 = await lines(page);
    for (const k of ['d9.guard', 'd9.lit', 'd9.reply']) expect(said5, k).toContain(k);
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d9');
    expect(((await st(page)).town?.people ?? []).map((p: { id: string }) => p.id)).toContain('selene');
    expect((await st(page)).town?.dragon).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_stairs_town.png` });

    // 6. 观星台 (BACKLOG 119): Lv38 first; if not there yet, 星阶 again with the real buttons (once at most)
    if ((await page.evaluate(() => window.__game.save.lv)) < 38) {
      await departTo(page, 8, mobile);
      await page.evaluate(() => window.__game.auto(true, { style: 'fast', story: true }));
      await expect.poll(async () => (await st(page)).mode, { timeout: 600_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => window.__game.auto(false));
      await leg(page, legs, 'replay');
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect(await page.evaluate(() => window.__game.save.lv)).toBeGreaterThanOrEqual(38);
    // the auto-fighter; whether it holds back at each question is set as each one comes
    await departTo(page, 9, mobile);
    expect((await st(page)).dungeon).toBe(9);
    await page.evaluate((w) => {
      const G = window.__game; G.holdStaff(); G.auto(true, { style: 'fast', story: true, asks: [...w] }); // the game stops the step the staff drops (BACKLOG 140: a hero still sliding took it before the keys did)
      const check = () => { const b = G.game.boss; if (b?.bid === 'augustine' && b.dead) { G.auto(false); return; } requestAnimationFrame(check); };
      check();
    }, WAITS[tag]);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.end ?? ''), { timeout: 600_000, intervals: [500] }).toBe('gave');
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_obs_staff.png` });
    // real arrow keys onto the staff (standing on it as it drops takes nothing: the hero has to step onto it)
    await expect.poll(() => page.evaluate(() => window.__game.game.frozen && window.__game.ents.some((e: { prop?: { kind: string } }) => e.prop?.kind === 'staff')), { timeout: 5000 }).toBe(true);
    const sx = await page.evaluate(() => window.__game.ents.find((e: { prop?: { kind: string } }) => e.prop?.kind === 'staff').x as number);
    const key = sx > (await page.evaluate(() => window.__game.hero.x)) ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.down(key);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await expect.poll(() => page.evaluate(() => window.__game.game.staff), { timeout: 20_000, intervals: [50] }).toBe('taken');
    await page.keyboard.up(key);
    const s6 = await page.evaluate(() => window.__game.stats());
    expect(s6.maxLock, `观星台 maxLock ${s6.maxLock}`).toBe(0);
    const heard = WAITS[tag].filter(Boolean).length;
    const said6 = await lines(page);
    // the fixture kept the invitation: d10.kept
    for (const k of [`d10.${FIXTURE.flags.invitation}`, 'd10.look', 'd10.q1', 'd10.q2', 'd10.q3', heard === 3 ? 'd10.give3' : heard === 0 ? 'd10.give0' : 'd10.give']) expect(said6, k).toContain(k);
    await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 });
    expect(await page.evaluate(() => window.__game.state().bubble?.key ?? null)).toBeNull();
    expect(await lines(page)).toContain('d10.take');
    // the first clear's exp is in once the take line is over
    const l6 = await leg(page, legs, '观星台');
    expect([l6.opens, l6.releases].map((n) => n >= 1), `观星台 觉醒 ${l6.opens} / 解放 ${l6.releases}`).toEqual([true, true]);
    for (const t of ['摘星杖在你手里。头顶就是天洞。', '第二章《冬至》· 完']) { await expect(page.locator('#sLine')).toHaveText(t); await press(page, '#ovStory', mobile); }
    await expect(page.locator('#ovCredits')).toHaveClass(/show/);
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_credits.png` });
    await press(page, '#ovCredits button[data-act="title"]', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await press(page, '#tCont', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.done');
    const save6 = await page.evaluate(() => window.__game.save);
    expect([save6.cleared, save6.beat, save6.flags.awakened, save6.flags.augustine_heard]).toEqual([10, true, true, heard]);
    expect(Object.keys(save6.flags.rescued).sort(), 'twelve lit (portrait: not the king)').toEqual(['amy', 'bruno', 'finn', 'grin', 'harold', 'hock', 'king', 'lyra', 'mag', 'selene', 'tilly', 'toby'].filter((k) => tag !== 'p' || k !== 'king'));
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_done_town.png` });
    // SPEC M4 验收 at the end: the three branch skills, 格挡 and the 觉醒技 learned and on the bar; the legs' levels add
    // up; Lv39–41
    const lvEnd = save6.lv;
    console.log(`${tag} legs: ${JSON.stringify(legs)}`);
    expect(legs.reduce((n, l) => n + l.lvUps, 0), JSON.stringify(legs.map((l) => [l.where, l.lvUps]))).toBe(lvEnd - lv0);
    expect(lvEnd).toBeGreaterThanOrEqual(39); expect(lvEnd).toBeLessThanOrEqual(41);
    const want = [SKILL[branch], SKILL2[branch], SKILL3[branch], 'guard', AWAKE[branch]];
    expect((await st(page)).known, 'learned').toEqual(expect.arrayContaining(want));
    expect(await page.evaluate(() => window.__game.bar())).toEqual(expect.arrayContaining(want));
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

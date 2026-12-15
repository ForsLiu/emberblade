import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 41: 修炼场 (dev mode; since BACKLOG 79 anyone in the test stage). ?dojo does nothing without ?dev; with
// ?dev (or the test stage) the button is in both. Inside: change the weapon, enhance to +12, hit the post, leave — the save
// in localStorage is byte for byte what it was. Screens: the three post sizes, a 霸体 post's outline, the boss-size
// post's weak spot lit during its wind-up.

const SAVE_KEY = 'ember-trial-roster'; // every character's save (BACKLOG 60)
const stored = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
const dojo = (page: Page) => page.evaluate(() => window.__game.state().dojo);

/** A started game with some gold and the second weapon in the bag, saved; then 落星镇. */
async function seedSave(page: Page): Promise<void> {
  await page.evaluate(() => {
    const E = window.__game; localStorage.clear();
    Object.assign(E.save, { started: true, gold: 777, name: '阿星' });
    E.addGold(0); // writes the save
    E.goto('town');
  });
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** Shows the hero walking up to `x` and hitting with the attack key a few times (real inputs). */
async function hitPost(page: Page): Promise<void> {
  const p = (await dojo(page)).posts[0];
  await walkTo(page, p.x - 24, p.y, 6);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(140); }
  await expect.poll(() => page.evaluate(() => window.__game.game.stats.maxCombo)).toBeGreaterThan(0);
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 with ?dev or the test stage; posts, switches, gear on a copy of the save`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);

    // the test stage (BACKLOG 79, data/hero.json test): the button is on the title and in 落星镇 without ?dev;
    // ?dojo still does nothing without ?dev; with the switch off the buttons are gone again (the BACKLOG 41 behaviour)
    await openGame(page);
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toBeVisible();
    await seedSave(page);
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeVisible();
    await page.evaluate(() => { window.__game.D.hero.test = false; document.body.classList.remove('test'); });
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeHidden();
    await openGame(page, '?dojo');
    await page.waitForTimeout(300);
    expect(await dojo(page)).toBeNull();
    await expect(page.locator('#dojo')).toBeHidden();

    // with ?dev: on the title and in 落星镇
    await openGame(page, '?dev');
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toHaveText('修炼场');
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toBeVisible();
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeVisible();
    const before = await stored(page);
    expect(before).toContain('阿星');
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('town');
    await expect(page.locator('#dojo')).toBeVisible();
    expect((await dojo(page)).posts).toMatchObject([{ size: 'mob', hp: null }]);

    // the panel: folded on touch, open on desktop
    if (mobile) { await expect(page.locator('#dkBody')).toBeHidden(); await press(page, '#dkToggle', true); }
    await expect(page.locator('#dkBody')).toBeVisible();
    await expect(page.locator('#dkLeave')).toHaveText('离开');
    await expect(page.locator('#dkReset')).toHaveText('一键复位');

    // another weapon, enhanced to +12, on the copy
    const weapon = await page.evaluate(() => window.__game.D.equipment.findIndex((q: { slot: string }, i: number) => i > 0 && q.slot === 'weapon'));
    await page.selectOption('#dkGear_weapon', String(weapon));
    await page.selectOption('#dkLv', '12');
    await expect.poll(() => page.evaluate(() => window.__game.state().wlv)).toBe(12);
    expect(await page.evaluate(() => { const s = window.__game.state(); return s.bag[s.worn.weapon]; })).toBe(weapon);
    // a branch picked on the copy (BACKLOG 59: SPEC 修炼场 lists 选分支 among what leaves the save as it was)
    await page.selectOption('#dkBranch', 'saint');
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('saint');
    if (mobile) await press(page, '#dkToggle', true); // fold it to play

    await hitPost(page);
    expect(await stored(page)).toBe(before); // nothing written meanwhile

    // the three sizes side by side, one with 霸体
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkAdd', mobile); await page.selectOption('#dkSize', 'elite');
    await press(page, '#dkAdd', mobile); await page.selectOption('#dkSize', 'boss');
    await press(page, '#dkReset', mobile);
    expect((await dojo(page)).posts.map((p: { size: string }) => p.size)).toEqual(['mob', 'elite', 'boss']);
    await press(page, '#dkPosts button[data-post="2"]', mobile);
    await press(page, '#dkArmor', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().monsters.map((m: { status: string | null }) => m.status))).toEqual([null, 'armor', null]);
    if (mobile) await press(page, '#dkToggle', true);
    await page.evaluate(() => { window.__game.hero.x = 160; window.__game.game.camX = 100; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo_posts.png` });

    // the boss-size post hits back: its iron knot lights up during the wind-up
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ sel: 3, post: { hitBack: true }, hero: { inv: true } }); const p = E.state().dojo.posts[2]; E.hero.x = p.x - 55; E.hero.y = p.y; });
    // frozen late in the wind-up (arm pulled back) on a frame where the knot's flash is on
    await page.waitForFunction(() => { const E = window.__game, p = E.state().dojo.posts[2], e = E.ents.find((m: { post?: { id: number } }) => m.post?.id === 3);
      if (p.state === 'wind' && e.st > 0.45 && Math.floor(E.game.atime * 12) % 2 === 0) { E.game.frozen = true; return true; } return false; }, null, { polling: 'raf' });
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo_boss_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });

    // 离开: back in 落星镇 with the save as it was
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await dojo(page)).toBeNull();
    await expect(page.locator('#dojo')).toBeHidden();
    expect(await stored(page)).toBe(before);
    expect(await page.evaluate(() => window.__game.state().wlv)).toBe(0);

    // in again, change the gear, then 暂停 → 返回标题: the 修炼场 ends and the save is put back too (review 41)
    await page.evaluate(() => window.__game.goto('town'));
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => !!d)).toBe(true);
    await page.evaluate(() => window.__game.dojo.set({ wlv: 12 }));
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await press(page, '#ovPause button[data-act="title"]', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    expect(await dojo(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.state().wlv)).toBe(0);
    await expect(page.locator('#dojo')).toBeHidden();
    expect(await stored(page)).toBe(before);

    // ?dev&dojo goes straight in from the title; 离开 goes back to the title
    await page.goto('./?dev&dojo&learn=all');
    await page.waitForFunction(() => !!window.__game);
    await expect(page.locator('#ovTitle')).not.toHaveClass(/show/);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('title');
    expect(await page.evaluate(() => window.__game.state().skills)).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'iceCircle', 'draw', 'drain', 'fireCircle', 'slash', 'guard']); // 格挡 (BACKLOG 112); and the basic ones the levels and star cores teach (BACKLOG 85–88)
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    expect(await stored(page)).toBe(before);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 42: 伤害统计 in the panel. After a few real hits the panel shows what __game.dojo.stats() says; 计时打桩 and
// 清零 bring it to 0; the sequence bot's numbers show up too; 导出 downloads a JSON with every field.
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 damage stats, timer, clear and export`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./?dev&dojo&learn=all');
    await page.waitForFunction(() => !!window.__game?.state().dojo);
    await page.evaluate(() => window.__game.seed(42));
    const stats = () => page.evaluate(() => window.__game.dojo.stats());
    /** The panel shows the numbers of __game.dojo.stats() (total, per second, combo, biggest hit, interrupts, one row per move). */
    const panelMatches = async (): Promise<void> => {
      await expect.poll(async () => {
        const s = await stats();
        const shown = await page.evaluate(() => ['total', 'dps', 'maxCombo', 'maxHit', 'interrupts'].map((k) => document.getElementById('dkN_' + k)!.textContent));
        const rows = await page.locator('#dkMoves tbody tr').evaluateAll((trs) => trs.map((tr) => [(tr as HTMLElement).dataset.move, tr.children[1].textContent, tr.children[2].textContent]));
        const want = Object.entries(s.moves as Record<string, { hits: number; dmg: number }>).sort((a, b) => b[1].dmg - a[1].dmg).map(([k, m]) => [k, String(m.hits), String(Math.round(m.dmg))]);
        return JSON.stringify([shown, rows]) === JSON.stringify([[String(Math.round(s.total)), s.dps.toFixed(1), String(s.maxCombo), String(s.maxHit), String(s.interrupts)], want]);
      }).toBe(true);
    };

    if (mobile) await press(page, '#dkToggle', true);
    await expect(page.locator('#dkNums')).toBeVisible();
    await expect(page.locator('#dkZero')).toHaveText('清零');
    await expect(page.locator('#dkExport')).toHaveText('导出');
    await expect(page.locator('#dojo [data-timer]')).toHaveText(['10 秒', '30 秒', '60 秒']);
    if (mobile) await press(page, '#dkToggle', true); // fold it to play

    // a few real hits
    await hitPost(page);
    await page.waitForTimeout(400);
    const s1 = await stats();
    expect(s1.total).toBeGreaterThan(0); expect(s1.moves.atk1.hits).toBeGreaterThan(0); expect(s1.maxCombo).toBeGreaterThan(0);
    if (mobile) await press(page, '#dkToggle', true);
    await panelMatches();

    // 计时打桩: armed, waiting for the next hit, numbers at 0
    await press(page, '#dojo [data-timer="10"]', mobile);
    await expect(page.locator('#dojo [data-timer="10"]')).toHaveClass(/on/);
    expect(await stats()).toMatchObject({ total: 0, timer: { len: 10, state: 'armed' } });
    await panelMatches();
    await press(page, '#dkZero', mobile);
    expect(await stats()).toMatchObject({ total: 0, timer: { state: 'off' } });
    await expect(page.locator('#dojo [data-timer="10"]')).not.toHaveClass(/on/);

    // the sequence bot (real inputs) for 4 s of game time against a boss-size post
    const r = await page.evaluate(() => window.__game.dojo.run({ seq: ['atk', 'atk', 'atk', 'rise', 'arc'], seconds: 4, post: 'boss' }));
    expect(r.time).toBe(4); expect(r.timer.state).toBe('done');
    expect(r.moves.atk3.hits).toBeGreaterThan(0); expect(r.moves.rise.hits).toBeGreaterThan(0);
    expect((await page.evaluate(() => window.__game.state().dojo.posts)).map((p: { size: string }) => p.size)).toEqual(['boss']);
    await panelMatches();
    await page.locator('#dkMoves').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo_stats.png` });

    // 导出: a JSON file with the branch, gear, enhance level, time and every move
    const [dl] = await Promise.all([page.waitForEvent('download'), press(page, '#dkExport', mobile)]);
    expect(dl.suggestedFilename()).toBe('dojo-stats.json');
    const json = JSON.parse(fs.readFileSync((await dl.path())!, 'utf8'));
    expect(json).toEqual(await page.evaluate(() => window.__game.dojo.export()));
    for (const k of ['branch', 'gear', 'lv', 'time', 'total', 'dps', 'maxCombo', 'maxHit', 'interrupts', 'skipped', 'timer', 'moves']) expect(json, k).toHaveProperty(k);
    expect(Object.keys(json.gear)).toEqual(['weapon', 'top', 'bottom', 'head', 'shoes', 'gloves', 'bracelet', 'necklace', 'ring']);
    expect(json).toMatchObject({ branch: null, lv: 0, time: 4, total: r.total });
    for (const m of Object.values(json.moves as Record<string, object>)) expect(Object.keys(m).sort()).toEqual(['dmg', 'hits', 'share']);

    // 清零 after all that
    await press(page, '#dkZero', mobile);
    expect(await stats()).toMatchObject({ total: 0, moves: {}, maxCombo: 0 });
    await panelMatches();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 55: 放怪 in the panel. Put down 鲍尔 set to 反复放 炮火覆盖 (real panel controls): its floor warning shows during
// every wind-up (screenshot); beaten, it shatters, nothing drops; 离开 leaves the save byte for byte as it was.
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 放怪: a boss repeating one move, no story, save untouched`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await seedSave(page);
    const before = await stored(page);
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('town');
    await page.evaluate(() => window.__game.seed(55));
    if (mobile) await press(page, '#dkToggle', true);

    await expect(page.locator('#dojo h4', { hasText: '放怪' })).toBeVisible();
    await expect(page.locator('#dkFoeAdd')).toHaveText('放怪');
    await press(page, '#dkClear', mobile); // the posts out of the way
    await press(page, '#dk_inv', mobile);
    await page.selectOption('#dkFoeKind', 'baul');
    await expect(page.locator('#dkFoeRep')).toBeEnabled();
    await press(page, '#dkFoeRep', mobile);
    await page.selectOption('#dkFoeMove', 'barrage');
    await press(page, '#dkFoeAdd', mobile);
    expect((await dojo(page)).foes).toMatchObject([{ kind: 'baul', act: true, repeat: 'barrage' }]);
    if (mobile) await press(page, '#dkToggle', true); // fold it to watch

    // two wind-ups in a row are 炮火覆盖; frozen on the second one late in its wind-up, the floor warning shows
    const winds: string[] = [];
    for (let i = 0; i < 2; i++) {
      await page.waitForFunction(() => window.__game.state().dojo.foes[0]?.state !== 'wind', null, { polling: 'raf' });
      await page.waitForFunction(() => { const E = window.__game, f = E.state().dojo.foes[0], e = E.ents.find((m: { foe?: object }) => m.foe);
        if (f?.state === 'wind' && e.st > 0.9) { E.game.frozen = true; return true; } return false; }, null, { polling: 'raf', timeout: 15000 });
      winds.push((await dojo(page)).foes[0].mv);
      if (i === 1) {
        await page.evaluate(() => { const E = window.__game; E.game.camX = Math.max(0, E.hero.x - 120); });
        await page.waitForTimeout(100);
        await page.screenshot({ path: `${SHOTS}/${tag}_dojo_foe_barrage.png` });
      }
      await page.evaluate(() => { window.__game.game.frozen = false; });
    }
    expect(winds).toEqual(['barrage', 'barrage']);

    // beaten: it shatters, no gold, nothing in the bag, nobody rescued
    await page.evaluate(() => { const E = window.__game, e = E.ents.find((m: { foe?: object }) => m.foe); e.hp = 1; e.phase = 2; });
    await walkTo(page, (await dojo(page)).foes[0].x - 60, (await dojo(page)).foes[0].y, 8);
    for (let i = 0; i < 6 && !(await dojo(page)).foes[0]?.dead; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(160); }
    await expect.poll(async () => (await dojo(page)).foes.length, { timeout: 15000 }).toBe(0);
    expect(await page.evaluate(() => [window.__game.state().gold, window.__game.save.flags.rescued.toby ?? false, window.__game.items?.length ?? 0])).toEqual([777, false, 0]);

    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await stored(page)).toBe(before);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 121 (SPEC M4 验收“修炼场”): after each branch's 觉醒 sequence and a 格挡, the stats table has a 格挡 row, the
// 觉醒技's row and the 解放's own row under its name
test('d: 修炼场 stats rows for 格挡, the 觉醒技 and its 解放', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.seed(42));
  const AW = { blood: ['bloodStar', '血星', '血星坠'], rune: ['commander', '统领降临', '全军冲锋'], saint: ['swordField', '剑域', '万剑齐发'] } as const;
  for (const [b, [k, name, unleash]] of Object.entries(AW)) {
    await page.selectOption('#dkBranch', b);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: false, infMp: true } }); });
    const seq = [...(await page.evaluate((x) => (window.__game.D.dojo.seqAwake as Record<string, string>)[x], b)).split(',').map((s: string) => s.trim()), 'guard'];
    await page.evaluate((s) => window.__game.dojo.run({ seq: s, seconds: 60, post: 'boss' }), seq);
    const rows = await page.locator('#dkMoves tbody tr').evaluateAll((trs) => trs.map((tr) => [(tr as HTMLElement).dataset.move, tr.children[0].textContent]));
    const of = (m: string) => rows.find((r) => r[0] === m);
    expect(of(k)?.[1], `${b}: ${name}`).toBe(name);
    expect(of(`${k}.unleash`)?.[1], `${b}: ${unleash}`).toBe(unleash);
    expect(of('guard')?.[1], `${b}: 格挡`).toBe('格挡');
    await page.locator('#dkMoves').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/d_121_dojo_rows_${b}.png` });
  }
  expect(errors).toEqual([]);
  await ctx.close();
});

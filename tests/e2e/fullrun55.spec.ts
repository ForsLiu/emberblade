import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// The M5.5 run (SPEC M5.5 验收 e2e): from the 第一章结尾 save fixture (tests/fixtures/ch1end.json: Lv20, chapter 1 cleared,
// a master picked; the branch set per screen), loaded the way a player would (the roster in storage, 继续 on the title);
// each M5.5 task adds the next leg with the real buttons. Legs so far:
// 1. 百星井 (BACKLOG 148): the real 百星井 button → the panel: 老霍克's first line is well.first, 捞星 and 探底 locked with
//    冬至夜以后。, the 史诗保底 line → 巡井 (`short`: each floor only its third room) → each floor cleared by the
//    auto-fighter, then real arrow keys walk into the 井口 four times (banners 第 2 层 … 第 5 层) → on floor 5 the hero
//    walks into the lit 井灯's light → the result panel → back to 落星镇. Shots of the panel, the HUD, the floor's end
//    (lamp, 井口 and its cage) and the lit lamp.
// 2. 结算 and 陨落 (BACKLOG 149): the result's first line is the well's, 皮普 writes 巡完了五层。, every piece dropped on
//    the run is in the bag; the desktop run goes down 巡井 again and falls on floor 1 (HP to 0 by the debug API): the 陨落
//    panel has only 回落星镇 and names the thing forgotten, then the run's result (巡到第 1 层。) and 落星镇. Shots of both.
// 3. 残光 (BACKLOG 152): floor 1 cleared, three shards and well.boon; real keys walk to one, its card, a real attack takes
//    it in; the HUD's mark and the pause menu's 这一趟的残光; the result says 吸了1团残光。. Shots of the card, HUD, pause menu.
// 4. 捞星 (BACKLOG 155, its own test per screen, from tests/fixtures/ch2end.json): the panel's first line is well.deep → 捞星
//    by the real 下井 button → floor 1 cleared, into the 井口 → floor 2 cleared: the HUD's 夜雾 and bag, the fog rising
//    (`__game.fog`) → the lamp: 从第 2 层带出来{件数}件东西。, the bag's pieces in the backpack, the materials added → 捞星
//    again, the pause menu's 回落星镇 asks first (留下) → `__game.fog(3)`: engulfed, 夜雾漫上来了。 / 袋子留在了井里。 →
//    回落星镇 through the result (袋子丢在了第 1 层。): backpack, materials and the worn gear as before, piece by piece. The
//    desktop one also falls (HP to 0): the 陨落 panel with 袋子留在了井里。, the same check. Shots of the HUD, the fog
//    rising, the engulfing show, the 夜雾 panel and both results.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
const GEAR = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).gear as { lampX: number; lampY: number; shaftX: number };

const st = (page: Page) => page.evaluate(() => window.__game.state());
const well = (page: Page) => page.evaluate(() => window.__game.state().well as { d: number; lit: boolean; cage: boolean; sink: number; mode: string } | null);

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: string, tap: boolean, fixture: unknown = FIXTURE): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...(fixture as object), branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** The auto-fighter (god mode, so a fall cannot end the leg) clears the floor's last room; it stops once the lamp or cage is up. */
async function clearFloor(page: Page): Promise<void> {
  await fastFights(page);
  await page.evaluate(() => {
    const G = window.__game; G.game.god = true; G.auto(true, { style: 'fast' });
    // from the frame the floor is clear (well.boon, the shards, the drops flying in) at speed 1 again (BACKLOG 161)
    const check = () => { const w = G.state().well; if (!w || w.lit || w.cage) G.speed(1); else requestAnimationFrame(check); };
    check();
  });
  await expect.poll(async () => { const w = await well(page); return !!w && (w.lit || w.cage); }, { timeout: 240_000, intervals: [500] }).toBe(true);
  // off only once its last swing is over (the fast auto-fighter's hits leave 残光 alone; a swing outliving it would take one, BACKLOG 159)
  await page.waitForFunction(() => {
    const G = window.__game, h = G.hero;
    if (!['idle', 'walk', 'run'].includes(h.state) || h.z > 0 || G.projs.some((p: { team?: number }) => p.team !== 1)) return false;
    G.auto(false); return true;
  }, undefined, { polling: 'raf', timeout: 15_000 });
  await page.evaluate(() => { window.__game.auto(false); for (const k in window.__game.inp.held) window.__game.inp.held[k] = false; });
}

/** Touch: a finger drags the real joystick to the right and stays there; the returned function lifts it. */
async function joyRight(page: Page): Promise<() => Promise<void>> {
  const cdp = await page.context().newCDPSession(page);
  const [x, y] = await page.evaluate(() => { const r = document.getElementById('joy')!.getBoundingClientRect(); return [r.left + r.width * 0.4, r.top + r.height * 0.6]; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i < 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 9, y }] }); await page.waitForTimeout(30); }
  expect(await page.evaluate(() => window.__game.inp.joy.active)).toBe(true);
  return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach(); };
}

type Shard = { id: string; x: number; y: number; state: string };
/**
 * BACKLOG 152: floor 1 cleared, three 残光 are up and the hero says well.boon; real arrow keys walk up to the middle one,
 * its card shows, the real attack key (touch: the 攻击 button) takes it in: state().well.boons has it, the others sink.
 */
async function takeBoon(page: Page, tag: string, tap: boolean): Promise<void> {
  const ups = (): Promise<Shard[]> => page.evaluate(() => (window.__game.state().well as { shards: Shard[] }).shards);
  expect((await ups()).map((s) => s.state)).toEqual(['idle', 'idle', 'idle']);
  expect(await page.evaluate(() => window.__game.save.flags.seen.includes('well.boon'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.text ?? '')).toBe(LINES['well.boon'][1]);
  const mid = (await ups())[1];
  await walkTo(page, mid.x - 24, mid.y, 4);
  await page.evaluate(() => { window.__game.hero.face = 1; });
  await expect.poll(() => page.evaluate(() => (window.__game.state().well as { card: string | null }).card)).toBe(mid.id);
  await page.screenshot({ path: `${SHOTS}/${tag}_152_card.png` });
  for (let i = 0; i < 4 && !(await page.evaluate(() => (window.__game.state().well as { boons: string[] }).boons.length)); i++) {
    if (tap) await page.tap('.b[data-a="atk"]'); else { await page.keyboard.down('KeyX'); await page.waitForTimeout(40); await page.keyboard.up('KeyX'); }
    await page.waitForTimeout(400);
  }
  expect(await page.evaluate(() => (window.__game.state().well as { boons: string[] }).boons)).toEqual([mid.id]);
  await expect.poll(async () => (await ups()).length, { timeout: 5_000 }).toBe(0); // taken in, the other two sunk
  await page.screenshot({ path: `${SHOTS}/${tag}_152_hud.png` });
}

// SPEC M5.5 验收: desktop 血刃, landscape 灵阵师, portrait 剑圣
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 from the 第一章结尾 save — 百星井 panel, 巡井 five floors down and home by the lamp (${branch})`, async ({ browser }) => {
    test.setTimeout(1_500_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);

    // 1. the panel: 老霍克's well.first, 巡井 open, 捞星 and 探底 冬至夜以后。, the 史诗保底 line
    await expect(page.locator('#bWell')).toBeVisible();
    await expect(page.locator('#bWell')).toHaveText('百星井');
    await press(page, '#bWell', mobile);
    await expect(page.locator('#ovWell')).toHaveClass(/show/);
    await expect(page.locator('#wlTitle')).toHaveText('百星井');
    await expect(page.locator('#wlLine')).toHaveText(LINES['well.first'][1]);
    await expect(page.locator('.wlRow b')).toHaveText(['巡井', '捞星', '探底']);
    await expect(page.locator('.wlRow[data-mode="rogue"] .wlText span')).toHaveText('五层。每层吸一团残光。');
    for (const m of ['dig', 'abyss']) {
      await expect(page.locator(`.wlRow[data-mode="${m}"] .wlText span`)).toHaveText('冬至夜以后。');
      await expect(page.locator(`.wlRow[data-mode="${m}"] button`)).toBeDisabled();
    }
    await expect(page.locator('#wlPity')).toHaveText('史诗保底：还差 4 趟');
    const box = await page.locator('.wlRow[data-mode="rogue"] button').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_panel.png` });

    // 2. 巡井 by the real 下井 button (short floors for the test)
    await page.evaluate(() => { window.__game.wellShort(true); window.__game.seed(5); }); // the run's seed (its floors and drops, BACKLOG 159)
    const bagBefore: number[] = (await st(page)).bag;
    await press(page, '.wlRow[data-mode="rogue"] button', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await well(page)).toMatchObject({ mode: 'rogue', d: 1 });
    expect((await st(page)).wellSave.runs).toBe(1);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_hud.png` });

    for (let d = 1; d <= 5; d++) {
      expect(await page.evaluate(() => window.__game.state().well.kind), `floor ${d}'s third room`).toBe(d === 3 || d === 5 ? 'boss' : 'elite'); // 第 3、5 层是星影首领
      await clearFloor(page);
      const w = (await well(page))!;
      expect([w.d, w.lit, w.cage]).toEqual([d, d === 5, d < 5]);
      if (d < 5) {
        if (d === 1) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/${tag}_148_shaft.png` }); }
        if (d === 1) await takeBoon(page, tag, mobile);
        // right until the cage takes the hero down: real arrow keys; on the phones the first time by the real joystick (BACKLOG 159)
        const watch = d === 2 ? await watchCombo(page) : null;
        const stop = mobile && d === 1 ? await joyRight(page) : await (async () => { await page.keyboard.down('ArrowRight'); return () => page.keyboard.up('ArrowRight'); })();
        await expect.poll(async () => (await well(page))!.d, { timeout: 30_000, intervals: [100] }).toBe(d + 1);
        await stop();
        if (watch) { const n = await watch(); expect(n.play, JSON.stringify(n)).toBeGreaterThan(0); expect(n.show, JSON.stringify(n)).toBeGreaterThan(0); expect(n.bad, JSON.stringify(n)).toBe(0); }
        await expect.poll(() => page.evaluate(() => window.__game.game.banner?.text ?? '')).toBe(`第 ${d + 1} 层`);
      }
    }
    // the HUD's row of marks and the pause menu's 这一趟的残光 (BACKLOG 152)
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await expect(page.locator('#pBoonsT')).toHaveText('这一趟的残光');
    await expect(page.locator('#pBoonList .pbRow')).toHaveCount(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_152_pause.png` });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    // 3. floor 5: the lamp is lit; standing in its light 1 s goes home through the result panel
    await toLamp(page);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_lamp.png` });
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    await page.evaluate(() => { window.__game.game.god = false; });

    // 4. (BACKLOG 149) the well's result: its first line, 巡完了五层。, everything dropped is in the bag
    await expect(page.locator('#rLine')).toHaveText(/^.+下了百星井（巡井），.+后归来。$/);
    await expect(page.locator('#rRecap')).toContainText('巡完了五层。');
    await expect(page.locator('#rRecap')).toContainText('吸了1团残光。'); // BACKLOG 152
    const run = await page.evaluate(() => ({ loot: window.__game.stats().tripLoot as number[], bag: window.__game.state().bag as number[], rows: window.__game.stats().well as { d: number; end: string; drops: Record<string, number> }[] }));
    // every piece that dropped (counted as it fell, per floor) was picked up, and each is in the bag: the bag grew by exactly these
    expect(run.loot.length).toBeGreaterThan(0);
    expect(run.loot).toHaveLength(run.rows.reduce((a, r) => a + Object.values(r.drops).reduce((x, n) => x + n, 0), 0));
    const sorted = (xs: number[]): number[] => [...xs].sort((a, b) => a - b);
    expect(sorted(run.bag)).toEqual(sorted([...bagBefore, ...run.loot]));
    expect(run.rows.map((r) => [r.d, r.end])).toEqual([[1, 'down'], [2, 'down'], [3, 'down'], [4, 'down'], [5, 'home']]);
    await page.screenshot({ path: `${SHOTS}/${tag}_149_result.png` });
    await resultFits(page, `${SHOTS}/${tag}_159_resultFull.png`);
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).well).toBeNull();

    if (tag === 'd') {
      // 5. another 巡井, a fall on floor 1: only 回落星镇 on the 陨落 panel, the thing forgotten named, then the result
      const forgot: number = await page.evaluate(() => window.__game.save.forgot.length);
      await press(page, '#bWell', mobile);
      await press(page, '.wlRow[data-mode="rogue"] button', mobile);
      await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
      await expect.poll(async () => (await st(page)).monsters.length, { timeout: 10_000 }).toBeGreaterThan(0); // the first wave is out
      await page.evaluate(() => { const E = window.__game; E.game.god = false; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
      await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
      await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
      await expect(page.locator('#oForgot')).toHaveText(/^这次你忘了：.+。$/);
      await expect(page.locator('#ovOver button:visible')).toHaveText(['回落星镇']);
      expect(await page.evaluate(() => window.__game.stats().falls)).toBe(1);
      expect(await page.evaluate(() => window.__game.save.forgot.length)).toBe(forgot + 1);
      await page.screenshot({ path: `${SHOTS}/${tag}_149_fall.png` });
      await page.keyboard.press('Enter'); // the keyboard's way out of the panel (it must not skip the result)
      await expect(page.locator('#ovResult')).toHaveClass(/show/);
      await expect(page.locator('#rRecap')).toContainText('巡到第 1 层。');
      await expect(page.locator('#rRecap')).toContainText(/陨落1次/);
      await page.screenshot({ path: `${SHOTS}/${tag}_149_fallResult.png` });
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      expect(await page.evaluate(() => window.__game.stats().well.map((r: { end: string }) => r.end))).toEqual(['fall']);
    }

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

type Dig = { d: number; lit: boolean; cage: boolean; end: string | null; fog: number; engulf: number; bag: { eq: number[]; mats: number[]; n: number; gone: string | null } };
const dig = (page: Page) => page.evaluate(() => window.__game.state().well as Dig);
/** The backpack (each entry as saved), the worn gear and the materials. */
const kept = (page: Page) => page.evaluate(() => { const s = window.__game.save; return JSON.stringify({ bag: s.bag, worn: s.worn, mats: s.mats }); });

/** Walks to the lit lamp; a second in its light goes home, so the result may come up on the light's rim, before the walk's own tolerance: that counts as there. */
async function toLamp(page: Page): Promise<void> {
  await walkTo(page, GEAR.lampX, GEAR.lampY, 10).catch(async (e) => { if (!(await page.locator('#ovResult').evaluate((el) => el.classList.contains('show')))) throw e; });
}
/** BACKLOG 155: 捞星 from 落星镇's real 百星井 and 下井 buttons (short floors). */
async function digDown(page: Page, tap: boolean): Promise<void> {
  await press(page, '#bWell', tap);
  await expect(page.locator('#ovWell')).toHaveClass(/show/);
  await page.evaluate(() => window.__game.wellShort(true));
  await press(page, '.wlRow[data-mode="dig"] button', tap);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  const w = await dig(page);
  expect(w).toMatchObject({ d: 1, end: null }); expect(w.fog).toBeGreaterThan(198); expect(w.fog).toBeLessThanOrEqual(200); // floor 1: 200 s, already counting
}
/** BACKLOG 159: a home-coming's result has its letter; with a full trip's 40 rows of loot 回落星镇 is still whole on screen (the list shrinks and scrolls). */
async function resultFits(page: Page, path: string): Promise<void> {
  await expect(page.locator('#rRank')).toHaveText(/^(C|B|A|S|SS|SSS)$/);
  const box = await page.evaluate(() => {
    const ul = document.getElementById('rLoot')!, keep = ul.innerHTML;
    if (!ul.children.length) ul.innerHTML = '<li>+</li>';
    for (let i = 0; ul.children.length < 40; i++) ul.append(ul.children[i].cloneNode(true));
    const p = document.querySelector('#ovResult .panel')!.getBoundingClientRect(), b = document.getElementById('rNext')!.getBoundingClientRect(), l = ul.getBoundingClientRect(), full = ul.innerHTML;
    ul.innerHTML = '<li class="epic">一</li>'; const one = ul.children[0].getBoundingClientRect().height; ul.innerHTML = full; // one piece: its frame is not stretched
    (window as unknown as { keepLoot: string }).keepLoot = keep;
    return { over: b.bottom - Math.min(p.bottom, innerHeight), list: l.height, one };
  });
  await page.screenshot({ path });
  await page.evaluate(() => { document.getElementById('rLoot')!.innerHTML = (window as unknown as { keepLoot: string }).keepLoot; });
  expect(box.over, JSON.stringify(box)).toBeLessThanOrEqual(0);
  expect(box.list).toBeGreaterThan(30);
  expect(box.one, JSON.stringify(box)).toBeLessThan(32);
}
/**
 * BACKLOG 159: keeps a 24 combo up and looks every frame: the count is drawn while the hero can act (`play`) and put away while
 * the 井口's cage sinks or the 夜雾's show plays (`show`). The returned function ends it and gives the frames counted.
 */
async function watchCombo(page: Page): Promise<() => Promise<{ play: number; show: number; bad: number }>> {
  await page.evaluate(() => {
    const G = window.__game, n = { play: 0, show: 0, bad: 0, on: true }; (window as unknown as { comboWatch: typeof n }).comboWatch = n;
    let was: string | null = null;
    const look = (): void => {
      if (!n.on) return;
      const w = G.game.well, now = !w || G.game.mode !== 'play' || G.hero.dead ? null : w.sink > 0 || w.engulf > 0 ? 'show' : 'play';
      // only a frame in the middle of a stretch: at its edge the drawn frame may be the one before
      if (now && now === was && G.game.combo > 1) { n[now as 'play' | 'show']++; if (!!G.comboBox !== (now === 'play')) n.bad++; }
      was = G.game.combo > 1 ? now : null; G.game.combo = 24; G.game.comboT = 5;
      requestAnimationFrame(look);
    };
    look();
  });
  return () => page.evaluate(() => { const n = (window as unknown as { comboWatch: { play: number; show: number; bad: number; on: boolean } }).comboWatch; n.on = false; return { play: n.play, show: n.show, bad: n.bad }; });
}
/**
 * The floor's drops fly to the hero after it is cleared: waits until every piece is in the bag. What drops follows the order the
 * enemies fell in, which the machine's speed changes (CI 158: a floor with nothing), so an empty bag gets one piece dropped
 * at the hero's feet, picked up the usual way: the legs below must have something to bring home or to lose.
 */
async function fillBag(page: Page): Promise<void> {
  const settled = () => page.evaluate(() => !window.__game.items.some((i: { k: string; got?: boolean }) => i.k === 'eq' && !i.got));
  await expect.poll(settled, { timeout: 10_000 }).toBe(true);
  if (!(await dig(page)).bag.eq.length) {
    await page.evaluate(() => { const G = window.__game, h = G.hero; G.items.push({ isItem: true, k: 'eq', v: G.D.equipment.findIndex((q: { tier: number }) => q.tier === 1), x: h.x, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); });
    await expect.poll(settled, { timeout: 5_000 }).toBe(true);
  }
  expect((await dig(page)).bag.eq.length).toBeGreaterThan(0);
}
/** Freezes the game while `cond` holds on the run (engulf seconds left), shoots, and lets it go on. */
async function shootAt(page: Page, left: number, path: string): Promise<void> {
  await expect.poll(async () => { const w = await dig(page); return w.engulf > 0 && w.engulf <= left; }, { timeout: 5_000, intervals: [16] }).toBe(true);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.screenshot({ path });
  await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** Leaves the 陨落 / 夜雾 panel by its only button, through the result (袋子丢在了第 {d} 层。), back to 落星镇. */
async function lostHome(page: Page, tap: boolean, d: number, shot: string): Promise<void> {
  await expect(page.locator('#ovOver button:visible')).toHaveText(['回落星镇']);
  await press(page, '#ovOver button[data-t="town"]', tap);
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
  await expect(page.locator('#rRecap')).toContainText(`袋子丢在了第 ${d} 层。`);
  await expect(page.locator('#rLoot li.bagLost')).toHaveText(`袋子丢在了第 ${d} 层。`);
  await expect(page.locator('#rLoot')).toHaveClass(/lost/);
  await expect(page.locator('#rRank')).toBeHidden(); // no letter for a lost bag (BACKLOG 159)
  await page.screenshot({ path: shot });
  await press(page, '#rNext', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 捞星 from the 第二章结尾 save — the bag home by the lamp, lost to the 夜雾${tag === 'd' ? ' and a fall' : ''} (${branch})`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, CH2);
    await page.evaluate(() => window.__game.seed(5)); // the run's seed (its floors and drops)

    // 1. the panel's first line is well.deep; 捞星 by the real 下井 button
    await press(page, '#bWell', mobile);
    await expect(page.locator('#wlLine')).toHaveText(LINES['well.deep'][1]);
    await press(page, '#ovWell [data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const before = await kept(page);
    await digDown(page, mobile);

    // 2. floor 1 cleared, into the 井口; floor 2 cleared
    await clearFloor(page);
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await dig(page)).d, { timeout: 30_000, intervals: [100] }).toBe(2);
    await page.keyboard.up('ArrowRight');
    expect((await dig(page)).fog).toBeGreaterThan(189); // floor 2's 夜雾: 190 s
    await clearFloor(page);
    await fillBag(page);
    let bag = (await dig(page)).bag;
    expect(bag.n).toBe(bag.eq.length + bag.mats.reduce((a, n) => a + n, 0));
    expect(await kept(page)).toBe(before); // nothing of the bag in the backpack yet
    await page.screenshot({ path: `${SHOTS}/${tag}_155_hud.png` });
    // the fog's last seconds: rising from the bottom edge
    await page.evaluate(() => window.__game.fog(14));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_fogRise.png` });
    await page.evaluate(() => window.__game.fog(9)); // the last 10 s: the HUD's seconds bigger (BACKLOG 158)
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/${tag}_158_fogLast.png` });
    await page.evaluate(() => window.__game.fog(60));

    // 3. the lamp: home with the bag (从第 2 层带出来{件数}件东西。), its pieces in the backpack, the materials added
    await toLamp(page);
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    bag = (await dig(page)).bag; // with what was still on the floor, picked up on the way out
    expect(bag.gone).toBe('home');
    await expect(page.locator('#rRecap')).toContainText(`从第 2 层带出来${bag.n}件东西。`);
    await expect(page.locator('#rLootTitle canvas.bagPic')).toHaveCount(1);
    const after = JSON.parse(await kept(page)) as { bag: { id: number; new: boolean }[]; mats: number[] }, was = JSON.parse(before) as { bag: unknown[]; mats: number[] };
    expect(after.bag.slice(0, was.bag.length)).toEqual(was.bag);
    expect(after.bag.slice(was.bag.length).map((b) => b.id)).toEqual(bag.eq);
    expect(after.mats).toEqual(was.mats.map((n, g) => n + bag.mats[g]));
    expect((await st(page)).wellSave.dig).toBe(2);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_resultOut.png` });
    await resultFits(page, `${SHOTS}/${tag}_159_digFull.png`);
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 4. 捞星 again: floor 1 cleared; the pause menu's 回落星镇 asks first (留下); the 夜雾 at 3 s engulfs
    const before2 = await kept(page), forgot = await page.evaluate(() => window.__game.save.forgot.length);
    await digDown(page, mobile);
    await clearFloor(page);
    await fillBag(page); // something to lose for the confirm and the item-by-item check below
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause [data-act="restart"]')).toHaveText('回落星镇');
    await press(page, '#ovPause [data-act="restart"]', mobile);
    await expect(page.locator('#ovWellQuit')).toHaveClass(/show/);
    await expect(page.locator('#wqText')).toHaveText('袋子会留在井里。真走？');
    await expect(page.locator('#ovWellQuit button')).toHaveText(['走', '留下']);
    await press(page, '#wqStay', mobile);
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    const watch = await watchCombo(page);
    await page.evaluate(() => { window.__game.game.god = false; window.__game.fog(3); });
    await shootAt(page, 1.75, `${SHOTS}/${tag}_155_engulf.png`);
    await shootAt(page, 0.9, `${SHOTS}/${tag}_155_mouth.png`);
    const seen = await watch(); expect(seen.play, JSON.stringify(seen)).toBeGreaterThan(0); expect(seen.show, JSON.stringify(seen)).toBeGreaterThan(0); expect(seen.bad, JSON.stringify(seen)).toBe(0);
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 5_000 });
    await expect(page.locator('#oTitle')).toHaveText('夜雾漫上来了。');
    await expect(page.locator('#oBag')).toHaveText('袋子留在了井里。');
    await expect(page.locator('#oForgot')).toBeHidden();
    expect(await page.evaluate(() => window.__game.stats().falls)).toBe(0);
    expect(await page.evaluate(() => window.__game.save.forgot.length)).toBe(forgot);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_fogPanel.png` });
    await lostHome(page, mobile, 1, `${SHOTS}/${tag}_155_resultLost.png`);
    expect(await kept(page)).toBe(before2);

    if (tag === 'd') {
      // 5. one more, a fall on floor 1 with something in the bag: the 陨落 panel says the bag stays in the well
      await digDown(page, mobile);
      await clearFloor(page);
      await fillBag(page); // something to lose for the confirm and the item-by-item check below
      await page.evaluate(() => { const E = window.__game; E.game.god = false; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
      await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
      await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
      await expect(page.locator('#oForgot')).toHaveText(/^这次你忘了：.+。$/);
      await expect(page.locator('#oBag')).toHaveText('袋子留在了井里。');
      await page.screenshot({ path: `${SHOTS}/${tag}_155_fall.png` });
      await lostHome(page, mobile, 1, `${SHOTS}/${tag}_155_fallResult.png`);
      expect(await kept(page)).toBe(before2);
    }

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// 5. 探底 (BACKLOG 156, its own test per screen, from tests/fixtures/ch2end.json): the real 下井 button → floors 1–3
//    cleared (real arrow keys into the 井口), the HUD's 最深 → the lamp home: 下到了第 3 层。 → the panel's 最深：第 3 层; with
//    a record of 12 the panel has 从第 11 层下 → floor 5 (`__game.well({ start: 5 })`): the 旧矿灯's chest, real attacks
//    knock it three times, it opens: one piece 稀有 or better and 2 星晶. Shots of the HUD, the panel, the start buttons,
//    the chest shut and open.
type Abyss = { d: number; lv: number; start: number; lit: boolean; cage: boolean; best: number; chest: { x: number; y: number; hits: number; state: string; got: number | null } | null };
const abyss = (page: Page) => page.evaluate(() => window.__game.state().well as Abyss);
const CHEST = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).abyss.chest as { mats: { grade: number; n: number } };
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 探底 from the 第二章结尾 save — three floors and home, 最深, the 旧矿灯 on floor 5 (${branch})`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, CH2);
    await page.evaluate(() => window.__game.seed(5));

    // 1. 探底 by the real 下井 button: no record yet, no start buttons
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlBest')).toHaveCount(0);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlStarts')).toHaveCount(0);
    await page.evaluate(() => window.__game.wellShort(true));
    await press(page, '.wlRow[data-mode="abyss"] button[data-well]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await abyss(page)).toMatchObject({ d: 1, best: 0 });

    // 2. floors 1–3: each cleared counts (the record), real arrow keys into the 井口; floor 2's monsters are a level above floor 1's
    const lvs: number[] = [];
    for (let d = 1; d <= 3; d++) {
      const mon = await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; dead?: boolean }) => e.kind !== 'prop' && e.kind !== 'hero' && !e.dead) as { lv: number } | undefined; return m?.lv ?? -1; });
      lvs.push(mon >= 0 ? mon : (await abyss(page)).lv);
      await clearFloor(page);
      expect(await abyss(page)).toMatchObject({ d, lit: true, cage: true, best: d });
      if (d < 3) {
        await page.keyboard.down('ArrowRight');
        await expect.poll(async () => (await abyss(page)).d, { timeout: 30_000, intervals: [100] }).toBe(d + 1);
        await page.keyboard.up('ArrowRight');
      }
    }
    expect(lvs[1]).toBeGreaterThan(lvs[0]);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_hud.png` });

    // 3. home by the lamp: 下到了第 3 层。; the panel's 最深：第 3 层
    await toLamp(page);
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    await expect(page.locator('#rLine')).toHaveText(/^.+下了百星井（探底），.+后归来。$/);
    await expect(page.locator('#rRecap')).toContainText('下到了第 3 层。');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).wellSave.best).toBe(3);
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlBest')).toHaveText('最深：第 3 层');
    await page.screenshot({ path: `${SHOTS}/${tag}_156_panel.png` });
    await press(page, '#ovWell [data-act="town"]', mobile);
    // a record of 12 (set for the test): 从第 11 层下 under the row, a 44 px tall button
    await page.evaluate(() => { window.__game.save.well.best = 12; });
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlStarts button')).toHaveText(['从第 11 层下']);
    const sb = await page.locator('.wlRow[data-mode="abyss"] .wlStarts button').boundingBox();
    expect(sb!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_starts.png` });
    // the button really starts on floor 11; back by the pause menu's 回落星镇 (探底: nothing to lose, no question; straight to 落星镇)
    await press(page, '.wlRow[data-mode="abyss"] .wlStarts button', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await abyss(page)).toMatchObject({ d: 11, start: 11 });
    await page.keyboard.press('Escape');
    await press(page, '#ovPause [data-act="restart"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await page.evaluate(() => { window.__game.save.well.best = 3; });

    // 4. floor 5's 旧矿灯: cleared, real attacks knock the chest three times; one piece 稀有 or better, 2 星晶
    await page.evaluate(() => window.__game.well({ mode: 'abyss', seed: 5, start: 5, short: true }));
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await clearFloor(page);
    const chest = (await abyss(page)).chest!;
    expect(chest).toMatchObject({ hits: 0, state: 'idle' });
    const mats = await page.evaluate(() => [...window.__game.save.mats]);
    await walkTo(page, chest.x + 24, chest.y, 4);
    await page.evaluate(() => { window.__game.hero.face = -1; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_chest.png` });
    for (let i = 0; i < 10 && (await abyss(page)).chest!.state === 'idle'; i++) {
      if (mobile) await page.tap('.b[data-a="atk"]'); else { await page.keyboard.down('KeyX'); await page.waitForTimeout(40); await page.keyboard.up('KeyX'); }
      await page.waitForTimeout(450);
    }
    expect((await abyss(page)).chest).toMatchObject({ hits: 3, state: 'open' });
    const got = (await abyss(page)).chest!.got!;
    expect(await page.evaluate((id) => window.__game.D.equipment[id].tier, got)).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => window.__game.save.mats[3])).toBe(mats[CHEST.mats.grade] + CHEST.mats.n);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_open.png` });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// 6. (BACKLOG 184, SPEC M6 验收 e2e 总测试) From a save with 终幕 over (tests/fixtures/ch3start.json as the last blow leaves it), every
//    way down once by the real 下井 button with whole floors (all three rooms, not `short`), home by the lamp each time: 巡井
//    its five, 捞星 two, 探底 three. 天洞 is in the pool now: on each trip a room of it was fought through and 墨影 came;
//    on 巡井 and 探底 your star shade (你的影子 as a 星影) too, beaten like any other boss: no lamps, no last blow, no ending.
const CH3 = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')), HOLE = 10;
/** A run's seed is the fixed one; these have 天洞's rooms with 墨影 in them (and the shade on floor 3) on the floors walked. */
const TRIPS = [
  { mode: 'rogue', seed: 10, floors: 5, shade: true, line: '巡完了五层。' },
  { mode: 'dig', seed: 35, floors: 2, shade: false, line: '从第 2 层带出来' },
  { mode: 'abyss', seed: 131, floors: 3, shade: true, line: '下到了第 3 层。' },
] as const;
interface Pool { rooms: string[]; ink: number; shade: number; choice: number; lamps: number }
/** From now on, every frame of the run: the rooms fought in (`floor.room.dungeon`), whether 墨影 and the shade came, and that nothing of 终幕's did. */
const watchPool = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __pool: Pool; __poolOn?: boolean }; w.__pool = { rooms: [], ink: 0, shade: 0, choice: 0, lamps: 0 };
  if (w.__poolOn) return; w.__poolOn = true;
  const look = (): void => {
    const G = window.__game, r = G.game.well, P = w.__pool;
    if (r && G.game.mode === 'play') {
      const at = `${r.d}.${G.game.room}.${r.floor.rooms[G.game.room].dg}`, foes = G.ents.filter((e: { dead?: boolean }) => !e.dead);
      if (!P.rooms.includes(at)) P.rooms.push(at);
      if (foes.some((e: { kind: string }) => e.kind === 'inkshade')) P.ink++;
      if (G.game.boss?.bid === 'shadow') { P.shade++; P.lamps += G.game.boss.tide?.lamps?.length ?? 0; }
      if (G.game.choice) P.choice++;
    }
    requestAnimationFrame(look);
  };
  look();
});

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M6 from a save with 终幕 over — 巡井, 捞星 and 探底 once each, 天洞's rooms, 墨影 and your star shade in them (${branch})`, async ({ browser }) => {
    test.setTimeout(1_500_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, { ...CH3, over: true, endings: ['cut'], cleared: HOLE + 1, well: { ...CH3.well, open: true } });
    for (const T of TRIPS) {
      await page.evaluate((s) => window.__game.seed(s), T.seed);
      await press(page, '#bWell', mobile);
      await press(page, `.wlRow[data-mode="${T.mode}"] button[data-well]`, mobile);
      await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
      expect(await well(page)).toMatchObject({ mode: T.mode, d: 1, seed: T.seed, short: false, rooms: 3 });
      await watchPool(page);
      for (let d = 1; d <= T.floors; d++) {
        await clearFloor(page);
        expect((await well(page))!.d).toBe(d);
        if (d < T.floors) {
          await page.keyboard.down('ArrowRight');
          await expect.poll(async () => (await well(page))!.d, { timeout: 30_000, intervals: [100] }).toBe(d + 1);
          await page.keyboard.up('ArrowRight');
        }
      }
      const pool = await page.evaluate(() => (window as unknown as { __pool: Pool }).__pool), at = JSON.stringify(pool);
      expect(new Set(pool.rooms.map((r) => r.split('.').slice(0, 2).join('.'))).size, `every room of every floor: ${at}`).toBe(T.floors * 3);
      expect(pool.rooms.some((r) => { const [, room, dg] = r.split('.').map(Number); return dg === HOLE && room < 2; }), at).toBe(true);
      expect(pool.ink, at).toBeGreaterThan(0); expect(pool.shade > 0, at).toBe(T.shade);
      expect([pool.choice, pool.lamps], at).toEqual([0, 0]);
      const said = (await st(page)).wellSave.best as number; // 探底's record counts as the floor is cleared
      if (T.mode === 'abyss') expect(said).toBe(T.floors);
      await toLamp(page);
      await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
      await expect(page.locator('#rRecap')).toContainText(T.line);
      await page.screenshot({ path: `${SHOTS}/${tag}_184_${T.mode}.png` });
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await page.evaluate(() => { window.__game.game.god = false; });
    }
    const s = await page.evaluate(() => { const k = window.__game.stored(); return { over: k.over, endings: k.endings, cleared: k.cleared, runs: k.well.runs }; });
    expect(s).toEqual({ over: true, endings: ['cut'], cleared: HOLE + 1, runs: TRIPS.length });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

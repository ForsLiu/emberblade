import { test, expect, type Page } from '@playwright/test';
import { collectErrors, cutInvitation, departTo, fastFights, keepInvitation, leaveTrain, newMobilePage, openGame, pickMaster, press, SHOTS, VIEWPORTS, walkTo, wearBest } from './helpers';

// BACKLOG 213 — the first gate of M8 (SPEC “M8 验收·自动 · 第一段”, e2e 枪手第一章): one 枪手 per screen from 新游戏 to the end of
// chapter 1 and once down 巡井, with no ?dev, everything between the fights by the real buttons and keys: 新建角色 → 起名 → the
// class card → the opening lines → 「玛格教开枪」 (a bottle shot, out by the door) → 黑泥洼 → 旧矿坑 → 灰烬林 → the 训练场 for
// trying → 发条矿场 → 黄铜大厅 → 拜师 → 镇门 → 第一章结尾 → 落星镇 (王道关 says 后续版本, and stays shut) → 巡井, a 残光 taken by a
// real shot, home by the lamp. Fights: the auto-fighter with the shipped numbers. Checked: 0 console errors, maxLock ≤ 3 s, the
// eight lit, Lv 20–21 at 拜师 (a level more at most for each trip back for 芬恩 and 莉拉), the 枪手's skills learned and used, never a line or a skill of the 剑士's.
// 230 goes on from here with chapter 2.
type E = any;
const st = (page: Page) => page.evaluate(() => window.__game.state());
const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
const EARLY = ['kick', 'scatter', 'grenade', 'fanfire', 'bigShot', 'windup', 'spinKick', 'flamer', 'turret'];
const OWN = { cannon: 'vent', clock: 'rally', pistol: 'ammo' } as const;
const RUNS = [
  { tag: 'd', vp: VIEWPORTS.desktop, tap: false, seed: 801, name: '阿星', letter: 'kept', branch: 'cannon' },
  { tag: 'l', vp: VIEWPORTS.landscape, tap: true, seed: 802, name: '小灯', letter: 'cut', branch: 'clock' },
  { tag: 'p', vp: VIEWPORTS.portrait, tap: true, seed: 803, name: '星火', letter: 'kept', branch: 'pistol' },
] as const;

for (const { tag, vp, tap, seed, name, letter, branch } of RUNS) {
  test(`${tag}: the 枪手's chapter 1 (${branch}), then 巡井`, async ({ browser }) => {
    test.setTimeout(1_500_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap), pic = (n: string) => page.screenshot({ path: `${SHOTS}/${tag}_full8_${n}.png` });
    const uses: Record<string, number> = {}, lit = new Set<string>(); let lvUps = 0;
    /** This trip's numbers. */
    const leg = async (where: string): Promise<void> => {
      const s = await page.evaluate(() => window.__game.stats()); expect(s.maxLock, `${where}: maxLock`).toBeLessThanOrEqual(3);
      for (const [k, m] of Object.entries(s.moves as Record<string, { uses: number }>)) uses[k] = (uses[k] ?? 0) + m.uses;
      for (const w of s.litWho as string[]) lit.add(w); lvUps += s.lvUps ?? 0;
    };
    const clear = async (i: number, where: string, style: 'fast' | 'walk' = 'fast'): Promise<void> => {
      await departTo(page, i, tap); await page.evaluate((s) => window.__game.auto(true, { style: s }), style);
      await expect.poll(async () => (await st(page)).mode, { timeout: 420_000, intervals: [500] }).toBe('result');
      await page.evaluate(() => window.__game.auto(false)); await expect(page.locator('#ovResult')).toHaveClass(/show/); await leg(where);
      await expect(page.locator('#rLine')).toContainText(where);
    };
    const home = async (): Promise<void> => { await go('#rNext'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await wearBest(page, tap); };
    /** Below dungeon `i`'s level: the highest open one once more, at most once (SPEC M3.5). */
    const levelFor = async (i: number): Promise<void> => {
      const need: number = await page.evaluate((d) => window.__game.D.dungeons[d].lv, i);
      if ((await st(page)).lv < need) { await clear(i - 1, await page.evaluate((d) => window.__game.D.dungeons[d].name, i - 1)); await home(); }
      expect((await st(page)).lv, `Lv ${need}`).toBeGreaterThanOrEqual(need);
    };

    // 新建角色 → 起名 → 枪手, open to all → 玛格's yard
    await openGame(page); await fastFights(page); await page.evaluate((n) => window.__game.seed(n), seed);
    await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await page.locator('#nmInput').fill(name); await go('#ovName button[data-act="nameOk"]');
    await expect(page.locator('#clsCards .shut .lk')).toHaveCount(3); await go('#clsCards [data-cls="gunner"]'); await expect(page.locator('#clsOk')).toHaveText('就选枪手'); await go('#clsOk');
    for (let n = 0; n < 3; n++) await go('#ovStory');
    await expect.poll(async () => (await st(page)).yard?.bottles).toBe(3); await page.evaluate(() => window.__game.speed(1));
    for (let i = 0; i < 8 && (await st(page)).yard?.bottles === 3; i++) { if (tap) await page.tap('.b[data-a="atk"]'); else { await page.keyboard.down('KeyX'); await page.waitForTimeout(50); await page.keyboard.up('KeyX'); } await page.waitForTimeout(450); }
    expect((await st(page)).yard.bottles).toBeLessThan(3); await pic('yard');
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); await fastFights(page);
    expect([(await st(page)).name, await page.evaluate(() => window.__game.save.cls)]).toEqual([name, 'gunner']);

    await clear(0, '黑泥洼'); await pic('mud'); await home();
    await levelFor(1); await clear(1, '旧矿坑'); await home();
    await levelFor(2); await clear(2, '灰烬林');
    await go('#rNext'); await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen), { timeout: 10_000 }).toContain('m8.wait'); await leaveTrain(page); await wearBest(page, tap);
    // a reload in between: 继续, the same 枪手
    const kept = await page.evaluate(() => { const s = window.__game.save; return JSON.stringify([s.cls, s.lv, s.exp, s.gold, s.bag.length, s.worn, s.bar]); });
    await page.reload(); await expect(page.locator('#ovTitle')).toHaveClass(/show/); await fastFights(page); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => { const s = window.__game.save; return JSON.stringify([s.cls, s.lv, s.exp, s.gold, s.bag.length, s.worn, s.bar]); })).toBe(kept);
    await levelFor(3); await clear(3, '发条矿场', 'walk'); await home();
    // 芬恩 and 莉拉 come out when 大工头's 冲压 is interrupted: back in, as a player would, until they have (BACKLOG 33)
    let back = 0; for (; back < 3; back++) { const r = (await st(page)).flags.rescued; if (r.finn && r.lyra) break; await clear(3, '发条矿场', 'walk'); await home(); }
    await levelFor(4); await clear(4, '黄铜大厅'); await pic('hall');
    for (const k of EARLY) expect(uses[k] ?? 0, `${k} used before 拜师`).toBeGreaterThan(0);
    for (const who of EIGHT) expect(lit.has(who), `${who} lit`).toBe(true);

    // 拜师 (at Lv 20 straight from the result), 镇门, 第一章结尾
    const lv5 = (await st(page)).lv, first = lv5 >= 20; let lvPick = lv5;
    await expect(page.locator('#rNext')).toHaveAttribute('data-act', first ? 'trainGate' : 'gate'); await go('#rNext');
    if (first) { await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen), { timeout: 10_000 }).toContain('m8.ready'); await pickMaster(page, branch, tap, `${tag}_full8`, 'gate', () => leg('训练场')); }
    if (letter === 'cut') await cutInvitation(page); else await keepInvitation(page, tap);
    for (const t of ['那一夜，落星镇亮起了八盏灯。', '第一章《落星边境》· 完']) { await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 }); await expect(page.locator('#sLine')).toHaveText(t); await go('#ovStory'); }
    await leg('镇门'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    if (!first) { await clear(4, '黄铜大厅'); await home(); lvPick = (await st(page)).lv; await go('#bTrain'); await pickMaster(page, branch, tap, `${tag}_full8`, 'town', () => leg('训练场')); }
    expect(lvPick).toBeGreaterThanOrEqual(20); expect(lvPick, `after ${back} trips back to 发条矿场, each worth up to a level`).toBeLessThanOrEqual(21 + back); await wearBest(page, tap);

    // 王道关: 后续版本, and a click does nothing
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.done'); await go('#ovTown button[data-act="depart"]');
    const d6 = page.locator('#dgList button[data-dg="5"]'); await expect(d6).toBeDisabled(); await expect(d6).toHaveAttribute('data-lock', '后续版本'); await d6.click({ force: true }); await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await go('#ovSelect button[data-act="town"]'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await expect(page.locator('#bLake')).toBeHidden();

    // 巡井: the real buttons; floor 1's 残光 by a real shot, the rest by the auto-fighter; home by the lamp
    await go('#ovTown button[data-act="well"]'); await go('.wlRow[data-mode="rogue"] button'); await expect.poll(async () => (await st(page)).well?.d ?? null).toBe(1);
    await page.evaluate(() => { const G = window.__game; G.game.god = true; G.auto(true, { style: 'fast' }); const look = (): void => { if (G.ents.some((e: E) => e.prop?.kind === 'boon')) { G.auto(false); G.speed(1); for (const k in G.inp.held) G.inp.held[k] = false; } else requestAnimationFrame(look); }; look(); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length), { timeout: 240_000 }).toBe(3);
    await expect.poll(() => page.evaluate(() => { const h = window.__game.hero; return h.z <= 0 && ['idle', 'walk', 'run'].includes(h.state); }), { timeout: 10_000 }).toBe(true);
    { const s = await page.evaluate(() => { const l = window.__game.ents.filter((e: E) => e.prop?.kind === 'boon'); return { x: l[1].x, y: l[1].y }; });
      await walkTo(page, s.x - 34, s.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await pic('shard');
      if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX', { delay: 60 }); }
    await expect.poll(async () => (await st(page)).well.boons.length).toBe(1); await pic('well');
    await fastFights(page); await page.evaluate(() => window.__game.auto(true, { style: 'walk' }));
    await expect.poll(async () => (await st(page)).mode, { timeout: 480_000, intervals: [500] }).toBe('result'); await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });
    const run = await page.evaluate(() => window.__game.stats()); expect((run.well as { d: number; end: string }[]).map((r) => [r.d, r.end])).toEqual([[1, 'down'], [2, 'down'], [3, 'down'], [4, 'down'], [5, 'home']]);
    expect(run.moves[OWN[branch]]?.uses ?? 0, `${OWN[branch]} after 拜师`).toBeGreaterThanOrEqual(2); await leg('巡井'); await expect(page.locator('#rRecap')).toContainText('巡完了五层。'); await pic('result');
    await go('#rNext'); await expect(page.locator('#ovTown')).toHaveClass(/show/);

    const save = await page.evaluate(() => window.__game.save), seen: string[] = save.flags.seen;
    expect([save.finished, save.flags.invitation, save.branch, save.cls]).toEqual([true, letter, branch, 'gunner']); for (const who of EIGHT) expect(save.flags.rescued[who], who).toBe(true);
    expect(seen.filter((k) => /^m(3|36)\./.test(k)).filter((k) => k !== 'm3.reply'), 'no master of the 剑士 spoke').toEqual([]);
    const cls: Record<string, string | undefined> = await page.evaluate(() => Object.fromEntries(Object.entries(window.__game.D.skills as Record<string, { cls?: string }>).map(([k, s]) => [k, s.cls]))); expect(Object.keys(uses).filter((k) => cls[k] === 'swordsman')).toEqual([]);
    expect(lvUps, 'every level-up in one trip').toBe((await st(page)).lv - 1);
    console.log(`${tag} full8: Lv ${(await st(page)).lv}, Lv at 拜师 ${lvPick}, uses ${JSON.stringify(uses)}`);
    expect(errors).toEqual([]); await ctx.close();
  });
}

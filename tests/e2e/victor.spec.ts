import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 111: 审判庭地牢 on a first clear, on the three screens. Room 3, the sealed chapel: the door open, no bubble;
// the king on his throne lit with three real attacks (d8.king, d8.sorry). The boss room: 维克多 (d8.rule), 玛格 bound on the
// 刑台; his wind-ups (横斩, 锁链 with its aim band) with the super-armor outline; 处刑斩: the whole floor red but the strip
// behind him, the hero in it striking the reliquary (K8), interrupted by real hits, 玛格 let go (d8.mag) walking out;
// rage: 夜罚者 (d8.full, super armor), 夜翼俯冲, 罪匣开; beaten with a real attack he kneels (d8.yield), the core gives this
// branch's Lv30 skill; through the door and the result's real button back to 落星镇: 玛格 under the beacon, the king on the bench.
const FIXTURE = { ...JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')), cleared: 7, lv: 30, exp: 0 };
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
/** Starts move `mv` the way his AI does (aimed the way he faces), the hero `dx` px in front of him. */
const startMove = (page: Page, mv: string, dx: number, rage = false) => page.evaluate(([m, d, r]) => {
  const G = window.__game, b = G.game.boss, h = G.hero;
  h.x = b.x + b.face * (d as number); h.y = b.y; b.face = h.x >= b.x ? 1 : -1;
  Object.assign(b, { state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], cdir: b.face, phase: r ? 2 : 1, brkCd: 0 });
}, [mv, dx, rage] as [string, number, boolean]);
const idle = (page: Page) => page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1 }); });
const bossStatus = (page: Page) => page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null);
/** One real attack press (the key, or the touch button). */
const attack = async (page: Page, mobile: boolean) => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x'); };

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 审判庭地牢 — the chapel and the king, 维克多's moves, 处刑斩 and 玛格, 夜罚者, giving up, 落星镇`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await departTo(page, 7, mobile);
    expect(await page.evaluate(() => window.__game.game.dungeon)).toBe(7);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });

    // the chapel: open from the start, nothing said, nothing pointing at him
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.game.doorOpen)).toBe(true);
    expect(await bubbleKey(page)).toBeNull();
    await page.evaluate(() => { const G = window.__game, s = G.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'king'), h = G.hero; h.x = s.x - 160; h.y = s.y; h.face = 1; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_chapel.png` });
    expect(await bubbleKey(page)).toBeNull();
    await page.evaluate(() => { const G = window.__game, s = G.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'king'), h = G.hero; h.x = s.x - 26; h.y = s.y; h.face = 1; });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(350); return page.evaluate(() => !!window.__game.save.flags.rescued.king); }, { timeout: 15_000 }).toBe(true);
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d8.king');
    await page.screenshot({ path: `${SHOTS}/${tag}_111_king_lit.png` });
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d8.sorry');

    // the boss room: 一个上天，一个回家。; 玛格 on the 刑台
    await page.evaluate(() => window.__game.room(3));
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d8.rule');
    // the camera looks over at 玛格 on the 刑台 first (the controls stay with the player), then comes back
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.__game.game.camX)).toBeGreaterThan(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_look.png` });
    await freezeWhen(page, `e.state !== 'spawn'`);
    await idle(page); await unfreeze(page);
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.x = 500; G.hero.x = 380; G.hero.y = b.y; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_rule.png` });

    for (const [mv, dx, at] of [['cleave', 60, 0.45], ['chain', 120, 0.6]] as const) {
      await startMove(page, mv, dx);
      await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at}`);
      expect(await bossStatus(page), `${mv} wind-up has super armor`).toBe('armor');
      await page.screenshot({ path: `${SHOTS}/${tag}_111_${mv}.png` });
      await unfreeze(page);
      await expect.poll(() => page.evaluate(() => ['recover', 'idle', 'walk'].includes(window.__game.game.boss.state)), { timeout: 8000 }).toBe(true);
      await idle(page);
    }

    // 处刑斩: he turns to 玛格 (right); the hero behind him in the open strip
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.x = 500; b.face = -1; G.hero.x = 300; G.hero.y = b.y; });
    await startMove(page, 'execute', -200);
    await freezeWhen(page, `e.state === 'wind' && e.mv === 'execute' && e.st > 0.9`);
    const safe = await page.evaluate(() => window.__game.game.boss.safe as [number, number]);
    const bx = await page.evaluate(() => window.__game.game.boss.x as number);
    expect(safe).toEqual([bx - 90, bx]); // he faces 玛格 (right): the strip is the 90 px behind him
    expect(await page.evaluate(() => window.__game.game.boss.face)).toBe(1);
    // the hero in the strip behind him, the camera on both (it follows the hero; frozen, it is set where it would settle)
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = b.x - 32; h.y = b.y; h.face = 1; G.game.camX = Math.max(0, h.x - 480 * 0.45 + 24); });
    await page.screenshot({ path: `${SHOTS}/${tag}_111_execute.png` });
    // the red is drawn outside the strip and not inside it (pixels on the floor row in front and in the strip)
    await unfreeze(page);
    // held open until the real hits interrupt it (K8)
    await page.evaluate(() => {
      const G = window.__game, hold = () => {
        const b = G.game.boss; if (!b || b.state === 'interrupted') return;
        if (b.state !== 'wind' || b.mv !== 'execute') Object.assign(b, { state: 'wind', st: 0.3, mv: 'execute', hitDone: false, jumped: false, mk: [], brkCd: 0 });
        else if (b.st > 1.6) b.st = 0.3;
        requestAnimationFrame(hold);
      };
      hold();
    });
    // K8: the first real hit lands on the reliquary while the blade is up (taken just after it, before the interrupt)
    await attack(page, mobile); await page.waitForTimeout(60);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_k8.png` });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(120); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 15_000, intervals: [50] }).toBe('interrupted');
    expect(await page.evaluate(() => !!window.__game.save.flags.rescued.mag)).toBe(true);
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d8.mag');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_mag_free.png` });
    await idle(page);

    // rage: 夜罚者 (罪匣满了。), super armor through the change, not invincibility
    await page.evaluate(() => { const b = window.__game.game.boss; b.hp = b.maxHp * 0.49; b.cd = 0; });
    await freezeWhen(page, `e.state === 'form' && e.st > 0.4`);
    expect(await bossStatus(page)).toBe('armor');
    await page.screenshot({ path: `${SHOTS}/${tag}_111_form.png` });
    await unfreeze(page);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss.state !== 'form'), { timeout: 5000 }).toBe(true);
    expect(await page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.form)).toBe(true);
    await idle(page);
    for (const [mv, dx, at] of [['dive', 200, 0.6], ['burst', 120, 0.9], ['execute', 150, 1.0]] as const) {
      await startMove(page, mv, dx, true);
      await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at}`);
      await page.screenshot({ path: `${SHOTS}/${tag}_111_rage_${mv}.png` });
      await unfreeze(page);
      await expect.poll(() => page.evaluate(() => ['recover', 'idle', 'walk'].includes(window.__game.game.boss.state)), { timeout: 8000 }).toBe(true);
      await idle(page);
    }

    // beaten: one real attack; he kneels (规矩是我守的。大主教不知道。), the core teaches this branch's Lv30 skill
    // (the last 处刑斩 may have knocked the hero down and pushed him to a wall: both put back in the middle, the hero on its feet)
    await expect.poll(() => page.evaluate(() => ['idle', 'walk', 'run'].includes(window.__game.hero.state)), { timeout: 8000 }).toBe(true);
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = 1; Object.assign(b, { state: 'idle', cd: 99, x: 500, kb: 0 }); h.x = 470; h.y = b.y; h.face = 1; });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(80); return page.evaluate(() => window.__game.game.boss?.end ?? ''); }, { timeout: 10_000 }).toBe('yield');
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d8.yield');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_yield.png` });
    await expect.poll(() => page.evaluate(() => window.__game.state().skills.includes('guillotine')), { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(3500);

    await page.evaluate(() => { const h = window.__game.hero; h.x = 1000; });
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await page.evaluate(() => window.__game.state().mode)), { timeout: 30_000, intervals: [200] }).toBe('result');
    await page.keyboard.up('ArrowRight');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const lv = await page.evaluate(() => window.__game.save.lv);
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe(lv >= 35 ? 'town.d8' : 'town.d8Lv');
    const ids = (await page.evaluate(() => window.__game.state().town))?.people.map((p: { id: string }) => p.id) ?? [];
    expect(ids).toContain('mag'); expect(ids).toContain('king');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_111_town.png` });
    expect(await page.evaluate(() => window.__game.save.cleared)).toBe(8);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

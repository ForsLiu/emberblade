import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 119: 观星台 on a first clear, on the three screens. The boss room: 奥古斯丁 says d10.cut (the fixture cut the
// invitation) and d10.look; 晨光's three spots; 摘星: the band from the hero to the cage orb and the blast box through
// the wind-up (super armor), then the hero dragged toward him; his three questions (3 s each, no outline): the desktop
// run waits through all three, landscape strikes at the second, portrait at every one (augustine_heard 3, 2, 0); beaten
// with a real attack he holds out the staff (d10.give3 / d10.give / d10.give0); it drops at his feet; real arrow keys
// walk the hero onto it (d10.take); 第二章结尾 one line per real click, the credits, the real button back to the title;
// 继续: 落星镇 says town.done; the roster card says 第二章 · 已通关.
const BASE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const FIXTURE = { ...BASE, cleared: 9, lv: 38, exp: 0, flags: { ...BASE.flags, invitation: 'cut', awakened: true, rescued: { ...BASE.flags.rescued, amy: true, mag: true, king: true, selene: true } } };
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
  Object.assign(b, { state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], cdir: b.face, phase: r ? 2 : 1, brkCd: 99, nextMv: '', z: 0, drug: 0 });
}, [mv, dx, rage] as [string, number, boolean]);
const idle = (page: Page) => page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1, nextMv: '', z: 0 }); });
const bossStatus = (page: Page) => page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null);
/** One real attack press (the key, or the touch button). */
const attack = async (page: Page, mobile: boolean) => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x'); };

for (const [tag, vp, mobile, waits] of [['d', VIEWPORTS.desktop, false, [true, true, true]], ['l', VIEWPORTS.landscape, true, [true, false, true]], ['p', VIEWPORTS.portrait, true, [false, false, false]]] as const) {
  test(`${tag}: 观星台 — 摘星's drag, the three questions (${waits.filter(Boolean).length} heard), the staff, 第二章结尾, the credits, town.done`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await departTo(page, 9, mobile);
    expect(await page.evaluate(() => window.__game.game.dungeon)).toBe(9);
    await page.evaluate(() => { window.__game.game.god = true; });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_room1.png` });

    // the boss room: 请帖砍了，你还是来了。 / 我不逼你。我只请你看。
    await page.evaluate(() => window.__game.room(2));
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d10.cut');
    await freezeWhen(page, `e.state !== 'spawn'`);
    await idle(page); await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.hp = b.maxHp = 1e6; }); await unfreeze(page);
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d10.look');
    await page.screenshot({ path: `${SHOTS}/${tag}_119_look.png` });

    // 晨光, then 摘星: the band and the box through the wind-up (super armor), then the drag
    await startMove(page, 'rays', 120);
    await freezeWhen(page, `e.state === 'wind' && e.st > 0.4`);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_rays.png` });
    await unfreeze(page);
    await freezeWhen(page, `['recover', 'idle', 'walk'].includes(e.state)`); await idle(page); await unfreeze(page);
    await page.waitForTimeout(300);
    await startMove(page, 'pluck', 200);
    await freezeWhen(page, `e.state === 'wind' && e.st > 0.8`);
    expect(await bossStatus(page), '摘星 wind-up has super armor').toBe('armor');
    await page.screenshot({ path: `${SHOTS}/${tag}_119_pluck_wind.png` });
    const x0 = await page.evaluate(() => window.__game.hero.x);
    await unfreeze(page);
    await freezeWhen(page, `e.state === 'act' && e.st > 0.4`);
    const x1 = await page.evaluate(() => window.__game.hero.x), bx = await page.evaluate(() => window.__game.game.boss.x);
    expect(Math.abs(bx - x1), 'dragged toward him').toBeLessThan(Math.abs(bx - x0) - 60);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_pluck_drag.png` });
    await unfreeze(page);
    await freezeWhen(page, `['recover', 'idle', 'walk'].includes(e.state)`); await idle(page); await unfreeze(page);

    // the three questions: his HP dropped under each share; strike (a real attack) or wait
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.maxHp = 11000; b.hp = 11000; });
    for (const [i, k] of [0.75, 0.5, 0.25].entries()) {
      await page.evaluate((kk) => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = b.maxHp * kk - 1; Object.assign(b, { state: 'idle', cd: 0, z: 0 }); h.x = b.x - 40; h.y = b.y; h.face = 1; }, k);
      await expect.poll(() => page.evaluate(() => window.__game.game.boss.state), { timeout: 5000 }).toBe('pause');
      await expect.poll(() => bubbleKey(page), { timeout: 3000 }).toBe(`d10.q${i + 1}`);
      expect(await bossStatus(page), 'no outline while he asks').toBeNull();
      if (i === 0) await page.screenshot({ path: `${SHOTS}/${tag}_119_q1.png` });
      if (!waits[i]) {
        // real attack presses until one lands (the hero steps up to him first, as a player would)
        await page.waitForTimeout(800);
        await expect.poll(async () => {
          await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; if (['idle', 'walk', 'run'].includes(h.state)) { h.x = b.x - 30; h.y = b.y; h.face = 1; } });
          await attack(page, mobile); await page.waitForTimeout(150);
          return page.evaluate(() => !!window.__game.game.boss.struck);
        }, { timeout: 2000, intervals: [50] }).toBe(true);
      }
      await expect.poll(() => page.evaluate(() => window.__game.game.boss.state), { timeout: 6000 }).not.toBe('pause');
      await page.evaluate(() => { const b = window.__game.game.boss; b.cd = 99; });
    }
    const heard = waits.filter(Boolean).length;
    expect(await page.evaluate(() => window.__game.save.flags.augustine_heard)).toBe(heard);

    // beaten: one real attack; he holds the staff out with the line for the questions heard
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = 1; Object.assign(b, { state: 'idle', cd: 99, z: 0 }); h.x = b.x - 30; h.y = b.y; h.face = 1; });
    await expect.poll(async () => { await attack(page, mobile); return page.evaluate(() => window.__game.game.boss?.end ?? ''); }, { timeout: 10_000 }).toBe('give');
    const give = heard === 3 ? 'd10.give3' : heard === 0 ? 'd10.give0' : 'd10.give';
    await expect.poll(() => bubbleKey(page), { timeout: 3000 }).toBe(give);
    await page.evaluate(() => { const G = window.__game; G.hero.x = G.game.boss.x - 110; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_give.png` });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss.end), { timeout: 5000 }).toBe('gave');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_staff.png` });
    expect(await page.evaluate(() => window.__game.game.doorOpen)).toBe(false);

    // real arrow keys onto the staff: 这一次，我自己决定。
    const sx = await page.evaluate(() => window.__game.ents.find((e: { prop?: { kind: string } }) => e.prop?.kind === 'staff').x as number);
    const hx = await page.evaluate(() => window.__game.hero.x);
    const key = sx > hx ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.down(key);
    await expect.poll(() => page.evaluate(() => window.__game.game.staff), { timeout: 10_000, intervals: [50] }).toBe('taken');
    await page.keyboard.up(key);
    await expect.poll(() => bubbleKey(page), { timeout: 3000 }).toBe('d10.take');
    await page.screenshot({ path: `${SHOTS}/${tag}_119_take.png` });
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
    expect(await page.evaluate(() => window.__game.game.absorb)).toBeFalsy();

    // 第二章结尾: one line per real click, then the credits, then the title
    await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 10_000 });
    await expect(page.locator('#sLine')).toHaveText('摘星杖在你手里。头顶就是天洞。');
    expect(await page.evaluate(() => window.__game.save.beat)).toBe(true);
    expect(await page.evaluate(() => window.__game.save.cleared)).toBe(10);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_end1.png` });
    await press(page, '#ovStory', mobile);
    await expect(page.locator('#sLine')).toHaveText('第二章《冬至》· 完');
    await page.screenshot({ path: `${SHOTS}/${tag}_119_end2.png` });
    await press(page, '#ovStory', mobile);
    await expect(page.locator('#ovCredits')).toHaveClass(/show/);
    await page.screenshot({ path: `${SHOTS}/${tag}_119_credits.png` });
    await press(page, '#ovCredits button[data-act="title"]', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await press(page, '#tCont', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe('town.done');
    await page.screenshot({ path: `${SHOTS}/${tag}_119_town.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

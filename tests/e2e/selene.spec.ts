import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS, yellowUnderBossBar } from './helpers';

// BACKLOG 118: 星阶 on a first clear (awakened), on the three screens. Room 1: a 晶甲虫's ram with its aim band, then its
// crystal broken by a real heavy hit (the third chain hit): dazed. The boss room: 赛琳娜 on the crystal stairs (d9.guard);
// her wind-ups with the super-armor outline (龙息 with the dragon's eye lit, 翼扫 straight after 突刺, 螺旋冲, 俯冲 in rage
// with her up in the air over the spot); an interrupt by a real heavy hit and the 2 s gap after it; beaten with a real
// attack she is lit (d9.lit, the hero's d9.reply), her wings and lance a red dragon again, and walks out left; through
// the door, the result's real button back to 落星镇: 赛琳娜 at the gate with her dragon asleep at her feet, 玛格's town.d9.
const BASE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const FIXTURE = { ...BASE, cleared: 8, lv: 35, exp: 0, flags: { ...BASE.flags, awakened: true, rescued: { ...BASE.flags.rescued, amy: true, mag: true, king: true } } };
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
/** Starts move `mv` the way her AI does (aimed the way she faces), the hero `dx` px in front of her. */
const startMove = (page: Page, mv: string, dx: number, rage = false) => page.evaluate(([m, d, r]) => {
  const G = window.__game, b = G.game.boss, h = G.hero;
  h.x = b.x + b.face * (d as number); h.y = b.y; b.face = h.x >= b.x ? 1 : -1;
  Object.assign(b, { state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], cdir: b.face, phase: r ? 2 : 1, brkCd: 0, nextMv: '', z: 0 });
}, [mv, dx, rage] as [string, number, boolean]);
const idle = (page: Page) => page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1, nextMv: '', z: 0 }); });
const bossStatus = (page: Page) => page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null);
/** One real attack press (the key, or the touch button). */
const attack = async (page: Page, mobile: boolean) => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x'); };

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 星阶 — 晶甲虫's ram and crystal, 赛琳娜's moves, the interrupt gap, lit, 赛琳娜 and her dragon in 落星镇`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await departTo(page, 8, mobile);
    expect(await page.evaluate(() => window.__game.game.dungeon)).toBe(8);
    await page.evaluate(() => { window.__game.game.god = true; });

    // room 1: one beetle kept, the rest sent far off; its ram wind-up with the aim band
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: { kind: string; state: string }) => e.kind === 'beetle' && e.state !== 'spawn').length), { timeout: 10_000 }).toBeGreaterThan(0);
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, bs = G.ents.filter((e: { kind: string }) => e.kind === 'beetle'), b = bs[0];
      for (const m of G.ents) if (m !== b) { m.x = 1000; m.hp = 1e9; m.maxHp = 1e9; m.cd = 99; }
      Object.assign(b, { x: 360, y: 222, hp: 1e9, maxHp: 1e9, cd: 99, state: 'idle', face: -1 }); h.x = 280; h.y = 222; h.face = 1;
      Object.assign(b, { state: 'wind', st: 0, mv: 'ram', cdir: -1, cx: b.x, hitDone: false });
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.screenshot({ path: `${SHOTS}/${tag}_118_beetle_ram.png` });
    await unfreeze(page);
    await page.waitForTimeout(1500);
    // the crystal: real attack presses (the chain's third hit is heavy) until it breaks
    await page.evaluate(() => { const G = window.__game, h = G.hero, b = G.ents.find((e: { kind: string; x: number }) => e.kind === 'beetle' && e.x < 900); Object.assign(b, { state: 'idle', cd: 99 }); h.x = b.x - 26; h.y = b.y; h.face = 1; });
    // (the hits knock it back: the hero steps up to it again before each press, as a player would)
    await expect.poll(async () => {
      await page.evaluate(() => { const G = window.__game, h = G.hero, b = G.ents.find((e: { kind: string; x: number }) => e.kind === 'beetle' && e.x < 900); if (b && ['idle', 'walk', 'run'].includes(h.state)) { h.x = b.x - 26; h.y = b.y; h.face = 1; b.cd = 99; } });
      await attack(page, mobile); await page.waitForTimeout(200);
      return page.evaluate(() => window.__game.state().monsters.some((m: { kind: string; crystal?: boolean }) => m.kind === 'beetle' && m.crystal === false));
    }, { timeout: 25_000, intervals: [50] }).toBe(true);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__game.state().monsters.find((m: { kind: string; crystal?: boolean }) => m.kind === 'beetle' && m.crystal === false)?.daze ?? 0)).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_118_beetle_dazed.png` });

    // the boss room: ……台阶，守着。谁也不许上。
    await page.evaluate(() => window.__game.room(2));
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d9.guard');
    await freezeWhen(page, `e.state !== 'spawn'`);
    await idle(page); await unfreeze(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_118_guard.png` });
    expect(await yellowUnderBossBar(page), 'no break bar under her HP bar').toBe(0); // not a break gauge (不学的 1, the M2 check)

    // the wind-ups, frozen partway, each with the super-armor outline; 翼扫 straight after 突刺; 俯冲 with her up over the spot
    for (const [mv, dx, rage, cond] of [
      ['breath', 160, false, `e.state === 'wind' && e.mv === 'breath' && e.st > 0.7`],
      ['thrust', 70, false, `e.state === 'wind' && e.mv === 'wing' && e.st > 0.3`],
      ['charge', 160, false, `e.state === 'wind' && e.mv === 'charge' && e.st > 0.5`],
      ['dive', 140, true, `e.state === 'act' && e.mv === 'dive' && e.z > 50`],
    ] as const) {
      await startMove(page, mv, dx, rage);
      await freezeWhen(page, cond);
      if (mv !== 'dive') expect(await bossStatus(page), `${mv} wind-up has super armor`).toBe('armor');
      await page.screenshot({ path: `${SHOTS}/${tag}_118_${mv === 'thrust' ? 'wing' : mv}.png` });
      await unfreeze(page);
      // her gaps between moves are 0.2–0.4 s: caught in the page every frame (a poll can miss them), then held idle
      await freezeWhen(page, `['recover', 'chain', 'idle', 'walk'].includes(e.state) && e.z === 0`);
      await idle(page); await unfreeze(page);
    }

    // an interrupt by a real heavy hit (the third chain hit) into a held-open 突刺 wind-up: then the 2 s gap
    await page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { x: 520, y: 222, kb: 0 }); });
    await startMove(page, 'thrust', -30);
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = b.x - 30; h.y = b.y; h.face = 1; b.face = -1; b.cdir = -1; });
    await page.evaluate(() => {
      const G = window.__game, hold = () => {
        const b = G.game.boss; if (!b || b.state === 'interrupted') return;
        if (b.state !== 'wind' || b.mv !== 'thrust') Object.assign(b, { state: 'wind', st: 0.1, mv: 'thrust', hitDone: false, jumped: false, mk: [], brkCd: 0, nextMv: '' });
        else if (b.st > 0.35) b.st = 0.1;
        requestAnimationFrame(hold);
      };
      hold();
    });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(120); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 15_000, intervals: [50] }).toBe('interrupted');
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.__game.game.boss.state)).toBe('interrupted'); // still open after 0.7 s (2.0 s stun)
    await page.screenshot({ path: `${SHOTS}/${tag}_118_stunned.png` });
    expect(await yellowUnderBossBar(page), 'still no break bar after the interrupt').toBe(0);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss.state), { timeout: 5000 }).not.toBe('interrupted');

    // beaten: one real attack; lit (……轮到你上去了？), the hero answers (还没定。); a red dragon again, she walks out left
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = 1; Object.assign(b, { state: 'idle', cd: 99, z: 0, nextMv: '' }); h.x = b.x - 30; h.y = b.y; h.face = 1; });
    await expect.poll(async () => { await attack(page, mobile); return page.evaluate(() => window.__game.game.boss?.end ?? ''); }, { timeout: 10_000 }).not.toBe('');
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.end), { timeout: 5000 }).toBe('lit');
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d9.lit');
    expect(await page.evaluate(() => window.__game.save.flags.rescued.selene)).toBe(true);
    await page.waitForTimeout(500);
    await page.evaluate(() => { const G = window.__game, h = G.hero; h.x = G.game.boss.x - 90; }); // step aside for the picture
    await page.screenshot({ path: `${SHOTS}/${tag}_118_lit.png` });
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d9.reply');
    expect(await page.evaluate(() => window.__game.game.absorb)).toBeFalsy(); // no star core
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.end ?? 'gone'), { timeout: 10_000 }).toBe('leave');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${tag}_118_leave.png` });
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);

    // through the door with the real key; the result's real button back to 落星镇
    await page.evaluate(() => { const h = window.__game.hero; h.x = 1100; });
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await page.evaluate(() => window.__game.state().mode)), { timeout: 30_000, intervals: [200] }).toBe('result');
    await page.keyboard.up('ArrowRight');
    await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe('town.d9');
    const town = await page.evaluate(() => window.__game.state().town);
    expect(town?.guide.who).toBe('mag');
    expect(town?.people.map((p: { id: string }) => p.id)).toContain('selene');
    expect(town?.dragon).toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_118_town.png` });
    expect(await page.evaluate(() => window.__game.save.cleared)).toBe(9);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

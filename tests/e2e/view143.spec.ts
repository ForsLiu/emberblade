import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 143 (SPEC M5.5 1c, QUESTIONS Q145): 审判庭地牢's boss fought by the walking bot (维克多 not set by the 刑台): when
// 处刑斩 is interrupted and 玛格 let go, about 0.3 s of game time later she and the 刑台's post are on screen (the hero may
// be off it), about 0.9 s later the hero and 维克多 are back on screen; portrait and desktop. 赛琳娜 going into rage on
// the same hit that interrupts her: "狂暴了！" (a quarter of the way down) and "打断！" (over her) do not overlap.
// Screenshots `{tag}_143_*`; the coordinates are printed for the PR.
/** A fixed seed (CLAUDE.md): with it the walking bot mostly fights 维克多 away from the 刑台. */
const SEED = 143;
const BASE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));

async function open(browser: import('@playwright/test').Browser, vp: { width: number; height: number }, mobile: boolean, save: unknown, seed = SEED) {
  const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  await page.goto(`./?seed=${seed}`);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page);
  await press(page, '#tCont', mobile);
  return { ctx, page };
}
/**
 * Freezes the game and steps it a frame at a time (the N key's stepper) until `secs` s of game time have passed since
 * 玛格 was let go (her state leaves 'idle'), so a slow machine cannot overshoot the moment (CI saw 12 px of drift).
 */
function freezeAfterRelease(page: Page, secs: number): Promise<void> {
  return page.evaluate((s) => new Promise<void>((done) => {
    const G = window.__game, mag = () => G.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'mag');
    let t0: number | null = null;
    G.game.frozen = true;
    const check = () => {
      if (G.game.stepN === 0) {
        const m = mag();
        if (t0 === null && m && m.state !== 'idle') t0 = G.game.atime;
        if (t0 !== null && G.game.atime - t0 >= s - 1e-9) { done(); return; }
        G.game.stepN = 1;
      }
      requestAnimationFrame(check);
    };
    check();
  }), secs);
}
/** Steps the frozen game a frame at a time until `secs` s of game time have passed since `t0`. */
function stepTo(page: Page, t0: number, secs: number): Promise<void> {
  return page.evaluate(([a, s]) => new Promise<void>((done) => {
    const G = window.__game;
    const check = () => { if (G.game.stepN === 0) { if (G.game.atime - a >= s - 1e-9) { done(); return; } G.game.stepN = 1; } requestAnimationFrame(check); };
    check();
  }), [t0, secs] as const);
}
/** What is drawn in world px, 玛格's and the hero's x, 维克多's x and half width, the post's x and the pad. */
const shown = (page: Page) => page.evaluate(() => {
  const G = window.__game, v = G.view, l = Math.round(G.game.camX) + v.x0, m = G.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'mag');
  const post = G.D.dungeons[G.game.dungeon].props.find((p: { scaffold?: boolean }) => p.scaffold).x as number;
  return { l, w: v.w as number, mag: m ? m.x as number : null, post, pad: G.D.view.camPad as number, hero: G.hero.x as number, boss: G.game.boss.x as number, bw: G.game.boss.w as number, t: G.game.atime as number };
});

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: walking bot interrupts 处刑斩: 玛格 and the post on screen at 0.3 s, the hero and 维克多 back by 0.9 s`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await open(browser, vp, mobile, { ...BASE, cleared: 7, lv: 30, exp: 0 });
    const errors = collectErrors(page, `${tag} `);
    await departTo(page, 7, mobile);
    // the seed alone does not fix this fight (the page runs a few frames before the bot starts): now and then 处刑斩 is
    // interrupted right by the 刑台, which is not the case looked at here, so the fight starts over
    let a!: Awaited<ReturnType<typeof shown>>;
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => { const G = window.__game; G.game.frozen = false; delete G.save.flags.rescued.mag; G.goto('play', 7); G.game.god = true; G.room(3); G.auto(true, { style: 'walk' }); });
      await freezeAfterRelease(page, 0.3); a = await shown(page);
      if (a.post - a.hero > a.w / 2) break;
    }
    console.log(`[143] ${tag} 0.3 s: view ${a.l}–${a.l + a.w}, 玛格 ${a.mag?.toFixed(0)}, post ${a.post}, hero ${a.hero.toFixed(0)}, 维克多 ${a.boss.toFixed(0)}`);
    expect(a.post - a.hero, '维克多 fought away from the 刑台').toBeGreaterThan(a.w / 2);
    expect(Math.min(a.mag!, a.post) - a.pad, '玛格 and the post on screen (left)').toBeGreaterThanOrEqual(a.l - 1);
    expect(Math.max(a.mag!, a.post) + a.pad, '(right)').toBeLessThanOrEqual(a.l + a.w + 1);
    await page.screenshot({ path: `${SHOTS}/${tag}_143_free.png` });
    // on to 0.9 s after the release
    await stepTo(page, a.t, 0.6);
    const b = await shown(page);
    console.log(`[143] ${tag} 0.9 s: view ${b.l}–${b.l + b.w}, 玛格 ${b.mag?.toFixed(0)}, hero ${b.hero.toFixed(0)}, 维克多 ${b.boss.toFixed(0)}`);
    expect(b.hero, 'the hero back on screen').toBeGreaterThanOrEqual(b.l); expect(b.hero).toBeLessThanOrEqual(b.l + b.w);
    expect(b.boss, '维克多 back on screen').toBeGreaterThanOrEqual(b.l); expect(b.boss).toBeLessThanOrEqual(b.l + b.w);
    await page.screenshot({ path: `${SHOTS}/${tag}_143_back.png` });
    await page.evaluate(() => { const G = window.__game; G.auto(false); G.game.frozen = false; });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 赛琳娜 in rage on the interrupting hit: "狂暴了！" and "打断！" do not overlap`, async ({ browser }) => {
    test.setTimeout(120_000);
    const save = { ...BASE, cleared: 8, lv: 35, exp: 0, flags: { ...BASE.flags, awakened: true, rescued: { ...BASE.flags.rescued, amy: true, mag: true, king: true } } };
    const { ctx, page } = await open(browser, vp, mobile, save);
    const errors = collectErrors(page, `${tag} `);
    await departTo(page, 8, mobile);
    await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? 'spawn'), { timeout: 15_000 }).not.toBe('spawn');
    // she winds up 突刺 by the hero over and over, one hit above half her HP, until a real heavy hit interrupts it
    await page.evaluate(() => {
      const G = window.__game, b = G.game.boss, h = G.hero;
      b.hp = Math.ceil(b.maxHp * 0.5) + 1; b.phase = 1; h.x = 300; h.y = b.y; h.face = 1;
      const hold = () => {
        const e = G.game.boss; if (!e || e.state === 'interrupted') return;
        if (e.state !== 'wind') Object.assign(e, { state: 'wind', st: 0.1, mv: 'thrust', hitDone: false, jumped: false, brkCd: 0, face: -1 });
        else if (e.st > 0.5) e.st = 0.1;
        e.x = 336; e.y = G.hero.y; e.brkCd = 0; G.hero.x = 300;
        requestAnimationFrame(hold);
      };
      hold();
    });
    await expect.poll(async () => {
      if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x');
      await page.waitForTimeout(100);
      return page.evaluate(() => window.__game.game.boss.state);
    }, { timeout: 20_000, intervals: [50] }).toBe('interrupted');
    await page.waitForTimeout(80); // a frame or two: both are drawn
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(80);
    const r = await page.evaluate(() => {
      const G = window.__game, v = G.view, n = G.nums.find((x: { v: string }) => x.v === '打断！');
      const yy = n ? v.top + n.y - n.z - 8 - n.t * 30 : null;
      return { banner: G.bannerBox, text: G.game.banner?.text ?? null, hit: yy === null ? null : { y: v.topPx + (yy - 9) * v.css, h: 18 * v.css }, phase: G.game.boss.phase };
    });
    console.log(`[143] ${tag} rage + interrupt: banner ${JSON.stringify(r.banner)} "${r.text}", 打断！ ${JSON.stringify(r.hit)}`);
    expect(r.phase).toBe(2);
    expect(r.text).toContain('狂暴了');
    expect(r.banner).not.toBeNull(); expect(r.hit).not.toBeNull();
    expect(r.banner!.y + r.banner!.h <= r.hit!.y || r.hit!.y + r.hit!.h <= r.banner!.y, 'the two lines apart').toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_143_rage.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

const LINE = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines['well.boon'][1] as string;
// BACKLOG 159 (SPEC M5.5 验收“气泡不压连击数”): the hero by the view's right edge says a line with a 24 combo up, jumping so the
// bubble would come up right on the count: the drawn bubble keeps off the drawn count.
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: a speech bubble keeps off the combo count`, async ({ browser }) => {
    const { ctx, page } = await open(browser, vp, mobile, { ...BASE, cleared: 7, lv: 30, exp: 0 });
    const errors = collectErrors(page, `${tag} `);
    await departTo(page, 0, mobile);
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = true; window.__game.game.frozen = true; });
    const seen: { dodged: boolean; hit: boolean }[] = [];
    for (const z of [0, 20, 40, 60, 80, 100]) {
      const r = await page.evaluate(async ([up, text]) => {
        const G = window.__game, v = G.view, h = G.hero;
        G.game.combo = 24; G.game.comboT = 5; G.game.banner = null;
        h.x = Math.round(G.game.camX) + v.x0 + v.w - 30; h.z = up;
        G.game.talk = [{ key: 'well.boon', who: 'hero', text, ent: h, t: 0.5, dur: 3 }];
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const b = G.state().bubble, c = G.comboBox;
        return { b, c };
      }, [z, LINE] as const);
      expect(r.b, `bubble at z ${z}`).not.toBeNull(); expect(r.c).not.toBeNull();
      const b = r.b!, c = r.c!;
      const hit = b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h;
      expect(hit, `z ${z}: ${JSON.stringify(r)}`).toBe(false);
      seen.push({ dodged: b.x < c.x + c.w && c.x < b.x + b.w && b.y >= c.y + c.h - 1 && b.y <= c.y + c.h + 12, hit });
    }
    expect(seen.some((s) => s.dodged), 'at some height it had to move down off the count').toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_159_bubble.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

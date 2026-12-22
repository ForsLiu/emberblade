import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 163 (SPEC M6 4.): 影子碎片. 旧矿坑's first room is fought clear, the 影子孩子 comes out of the corner by the way in,
// the hero shows it three different skills with real keys (real touch buttons on the phones) and it runs into their
// shadow: one shard, saved. The same dungeon again: no child. An older save hears 皮普 pass 奥娜's words on, once.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const kid = (page: Page) => page.evaluate(() => window.__game.state().shade as { x: number; phase: string; left: number; learned: number; seen: string[] } | null);
const guide = (page: Page) => page.evaluate(() => window.__game.state().town?.guide.key ?? null);
/** Freezes the game on the first frame `cond` (of the child `r` and the hero as it copies them, `p`) holds. */
const freezeWhen = (page: Page, cond: string): Promise<void> => page.evaluate((c) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('r', 'p', `return ${c}`) as (r: unknown, p: unknown) => boolean, t0 = performance.now();
  const check = () => {
    const r = G.ents.find((m: { prop?: { kind: string } }) => m.prop?.kind === 'shade')?.prop.kid;
    if (r && r.past.length && f(r, r.past[0].h)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12000) fail(new Error(`${c} never happened`)); else requestAnimationFrame(check);
  };
  check();
}), cond);
const thaw = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
async function shot(page: Page, name: string): Promise<void> { await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/${name}.png` }); }

/** The room's real fight won by the auto-fighter (the walking one, so it has not reached the door yet when it stops). */
async function clearRoom(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => {
    const G = window.__game; G.auto(true, { style: 'walk' });
    const check = () => { if (G.game.cleared) { G.auto(false); done(); } else requestAnimationFrame(check); };
    check();
  }));
}

for (const [tag, vp, mobile, branch, skills] of [
  ['d', VIEWPORTS.desktop, false, 'saint', ['rise', 'rift', 'arc']], ['l', VIEWPORTS.landscape, true, 'blood', ['rise', 'cleave', 'arc']], ['p', VIEWPORTS.portrait, true, 'rune', ['rise', 'iceCircle', 'arc']],
] as const) {
  test(`${tag}: 旧矿坑's 影子孩子 learns three skills shown with real presses (${branch})`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch, flags: { ...FIXTURE.flags, seen: ['master.' + branch] } });
    await openGame(page);
    await press(page, '#tCont', mobile);
    // awake before 奥娜 had the line: 皮普 passes it on during this stay
    await expect.poll(() => guide(page)).toBe('town.shadow');
    await shot(page, `${tag}_163_town`);

    await page.evaluate(() => window.__game.seed(163));
    await departTo(page, 1, mobile);
    await clearRoom(page);
    await expect.poll(async () => (await kid(page))?.phase).toBe('watch');
    // the hero near the way in, as after a fight there, the skills the auto-fighter used ready again; from here on only real presses
    await page.evaluate(() => { const h = window.__game.hero; Object.assign(h, { x: 162, y: 214, vx: 0, state: 'idle', move: null, face: -1 }); for (const k in h.cds) h.cds[k] = 0; });
    await freezeWhen(page, 'r.t > 0.5'); await shot(page, `${tag}_163_out`); await thaw(page);
    for (let i = 0; i < skills.length; i++) {
      const k = skills[i], idle = () => page.evaluate(() => window.__game.hero.state === 'idle');
      await expect.poll(idle).toBe(true);
      const seen = freezeWhen(page, `p.mkey === '${k}' && p.mt > 0.12`);
      await pressSkill(page, k, mobile);
      await seen; await shot(page, `${tag}_163_copy${i + 1}_${k}`); await thaw(page);
      expect((await kid(page))!.seen).toEqual(skills.slice(0, i + 1));
      if (i < 2) await expect.poll(async () => (await kid(page))?.learned).toBe(i + 1);
    }
    await freezeWhen(page, "r.phase === 'run' && r.pt > 0.25"); expect((await kid(page))!.learned).toBe(3); await shot(page, `${tag}_163_run`); await thaw(page);
    await expect.poll(() => page.evaluate(() => window.__game.save.flags.shards)).toEqual(['buck']);
    expect(await kid(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.stored().flags.shards)).toEqual(['buck']);
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
    await page.waitForTimeout(500); await shot(page, `${tag}_163_rim1`);
    await page.evaluate(() => window.__game.flags({ shards: ['buck', 'harold', 'foreman', 'baul', 'reynard', 'cyrus', 'victor', 'selene', 'augustine'] }));
    await shot(page, `${tag}_163_rim9`);
    await page.evaluate(() => window.__game.flags({ shards: ['buck'] }));

    // the same dungeon again: nobody in the corner; back in town the line is not said twice
    await page.evaluate(() => { window.__game.goto('town'); });
    await expect.poll(() => guide(page)).toMatch(/^town\.hole/);
    await departTo(page, 1, mobile);
    await clearRoom(page);
    expect(await kid(page)).toBeNull();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

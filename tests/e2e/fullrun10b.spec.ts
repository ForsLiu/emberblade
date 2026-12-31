import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, fastFights, newMobilePage, openGame, press, SECOND, SHOTS, THIRD, VIEWPORTS, walkTo } from './helpers';
import { END_TITLE, story } from './storyRun';

// BACKLOG 310 — the last gate of M10 (SPEC “M10 验收”, e2e 总测试), on from fullrun10.spec.ts, as fullrun9b.spec.ts for the 魔法师: one branch of the 刺客 per screen, from the save the game stored after 拜师 (tests/fixtures/ch1knife.json: only its branch and with it the skill bar are changed, and 《新月》's run has the five 影子碎片: finding them is echo165.spec.ts's) by the real buttons: 王道关 → 星塔 →
// 审判庭地牢 → 镜湖 → 星阶 → 观星台 → 天洞 → an ending and the credits (storyRun.ts); then from that save 巡井, 捞星 and 探底, one trip each and each to its own result.
type E = any;
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1knife.json', 'utf8')) as E;
const GEAR = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).gear as { lampX: number; lampY: number; lampR: number; shaftX: number };
const SKILLS = JSON.parse(fs.readFileSync('data/skills.json', 'utf8')) as Record<string, { cls?: string; school: string }>;
/** The skill bar as 拜师 leaves it: what everybody has, then this branch's own three (the fixture's is 影舞者's). */
const COMMON = ['sweep', 'smoke', 'knifeFan', 'jabs'], OWN = { raven: ['slipBehind', 'hookChain', 'imprint'], venom: ['detonate', 'fang', 'sand'], hunter: ['brand', 'beartrap', 'arrowRain'] } as const;
/** 营火 the auto-fighter lights only below half its HP (data/skills.json `bot.hurt`), and the HP is kept above that here: so it goes by its own key, in the well. */
const BY_HAND = ['campfire'];
const st = (page: Page): Promise<E> => page.evaluate(() => window.__game.state());

for (const [tag, vp, tap, branch, end] of [['d', VIEWPORTS.desktop, false, 'venom', 'star'], [...SECOND, 'hunter', 'moon'], [...THIRD, 'raven', 'cut']] as const) {
  test(`${tag}: the 刺客 (${branch}) from 拜师 to ${END_TITLE[end].title}, then the three ways down the well`, async ({ browser }) => {
    test.setTimeout(2_100_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap), pic = (n: string) => page.screenshot({ path: `${SHOTS}/${tag}_full10b_${n}.png` });
    await page.goto('./'); await page.evaluate((r) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify(r)); }, { ...FIXTURE, slots: [{ ...FIXTURE.slots[0], branch, bar: [...COMMON, ...OWN[branch], ...Array(7).fill(null)], fresh: [], flags: { ...FIXTURE.slots[0].flags, shards: end === 'moon' ? ['buck', 'harold', 'foreman', 'baul', 'reynard'] : [] } }, null, null, null, null, null] });
    await openGame(page); await fastFights(page); await page.evaluate((n) => window.__game.seed(n), 1011); await go('#tCont');

    // chapter 2, the 镜湖, 天洞
    await story(page, ctx, tap, { tag: `${tag}_10b`, branch, cut: false, end });
    const save: E = await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('ember-trial-roster')!); return o.slots[o.last]; }); // as it was stored
    expect([save.cls, save.branch, save.beat, save.over, save.endings, save.flags.awakened, save.well.open]).toEqual(['assassin', branch, true, true, [end], true, true]);
    for (const who of ['amy', 'mag', 'selene']) expect(save.flags.rescued[who], who).toBe(true);
    const own = Object.keys(SKILLS).filter((k) => SKILLS[k].school === branch); // this branch's, all learned by now and cast on the way
    for (const k of own) { expect(save.bar, `${k} learned`).toContain(k); if (!BY_HAND.includes(k)) expect(save.uses[k] ?? 0, `${k} used`).toBeGreaterThan(0); }
    expect(Object.keys(save.uses).filter((k) => ['swordsman', 'gunner', 'mage'].includes(SKILLS[k]?.cls ?? ''))).toEqual([]);

    // the well from that save, as after a reload (which forgets the seed: without one each run draws its own floors, now and then elites that take
    // minutes, and 捞星's 夜雾 may end the trip first: CI, PR 273; so each trip below is given one)
    await openGame(page); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // his last blow may be a long one (the 解放), and the lamp takes him home after one second in its light, whatever he is at (CI, PR 336): with floors still to go he is set beside it as it lights up
    const cleared = (d: number, last: boolean) => page.waitForFunction(([n, end, x, R]) => { const G = window.__game, w = G.state().well as E; if (!w || w.d !== n || !(w.lit || w.cage)) return false; G.speed(1); G.auto(false); for (const k in G.inp.held) G.inp.held[k] = false; if (!end && Math.abs(G.hero.x - x) <= R) G.hero.x = x + R + 20; return true; }, [d, last, GEAR.lampX, GEAR.lampR] as const, { polling: 'raf', timeout: 240_000 });
    const fight = async (): Promise<void> => { await fastFights(page); await page.evaluate(() => { const G = window.__game; G.game.god = true; G.auto(true, { style: 'fast' }); }); };
    for (const [mode, name, seed] of [['rogue', '巡井', 1018], ['dig', '捞星', 1019], ['abyss', '探底', 1020]] as const) {
      await page.evaluate((n) => window.__game.seed(n), seed); // each trip its own floors, whatever the fights before it drew: a floor of the hardest elites took over 4 minutes (CI, PR 285)
      await go('#bWell'); await go(`.wlRow[data-mode="${mode}"] button[data-well]`); await expect.poll(async () => (await st(page)).well?.d ?? null).toBe(1);
      const floors = mode === 'rogue' ? 5 : 2;
      if (mode === 'rogue') for (const k of BY_HAND.filter((q) => own.includes(q))) { // before the auto-fighter takes over
        const code = await page.evaluate((q) => { const G = window.__game; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(q)][0] as string; }, k), was = await page.evaluate((q) => window.__game.save.uses[q] ?? 0, k);
        await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press(code);
        await expect.poll(() => page.evaluate((q) => window.__game.save.uses[q] ?? 0, k), { message: `${k} by its key` }).toBe(was + 1);
        await expect.poll(() => page.evaluate(() => (window.__game as E).campfires.length)).toBeGreaterThan(0); await pic(k);
      }
      for (let d = 1; d <= floors; d++) {
        await fight(); await cleared(d, d === floors); await expect.poll(() => page.evaluate((end) => { const h = window.__game.hero; if (end && window.__game.state().mode === 'result') return 'free'; /* home already: checked below */ return h.z <= 0 && ['idle', 'walk', 'run'].includes(h.state) ? 'free' : `${h.state} ${h.mkey} ${h.mt} z ${h.z}, ${window.__game.state().mode}`; /* what he is at, should it fail (CI, PR 317) */ }, d === floors), { timeout: 10_000 }).toBe('free');
        if (d === floors) break;
        const key = await page.evaluate((x) => (window.__game.hero.x > x ? 'ArrowLeft' : 'ArrowRight'), GEAR.shaftX);
        await page.keyboard.down(key); await expect.poll(async () => (await st(page)).well?.d, { timeout: 30_000 }).toBe(d + 1); await page.keyboard.up(key);
      }
      // home by the lamp, on foot (he may be in its light, and home, before he stands on the spot itself)
      await pic(`${mode}_lamp`); await walkTo(page, GEAR.lampX, GEAR.lampY, 10).catch(async (e) => { if ((await st(page)).mode === 'play') throw e; });
      await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 }); await page.evaluate(() => { window.__game.game.god = false; });
      await expect(page.locator('#rLine')).toHaveText(new RegExp(`^.+下了百星井（${name}），.+后归来。$`));
      await expect(page.locator('#rRecap')).toContainText(mode === 'rogue' ? '巡完了五层。' : mode === 'dig' ? '从第 2 层带出来' : /下到了第 2 层。|比上回深了 2 层。/);
      expect((await page.evaluate(() => window.__game.stats().well as { d: number; end: string }[])).map((r) => r.end)).toEqual([...Array(floors - 1).fill('down'), 'home']);
      await pic(mode); await go('#rNext'); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    expect((await st(page)).wellSave).toMatchObject({ best: 2, dig: 2 });
    expect(errors).toEqual([]); await ctx.close();
  });
}

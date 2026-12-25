import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 224: the 枪手's own six 残光. In the 修炼场, each branch's two by real keys (desktop) and fingers (portrait), pictures to look at (docs/ART.md
// 残光的特效); then 巡井 by its real buttons: 双枪客 goes down, clears floors until one of his own floats up, and takes it in with a real shot.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle') as Promise<void>;
const tally = (page: Page, id: string): Promise<number> => page.evaluate((k) => ((window.__game.stats() as E).boons[k]?.n ?? 0) as number, id);
/** Branch `b` with its two ticked on, `dx` px off the post, everything ready. */
async function setUp(page: Page, b: string, ids: string[], dx: number): Promise<void> {
  await page.evaluate(([br, list, d]) => {
    const G = window.__game as E; G.branch(br); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); for (const id of list as string[]) G.boon(id);
    const p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - (d as number); h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; h.backCd = 0;
  }, [b, ids, dx] as const); await idle(page);
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 余温, 压膛, 备件, 拧紧, 满膛, 回马枪; one of his own in 巡井`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap), evade = (k: 'back' | 'roll') => (tap ? page.locator(`.b[data-a="${k}"]`).tap() : page.keyboard.press(k === 'back' ? 'KeyZ' : 'KeyC'));
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo); await page.evaluate(() => window.__game.cls('gunner')); if (!tap) await page.click('#dkToggle');
    // 重炮手: the shell that fills the heat locks it (压膛), then 排热冲击 leaves its ring of fire (余温)
    await setUp(page, 'cannon', ['embers', 'backfire'], 60); await page.evaluate(() => { (window.__game as E).heat(95); });
    const boom = shot(page, `G.stats().boons.backfire?.n === 1`, `224_${tag}_backfire`); await pressSkill(page, 'bigShot', tap); await boom; await idle(page);
    await page.evaluate(() => { const G = window.__game as E, p = G.ents.find((e: E) => e.kind === 'post'); G.hero.x = p.x - 34; }); const fire = shot(page, `s.boonGun.embers === 1 && h.state === 'idle'`, `224_${tag}_embers`); await pressSkill(page, 'vent', tap); await fire; await expect.poll(() => page.evaluate(() => (window.__game.stats() as E).boons.embers.dmg)).toBeGreaterThan(0);
    // 发条师: rolled past, the 炮台 fires at once (拧紧); run down, it leaves its cog (备件), picked up by walking
    await setUp(page, 'clock', ['spareParts', 'tighten'], 120); await pressSkill(page, 'turret', tap); await expect.poll(async () => page.evaluate(() => (window.__game.state() as E).machines.length)).toBe(1); await idle(page);
    await page.waitForFunction(() => { const q = (window.__game.state() as E).machines[0]; return q.left < q.life * 0.6; }, null, { timeout: 20_000 }); await page.evaluate(() => { const G = window.__game as E, q = G.state().machines[0]; G.hero.x = q.x - 40; G.hero.y = q.y; G.hero.face = 1; });
    const tight = shot(page, `(G.stats().moves['拧紧']?.dmg ?? 0) > 0`, `224_${tag}_tighten`); await evade('roll'); await tight; await idle(page);
    const cog = shot(page, `s.boonGun.cogs === 1`, `224_${tag}_cog0`); await page.evaluate(() => { const G = window.__game as E; G.hero.x -= 90; }); await cog; await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/224_${tag}_cog.png` });
    await page.evaluate(() => { const G = window.__game as E; G.hero.x = G.state().boonGun.at + 40; }); await expect.poll(() => tally(page, 'spareParts')).toBe(0); await walkTo(page, await page.evaluate(() => (window.__game.state() as E).boonGun.at as number), await page.evaluate(() => window.__game.hero.y)); await expect.poll(() => tally(page, 'spareParts')).toBe(1);
    // 双枪客: a kind put in, six bullets with a small one each (满膛); a 后跳 with three ahead (回马枪)
    await setUp(page, 'pistol', ['topUp', 'partingShot'], 110); await pressSkill(page, 'ammo', tap); await expect.poll(() => page.evaluate(() => (window.__game.state() as E).swapOpen)).toBe(true); if (tap) await page.locator('#swapPad [data-w="glue"]').tap(); else await page.keyboard.press('ArrowLeft');
    await idle(page); const pair = shot(page, `G.projs.some((p) => p.boon === 'topUp' && p.t > 0.05)`, `224_${tag}_pair`); await pressSkill(page, 'fanfire', tap); await pair; await expect.poll(() => tally(page, 'topUp')).toBe(6); await idle(page);
    const part = shot(page, `h.mkey === 'back' && G.projs.filter((p) => p.src === '回马枪').length >= 2`, `224_${tag}_parting`); await evade('back'); await part; await expect.poll(() => tally(page, 'partingShot')).toBe(1); await idle(page);
    // 巡井, seed by seed until one of his own is among the first three
    await page.evaluate(() => { const G = window.__game; G.goto('title'); G.save.cls = 'gunner'; Object.assign(G.save.bag[G.save.worn.weapon], { id: G.D.equipment.findIndex((q: E) => q.name === '玛格的旧枪') }); Object.assign(G.save, { branch: 'pistol', cleared: 5, finished: true, started: true, lv: 20 }); G.fixSave?.(); G.bar('tidy'); G.wellShort(true); G.goto('town'); });
    let own: { x: number; y: number; id: string } | undefined;
    for (let i = 0; i < 12 && !own; i++) {
      await go('#ovTown button[data-act="well"]'); await go('.wlRow[data-mode="rogue"] button'); await expect.poll(() => page.evaluate(() => window.__game.state().well?.d ?? null)).toBe(1);
      await page.evaluate(() => { const G = window.__game; G.game.god = true; G.wave(99); }); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.prop?.kind === 'boon').length)).toBe(3);
      own = await page.evaluate(() => { const G = window.__game, e = G.ents.find((q: E) => q.prop?.kind === 'boon' && G.D.well.boons[q.prop.who].branch === 'pistol'); return e ? { x: e.x, y: e.y, id: e.prop.who as string } : undefined; });
      if (!own) await page.evaluate(() => window.__game.goto('town'));
    }
    expect(own, 'one of his own within twelve runs').toBeTruthy(); await walkTo(page, own!.x - 34, own!.y); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/224_${tag}_shard.png` });
    if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    await expect.poll(() => page.evaluate(() => window.__game.state().well.boons)).toEqual([own!.id]); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/224_${tag}_taken.png` });
    expect(errors).toEqual([]); await ctx.close();
  });
}

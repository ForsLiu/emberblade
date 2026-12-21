import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 153 (SPEC M5.5 残光总表, docs/ART.md 残光的特效): in the 修炼场 with 回锋, 碎星, 连冲 and 连珠 ticked on, by the
// real keys: a 完美格挡 against the 还手 post sends 回锋's long light through the skeleton behind it; a 冲刺斩 pressed again
// inside its window is a 连冲 dash with the starlight-gold afterimages; the combo reaching 30 bursts 连珠's ring. The game is
// frozen and stepped a frame at a time (the N key's stepper). The rules are in tests/unit/well153.test.ts; the screenshots
// are for looking at.

type Tally = Record<string, { n: number; dmg: number }>;
const tally = (page: Page): Promise<Tally> => page.evaluate(() => window.__game.stats().boons as Tally);
const codeOf = (page: Page, k: string) => page.evaluate((id) => { const G = window.__game, i = G.bar().indexOf(id); return G.D.skillbar.keys[i]?.[0] as string | undefined; }, k);

for (const [tag, vp] of [['d', VIEWPORTS.desktop]] as const) { // the 修炼场 (a dev tool) panel covers a phone's view: the desktop only
  test(`${tag}: 回锋's light, 连冲's afterimages, 连珠's ring in the 修炼场`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&seed=153');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => {
      const G = window.__game; G.dojo.set({ lv: 40, sel: G.state().dojo.posts[0].id, post: { hitBack: true }, hero: { learnAll: true, infMp: true } });
    });
    // ticked by the panel's real boxes (BACKLOG 159): off to begin with, on, off again, on
    const on = () => page.evaluate(() => Object.keys(window.__game.stats().boons));
    expect(await on()).toEqual([]);
    for (const id of ['riposte', 'shatter', 'dashChain', 'beads']) await page.locator(`#dkBoon_${id}`).click();
    expect(await on()).toEqual(['riposte', 'shatter', 'dashChain', 'beads']);
    await page.locator('#dkBoon_beads').click(); expect(await on()).toEqual(['riposte', 'shatter', 'dashChain']);
    await page.locator('#dkBoon_beads').click(); expect(await on()).toEqual(['riposte', 'shatter', 'dashChain', 'beads']);
    const step = async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
    };
    const stepUntil = async (what: string, fn: () => Promise<boolean>): Promise<void> => {
      for (let n = 0; n < 600; n++) { if (await fn()) return; await step(); }
      throw new Error(`${what}: not within 600 frames`);
    };
    const freeze = (on: boolean) => page.evaluate((f) => { window.__game.game.frozen = f; }, on);

    // 回锋: 格挡 pressed 0.1 s before the post's arm comes down; a skeleton stands behind the post
    await page.evaluate(() => window.__game.dojo.spawn('skeleton', { act: false }));
    await page.waitForFunction(() => window.__game.ents.some((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn'));
    const wind: number = await page.evaluate(() => window.__game.D.dojo.hitBack.mob.wind);
    await freeze(true);
    await page.evaluate(() => {
      const G = window.__game, p = G.ents.find((e: { kind: string }) => e.kind === 'post'), h = G.hero, s = G.ents.find((m: { foe?: object }) => m.foe);
      h.x = p.x - 30; h.y = p.y; h.face = 1; h.vx = 0; p.cd = 0; s.x = p.x + 90; s.y = p.y; s.hp = s.maxHp = 1e8;
    });
    await stepUntil('the post winds up', () => page.evaluate((w) => { const p = window.__game.ents.find((e: { kind: string }) => e.kind === 'post'); return p.state === 'wind' && p.st >= w - 0.1; }, wind));
    const guard = (await codeOf(page, 'guard'))!;
    await page.keyboard.down(guard); await step();
    await stepUntil('the 完美格挡', async () => ((await page.evaluate(() => window.__game.stats().guard.perfect)) as number) >= 1);
    await page.keyboard.up(guard);
    expect((await tally(page)).riposte?.n).toBe(1);
    await step(5);
    await page.screenshot({ path: `${SHOTS}/${tag}_153_riposte.png` });
    await stepUntil('the light reaches the skeleton', async () => ((await tally(page)).riposte?.dmg ?? 0) > 0);

    // 连冲: run (double tap), attack: a 冲刺斩; attack again 0.32 s into it: another dash
    await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: { kind: string }) => e.kind === 'post'); p.post.hitBack = false; G.hero.x = 200; G.hero.face = 1; });
    await step(30);
    await freeze(false);
    await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => window.__game.hero.state === 'run');
    await freeze(true);
    await page.keyboard.down('KeyX'); await step(); await page.keyboard.up('KeyX'); await page.keyboard.up('ArrowRight');
    await stepUntil('the 冲刺斩', () => page.evaluate(() => window.__game.hero.mkey === 'dash'));
    const cast: number = await page.evaluate(() => window.__game.hero.cast);
    await stepUntil('0.32 s into it', () => page.evaluate(() => window.__game.hero.mt >= 0.32));
    await page.keyboard.press('KeyX'); await step();
    await stepUntil('the 连冲 dash', () => page.evaluate((c) => window.__game.hero.cast === c + 1 && window.__game.hero.mkey === 'dash', cast));
    expect((await tally(page)).dashChain?.n).toBe(1);
    await step(4);
    await page.screenshot({ path: `${SHOTS}/${tag}_153_dashChain.png` });

    // 连珠: the combo at 29, one more hit by the attack key: the ring round the hero
    await stepUntil('the dash over', () => page.evaluate(() => window.__game.hero.state === 'idle'));
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, s = G.ents.find((m: { foe?: object }) => m.foe);
      s.x = h.x + 24; s.y = h.y; s.vx = 0; G.game.combo = 29; G.game.comboT = 1.8;
    });
    await page.keyboard.press('KeyX');
    await stepUntil('the ring', async () => ((await tally(page)).beads?.n ?? 0) >= 1);
    await step(4);
    await page.screenshot({ path: `${SHOTS}/${tag}_153_beads.png` });
    await freeze(false);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

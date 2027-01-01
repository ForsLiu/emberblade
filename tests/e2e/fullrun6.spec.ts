import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, fastFights, newMobilePage, openGame, press, SECOND, SHOTS, THIRD, VIEWPORTS } from './helpers';
import { choice, handOf, type End } from './shadowHand';

// The M6 run (SPEC M6 验收·第一段, BACKLOG 171): from the 第二章结尾 save fixture (tests/fixtures/ch3start.json: 观星台 beaten,
// Lv41, twelve lit, five 影子碎片, `uses` counted, 百星井's deep ways shut) to an ending, loaded the way a player would (the
// roster in storage, 继续 on the title), everything but the fighting by real buttons, keys and touches:
// 1. 落星镇: the master's word this stay, 玛格's town.hole on the next; 捞星 and 探底 locked; 出发 → 终幕《天洞》 → 天洞.
// 2. Its two rooms and 你的影子 by the auto-fighter, from full HP to none: the shadow's three are the skills used most; at its
//    first 夜潮 the auto-fighter steps aside and the hero just stands there, so 老霍克's lamp stops it (its name, its line).
// 3. It kneels: hands off, the three spots light up; real arrow keys or the joystick, the real attack and jump keys: desktop
//    剑圣《斩影》, landscape 血刃《归天》, portrait 灵阵师《新月》.
// 4. The ending's words page by page, the result (继续), the credits with the twelve, the title, 继续: 捞星 and 探底 open, the
//    roster card, the book. The desktop run goes down once more for 《归天》: not seen before, so 继续 and the credits again;
//    then every panel of 落星镇, with 月 in none of them nor in anything drawn on the canvas (《新月》 never seen).
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
type Line = string | { if: string; say: string };
const ENDINGS = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')) as Record<End, { title: string; pages: Line[][] }> & { lamps: string[]; world: Line[][] };
const PEOPLE = JSON.parse(fs.readFileSync('data/people.json', 'utf8')) as Record<string, { name: string }>;
const COPIES = Object.keys(JSON.parse(fs.readFileSync('data/bosses.json', 'utf8')).shadow.copies);
/** What this hero cast on the way here, by branch: the three on top are not the ones the branch falls back on. */
const USES = {
  blood: { meteor: 160, bloodRush: 130, spin: 110, cleave: 60, rise: 40 },
  rune: { requiem: 160, plagueCircle: 130, deathKnight: 110, iceCircle: 60, fireCircle: 40 },
  saint: { rift: 160, wheel: 130, draw: 110, slash: 60, flurry: 40 },
} as const;
const WORLD = { blood: '乌尔夫说，北境今年的雪是温的。', rune: '莫甘说，剑冢里的人都睡着了。', saint: '凯瑟琳在院里，给你留了个剑架。' } as const;
const FELL = [3, 1, 4];

const st = (page: Page) => page.evaluate(() => window.__game.state());
const shot = async (page: Page, name: string) => { await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
interface Seen { lines: string[]; lamps: string[]; three: string[]; uses: Record<string, number> }
/** Notes from now on every bubble line and lamp name shown, and the three skills the shadow took with the casts counted as it came in. */
const watch = (page: Page) => page.evaluate(() => {
  const G = window.__game, w = window as unknown as { __seen6: Seen; __seenOn?: boolean }; w.__seen6 = { lines: [], lamps: [], three: [], uses: {} };
  if (w.__seenOn) return; w.__seenOn = true;
  const look = () => {
    const S = w.__seen6, s = G.state(), k = s.bubble?.key;
    if (k && S.lines.at(-1) !== k) S.lines.push(k);
    if (s.lampName && S.lamps.at(-1) !== s.lampName) S.lamps.push(s.lampName);
    if (!S.three.length && s.shadow) { S.three = s.shadow.copies; S.uses = { ...G.save.uses }; }
    requestAnimationFrame(look);
  };
  look();
});
/** Every text drawn on a canvas from now on that has 月 in it (SPEC M6 验收·文案); set before the game loads. */
const watchCanvas = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __moon: string[]; __drawn: number }; w.__moon = []; w.__drawn = 0;
  const P = CanvasRenderingContext2D.prototype;
  for (const k of ['fillText', 'strokeText'] as const) { const f = P[k]; P[k] = function (this: CanvasRenderingContext2D, t: string, ...a: unknown[]) { w.__drawn++; if (String(t).includes('月')) w.__moon.push(String(t)); return (f as (...q: unknown[]) => void).call(this, t, ...a); } as never; }
});
/** All the words in the page, those behind and in closed panels too, and what the canvas drew: none has 月. */
const noMoon = async (page: Page) => {
  expect(await page.evaluate(() => (document.body.textContent ?? '').match(/.{0,8}月.{0,8}/g) ?? [])).toEqual([]);
  const c = await page.evaluate(() => { const w = window as unknown as { __moon: string[]; __drawn: number }; return [w.__moon, w.__drawn > 0]; }); expect(c).toEqual([[], true]);
};
const seen = (page: Page) => page.evaluate(() => (window as unknown as { __seen6: Seen }).__seen6);

for (const [tag, vp, mobile, branch, end] of [['d', VIEWPORTS.desktop, false, 'saint', 'cut'], [...SECOND, 'blood', 'star'], [...THIRD, 'rune', 'moon']] as const) {
  test(`${tag}: 终幕 from the 第二章结尾 save — 落星镇, 天洞, 你的影子, ${ENDINGS[end].title}, the credits, home again (${branch})`, async ({ browser }) => {
    test.setTimeout(900_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), hand = await handOf(ctx, page, mobile);
    /** 出发 → 天洞 → its rooms → the shadow down → `e` struck by hand → the words, the result, the credits, the title. */
    const down = async (e: End, name: string, first: boolean): Promise<void> => {
      await press(page, '#ovTown button[data-act="depart"]', mobile);
      await expect(page.locator('#dgList')).toContainText('终幕《天洞》');
      const b = page.locator('#dgList button[data-dg="10"]'); await expect(b).toHaveText('天洞'); await b.scrollIntoViewIfNeeded(); await shot(page, `${name}_select`);
      await press(page, '#dgList button[data-dg="10"]', mobile);
      await expect.poll(async () => (await st(page)).mode).toBe('play');
      await watch(page);
      const said = await page.evaluate(() => window.__game.save.flags.seen as string[]), order = [...ENDINGS.lamps.filter((k) => !said.includes('lamp.' + k)), ...ENDINGS.lamps.filter((k) => said.includes('lamp.' + k))];
      expect(order[0] === 'hock').toBe(first);
      await page.evaluate(() => {
        const G = window.__game; G.save.flags.seen.push('boss.eyed'); /* (he stands waiting for the 夜潮 and would say so: one line at a time, the lamp's would give way; BACKLOG 312) */ G.auto(true, { style: 'fast' });
        let lamp = false;
        const look = () => {
          const b = G.game.boss, shadow = b?.bid === 'shadow';
          if (G.game.choice) { G.auto(false); return; } // hands off as it kneels
          // the first 夜潮: the hero stands where they are until the lamp has met it; before it, hands off from 85% HP down (knights and circles go on; its
          // line at half would be up as the lamp comes, and only one line is said at a time), the HP kept up as the auto-fighter does
          if (shadow && !lamp && b.state === 'wind' && b.mv === 'tide') { lamp = true; G.auto(false); }
          else if (shadow && !lamp && b.hp < b.maxHp * 0.85 && G.state().bot) G.auto(false);
          else if (shadow && lamp && !G.state().bot && G.stats().shadow.tide.lamps.length && b.state === 'bent' && b.st > 1.2) G.auto(true, { style: 'fast' });
          if (shadow && !G.state().bot && !G.hero.dead) G.hero.hp = Math.max(G.hero.hp, G.hero.maxHp * 0.5);
          requestAnimationFrame(look);
        };
        look();
      });
      // 你的影子: its words, its three, then the first lamp
      await expect.poll(async () => (await st(page)).shadow?.copies?.length ?? 0, { timeout: 240_000, intervals: [200] }).toBe(3);
      await page.waitForFunction(() => { const b = window.__game.game.boss; return b?.state === 'bent' && b.st > 0.3; }, undefined, { polling: 'raf', timeout: 120_000 });
      await page.screenshot({ path: `${SHOTS}/${name}_lamp.png` });
      await expect.poll(async () => !!(await choice(page)), { timeout: 120_000, intervals: [100] }).toBe(true);
      const s = await seen(page), top = Object.entries(s.uses).filter(([k]) => COPIES.includes(k)).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([k]) => k);
      expect(s.three, JSON.stringify(s.uses)).toEqual(top); expect(top).toEqual(Object.keys(USES[branch]).slice(0, 3));
      if (first) for (const k of ['hole.no', 'hole.reply']) expect(s.lines, k).toContain(k);
      expect(s.lines).toContain('lamp.' + order[0]); expect(s.lamps[0]).toBe(`${PEOPLE[order[0]].name}的灯`);
      const spent = await page.evaluate(() => window.__game.stats().shadow.tide.lamps as string[]);
      expect(spent.length).toBeGreaterThanOrEqual(1); expect(spent, 'one a tide, who has not spoken yet first').toEqual(order.slice(0, spent.length));

      // hands off: the three spots light up; there with real keys, and the blow
      await expect.poll(async () => { const c = await choice(page); return c.phase === 'lit' && c.t > 0.7; }, { timeout: 30_000 }).toBe(true);
      await page.screenshot({ path: `${SHOTS}/${name}_lit.png` });
      expect((await choice(page)).open).toBe(true);
      expect(await page.evaluate(() => window.__game.stats().maxLock), 'the whole trip up to the last blow').toBeLessThanOrEqual(3);
      await hand.strike(e);
      expect((await st(page)).bubble?.key).toBe('end.' + e);
      await expect.poll(async () => (await choice(page))?.t ?? 99, { intervals: [50] }).toBeGreaterThan(3); await page.screenshot({ path: `${SHOTS}/${name}_show.png` });

      // the words, a page a click
      await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 });
      expect(await page.evaluate(() => window.__game.stats().maxLock)).toBeLessThanOrEqual(8.05);
      const read: string[] = [];
      for (let i = 0; i < 14 && (await st(page)).scene === 'ovStory'; i++) {
        await expect(page.locator('#sTitle')).toHaveText(ENDINGS[e].title);
        read.push(...(await page.locator('#sLine').textContent())!.split('\n'));
        await page.waitForTimeout(450); await press(page, '#ovStory', mobile); // a page holds 0.4 s against mashing
      }
      const own = ENDINGS[e].pages.flat().map((l) => (typeof l === 'string' ? l : l.say)), fell = await page.evaluate(() => window.__game.save.forgotLog.length as number);
      expect(read.slice(0, own.length)).toEqual(own);
      const holds: Record<string, boolean> = { king: true, tilly: true, allLit: true, someLit: false, cage: true, heard: true, waited: true, blood: branch === 'blood', rune: branch === 'rune', saint: branch === 'saint', fell: true, neverFell: false };
      const world = ENDINGS.world.flat().filter((l) => typeof l === 'string' || holds[l.if]).map((l) => (typeof l === 'string' ? l : l.say).replaceAll('{人数}', '十二').replaceAll('{次数}', String(fell)).replaceAll('{名字}', '诺瓦'));
      expect(read.slice(own.length)).toEqual(world); expect(world).toContain(WORLD[branch]);
      expect(fell).toBe(FELL.length); expect(world.at(-2)).toBe(`你一共陨落了 ${fell} 次，忘了 ${fell} 件小事。`);

      // the result of an ending not seen before: 继续, nothing else (docs/STORY.md 结算（终幕）); the credits; the title
      await expect(page.locator('#ovResult')).toHaveClass(/show/); await shot(page, `${name}_result`);
      await expect(page.locator('#rRecap')).toContainText('影子用了你的'); await expect(page.locator('#rRecap')).toContainText('个人替你举了灯');
      await expect(page.locator('#ovResult button')).toHaveCount(1); await expect(page.locator('#rNext')).toHaveText('继续');
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovCredits')).toHaveClass(/show/);
      expect(await page.locator('#crNames span').allTextContents()).toEqual(ENDINGS.lamps.map((k) => PEOPLE[k].name));
      await expect(page.locator('#crLast')).toHaveText('别让灯灭了。');
      await press(page, '#ovCredits', mobile); await expect.poll(() => page.locator('#ovCredits .panel').evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).f)).toBe(0);
      await press(page, '#ovCredits button[data-act="title"]', mobile);
      await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    };
    /** 皮普的本子, 看过的结局. */
    const book = async (ends: End[]): Promise<void> => {
      await press(page, '#ovTown button[data-act="book"]', mobile);
      expect(await page.locator('#bkEnds li').allTextContents()).toEqual([...(['star', 'cut', 'moon'] as const).map((k) => (ends.includes(k) ? ENDINGS[k].title : '——')), '——', '影子碎片：5 块']);
      await shot(page, `${tag}_full6_book${ends.length}`); await press(page, '#ovBook button[data-act="town"]', mobile);
    };

    await watchCanvas(page);
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch, uses: USES[branch], forgotLog: FELL, flags: { ...FIXTURE.flags, seen: ['lake.shadow'] } });
    await openGame(page); await fastFights(page);

    // 1. the master's word; out to the title and in again: the way to 天洞
    await press(page, '#tCont', mobile);
    await expect.poll(async () => (await st(page)).town?.guide.key ?? null).toBe('master.' + branch); await shot(page, `${tag}_full6_master`);
    await press(page, '#ovTown button[data-act="title"]', mobile); await press(page, '#tCont', mobile);
    await expect.poll(async () => (await st(page)).town?.guide.key ?? null).toBe('town.hole');
    await press(page, '#bWell', mobile);
    for (const m of ['dig', 'abyss']) await expect(page.locator(`#wlRows button[data-well="${m}"]`)).toBeDisabled();
    await press(page, '#ovWell button[data-act="town"]', mobile);

    // 2, 3
    await down(end, `${tag}_full6`, true);

    // 4. the card on the roster, 落星镇 with the well open, the book
    await press(page, '#ovTitle button[data-act="new"]', mobile); await expect(page.locator('#rsCards [data-slot="0"]')).toContainText('已通关');
    await press(page, '#ovRoster button[data-act="title"]', mobile); await press(page, '#tCont', mobile);
    await expect.poll(async () => (await st(page)).town?.guide.key ?? null).toBe('town.over');
    await press(page, '#bWell', mobile);
    await expect(page.locator('#wlLine')).toContainText('冬至一过，井又深了一截。');
    for (const m of ['dig', 'abyss']) await expect(page.locator(`#wlRows button[data-well="${m}"]`)).toBeEnabled();
    await press(page, '#ovWell button[data-act="town"]', mobile);
    await book([end]);

    if (tag === 'd') {
      await down('star', 'd_full6_again', false);
      await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await book(['cut', 'star']);
      // every panel of 落星镇, 《新月》 never seen: the word for the moon nowhere, on the canvas since the page loaded either
      const home = async () => { await page.evaluate(() => window.__game.goto('town')); await expect(page.locator('#ovTown')).toHaveClass(/show/); };
      await noMoon(page);
      for (const act of ['depart', 'equip', 'skills', 'forgePanel', 'shopPanel', 'well', 'book', 'help', 'dojo', 'change']) {
        if (act === 'change') { await openGame(page, '?dev'); await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/); } // only with ?dev (BACKLOG 191)
        await press(page, `#ovTown button[data-act="${act}"]`, mobile);
        await expect(page.locator('#ovTown'), act).not.toHaveClass(/show/); await page.waitForTimeout(300); await noMoon(page); await home();
      }
    } else if (end !== 'moon') await noMoon(page);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

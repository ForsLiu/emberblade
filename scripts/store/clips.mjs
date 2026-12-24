// The three clips: played with real keys at the game's own speed and filmed as they go (SPEC M7 10.: 5 to 8 seconds each).
import { AWAKEN, breakHarold, dueEpic, pickSword, SAINT, upTo } from './shots.mjs';
import { wait } from './stage.mjs';

/** In play: skill `id` as soon as the hero is free. */
const next = async (s, id) => { await s.when((G) => !G.hero.mkey); await s.skill(id); };
export const REELS = {
  async break(s) {
    await breakHarold(s); const f = await s.film(); await f.on(); await s.hold(false);
    await wait(420); await s.skill('rise'); await s.when((G) => G.game.boss.state === 'interrupted'); await wait(300);
    for (const k of ['cleave', 'arc', 'spin']) { await s.when((G) => !G.hero.mkey); await s.face(); await s.skill(k); await wait(120); }
    await s.when((G) => !G.hero.mkey); await s.face(); await s.page.keyboard.down('KeyX'); await wait(1300); await s.page.keyboard.up('KeyX');
    await s.when((G) => !G.hero.mkey); await s.face(); await s.skill('meteor'); await wait(1500); return f.end();
  },
  async awaken(s) {
    await s.open(upTo(10, 41, 'blood')); const f = await s.film();
    await AWAKEN.blood(s); await s.skill('bloodStar'); await s.step(6); await f.on(); await s.hold(false); await s.when((G) => !G.hero.mkey);
    await s.run(() => { const G = window.__game; G.awakeSet({ store: G.hero.maxHp * 2 + 1 }); }); await wait(250); await s.skill('bloodStar'); await wait(1150); await f.off();
    await s.run(() => { const G = window.__game; G.branch('rune'); G.bar('tidy'); });
    await AWAKEN.rune(s); await s.skill('commander'); await s.step(6); await f.on(); await s.hold(false);
    await next(s, 'iceCircle'); await next(s, 'commander'); await wait(1000); await f.off();
    await s.run(() => { const G = window.__game; G.branch('saint'); G.bar('tidy'); });
    await AWAKEN.saint(s); await s.skill('swordField'); await s.until('the ring', (G) => G.state().awake?.id === 'swordField'); await s.free();
    for (const w of ['tachi', 'dual']) { await pickSword(s, w); await s.step(70); }
    await s.place(SAINT); await f.on(); await s.hold(false); await s.skill('swordField'); await wait(2800); return f.end();
  },
  async drop(s) {
    await dueEpic(s); const f = await s.film(); await f.on(); await s.hold(false);
    await wait(700); await s.skill('arc'); await s.when((G) => G.items.some((i) => i.shown && G.D.equipment[i.v].tier === 4)); await wait(3900); return f.end();
  },
};

// The key pictures that come out of the game itself (docs/ART.md 关键画面怎么出图): the 480×270 picture without the HUD.
import { upTo } from './shots.mjs';

export const KEYS = {
  async K1(s) { await s.open(); await s.hold(); },
  async K4(s) { await s.open(); await s.town(); },
  async K5(s) {
    await s.open(upTo(2, 13)); await s.enter(2, 2);
    await s.run(() => { const G = window.__game; for (const e of G.ents) if (e.kind !== 'prop') e.remove = true; G.game.wave = 99; }); // 哈罗德 is not there yet
    await s.run(() => { Object.assign(window.__game.hero, { x: 776, y: 230, face: 1 }); window.__game.game.camX = 560; });
  },
  async K6(s) {
    const save = upTo(8, 35, 'saint'); await s.open({ ...save, flags: { ...save.flags, awakened: false } });
    await s.run(() => { const G = window.__game; G.lake(); G.auto(true); }); await s.when((G) => G.state().lake?.show >= 1.4); await s.hold(); await s.quiet();
  },
  async K7(s) {
    await s.open({ ...upTo(5, 20, 'blood'), finished: false }); await s.run(() => window.__game.gate()); await s.when((G) => !!G.state().gate && G.game.time > 0.3); await s.hold();
    await s.run(() => { const G = window.__game, p = G.state().gate.pole; Object.assign(G.hero, { x: p.x - 34, y: 226, face: 1 }); G.game.camX = Math.max(0, p.x - 240); }); await s.quiet();
  },
  async K8(s) {
    await s.open(upTo(7, 31, 'blood')); await s.enter(7, 3); await s.until('he can fight', (G) => ['idle', 'walk'].includes(G.game.boss.state)); await s.quiet();
    await s.boss({ x: 520, mv: 'execute', dx: -66, cam: 300 }); await s.step(84); await s.run(() => { window.__game.game.camX = 300; });
    await s.skill('cleave'); await s.until('the box is struck', (G) => G.game.boss.state === 'interrupted'); await s.run(() => { window.__game.game.boss.flash = 0; }); // (the very step: the blade is still up)
  },
};

// The key pictures that come out of the game itself (docs/ART.md 关键画面怎么出图): the 480×270 picture without the HUD.
import { upTo } from './shots.mjs';

export const KEYS = {
  async K1(s) { await s.open(); await s.hold(); },
  async K4(s) { await s.open(); await s.town(); },
  async K5(s) {
    await s.open(upTo(2, 13)); await s.enter(2, 2);
    await s.run(() => { const G = window.__game; for (const e of G.ents) if (e.kind !== 'prop') e.remove = true; G.game.wave = 99; }); // 哈罗德 is not there yet
    await s.run(() => { Object.assign(window.__game.hero, { x: 690, y: 236, face: 1 }); window.__game.game.camX = 480; });
    await s.run(() => { delete window.__game.D.dungeons[2].cage; }); await s.bring({ behind: s.cage }); // the cage lying there, painted for this picture (paint/cage.ts)
  },
  async K6(s) {
    const save = upTo(8, 35, 'rune'); await s.open({ ...save, flags: { ...save.flags, awakened: false } });
    await s.run(() => { const G = window.__game; G.lake(); G.auto(true); }); await s.when((G) => G.state().lake?.show >= 2.72); await s.hold(); await s.quiet();
    await s.bring({ share: 0.8, light: () => { window.__game.game.lake.phase = 'done'; } }); // the light stands behind him: his face and the mark are seen
  },
  async K7(s) {
    await s.open({ ...upTo(5, 20, 'blood'), finished: false }); await s.run(() => window.__game.gate()); await s.when((G) => !!G.state().gate && G.game.time > 0.3); await s.hold();
    await s.run(() => { const G = window.__game, p = G.state().gate.pole; Object.assign(G.hero, { x: p.x - 34, y: 226, face: 1 }); G.game.camX = Math.max(0, p.x - 240); }); await s.quiet();
  },
  async K8(s) {
    await s.open(upTo(7, 31, 'blood')); await s.enter(7, 3); await s.until('he can fight', (G) => ['idle', 'walk'].includes(G.game.boss.state)); await s.quiet();
    await s.boss({ x: 520, mv: 'execute', dx: -48, cam: 300 }); await s.step(84); await s.run(() => { window.__game.game.camX = 300; });
    await s.skill('rise'); await s.until('the box is struck', (G) => { const b = G.game.boss; if (b.state === 'interrupted') return true; window.__up = b.st; return false; });
    await s.run(() => Object.assign(window.__game.game.boss, { state: 'wind', mv: 'execute', st: window.__up })); // the very step: his blade is still up
  },
};

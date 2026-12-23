// Back to the menus: whatever was going on in the room is gone. (What is drawn behind the title is a picture of its own,
// render/titleScene.ts; the fight that used to loop there went with BACKLOG 183b.)
import { game, W } from './state';
import { makeHero } from './combat';
import { wellEnded } from './wellEnd';

export function clearWorld(): void {
  if (game.well) wellEnded(game.well, 'quit'); // left from the pause menu (a run that ended home or in a fall keeps that, BACKLOG 149)
  game.diff = 'normal'; game.well = null; // the menus' backdrop is no dungeon run (BACKLOG 127), nor a run down 百星井 (BACKLOG 148)
  W.ents = []; W.projs = []; W.parts = []; W.items = []; W.nums = []; W.hero = makeHero();
  Object.assign(game, { camX: 0, boss: null, choice: null, focus: null, banner: null, msgs: [], combo: 0, shake: 0, freeze: 0, slow: 0, flashT: 0, cleared: false, doorOpen: false });
}

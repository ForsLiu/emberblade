// The M1 shared boss (BACKLOG 22): 哈罗德's data before BACKLOG 30 redrew him from his card. No boss in data/bosses.json
// uses the M1 swing / stomp / charge any more; the tests of the `dash` executor, the jumping shock ring and the M1 drawing
// and fall run on this fixture boss (id `m1`, put in 灰烬林 by `withM1`; the e2e warnings test loads the same JSON).
import { clone, DEFAULT_DATA, type BossData, type GameData } from '../../src/logic/data';
import M1 from '../fixtures/m1boss.json';

export const M1_BOSS = M1 as unknown as BossData;

/** Game data with the fixture boss `m1` as 灰烬林's boss (dungeon 2). */
export function withM1(D: GameData = clone(DEFAULT_DATA)): GameData {
  D.bosses.m1 = clone(M1_BOSS); D.dungeons[2].boss = 'm1';
  return D;
}

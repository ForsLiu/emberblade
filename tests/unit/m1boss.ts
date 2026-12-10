// The M1 shared boss (BACKLOG 22): 哈罗德's data before BACKLOG 30 redrew him from his card. No boss in data/bosses.json
// uses the M1 swing / stomp / charge any more; the tests of the `dash` executor, the jumping shock ring and the M1 drawing
// and fall run on this fixture boss (id `m1`, put in 灰烬林 by `withM1`).
import { clone, DEFAULT_DATA, type BossData, type GameData } from '../../src/logic/data';

export const M1_BOSS: BossData = {"name": "铁笼匠哈罗德", "hp": 11400, "atk": 189, "speed": 36, "gap": 62, "bars": 5, "gold": [180, 240], "push": 40, "pushHeavy": 110, "pushDecay": 0.85, "pushWall": 50, "brkStun": 0.6, "brkCd": 5, "rageSpeed": 1.3, "rageCd": 0.7, "armor": ["wind", "act"], "card": false, "body": [40, 66], "weak": [-1, 42], "parts": {"锤子": 69, "身体": 20}, "end": "light", "rescues": "harold", "skill": null, "colors": {"body": "#3a4a8a", "light": "#5a6aa8", "dark": "#252f52", "accent": "#c9a24a"}, "attacks": {"swing": {"kind": "sweep", "do": "box", "part": "锤子", "wind": 0.65, "rageWind": 0.6, "hitAt": 0.05, "active": 0.28, "recover": 1.05, "rageRecover": 0.75, "reach": 80, "depth": 18, "box": [-8, 86, 20, 0, 64], "cd": [0.6, 1.3], "hit": {"mult": 1, "knock": 160, "lift": 260, "stun": 0.6}, "weight": 1, "freq": 0.2}, "stomp": {"kind": "screen", "do": "ring", "part": "锤子", "rage": true, "wind": 1.2, "rageWind": 1.2, "recover": 1.05, "rageRecover": 0.75, "minReach": 80, "vz": 330, "radius": 200, "speed": 200, "band": 9, "yScale": 2.6, "top": 8, "cd": [0.6, 1.3], "hit": {"mult": 0.8, "knock": 100, "lift": 180, "stun": 0.5}, "weight": 0.45, "freq": 0.06}, "charge": {"kind": "line", "do": "dash", "part": "身体", "wind": 0.8, "rageWind": 0.8, "recover": 1.05, "rageRecover": 0.75, "minReach": 140, "depth": 28, "speed": 270, "time": 1.0, "wall": 40, "box": [0, 34, 18, 0, 60], "cd": [0.6, 1.3], "hit": {"mult": 0.9, "knock": 220, "lift": 200, "stun": 0.6}, "weight": 0.55, "freq": 0.1}}} as BossData;

/** Game data with the fixture boss `m1` as 灰烬林's boss (dungeon 2). */
export function withM1(D: GameData = clone(DEFAULT_DATA)): GameData {
  D.bosses.m1 = clone(M1_BOSS); D.dungeons[2].boss = 'm1';
  return D;
}

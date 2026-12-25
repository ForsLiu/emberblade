// What `npm run store` makes (BACKLOG 197, 198, SPEC M7 10., docs/ART.md 发布用的画面) and what it must never show. Pure: tests/draw/store197 reads it too.

/** 天洞 (its place in data/dungeons.json) and the three endings are for those who play: no picture of them goes on a shop page. */
export const HOLE = 10;
export const ENDINGS = ['star', 'cut', 'moon'];

/** Throws for a scene that gives the end of the story away. */
export function allow({ dungeon = null, boss = null, ending = null } = {}) {
  if (ending !== null) throw new Error(`store: no picture of an ending (${ending})`);
  if (dungeon !== null && !(Number.isInteger(dungeon) && dungeon >= 0 && dungeon < HOLE)) throw new Error(`store: no picture of dungeon ${dungeon}`);
  if (boss === 'shadow') throw new Error('store: no picture of the last boss');
}

/** Throws for a scene as `SCENE` (stage.mjs) saw it on screen: the end given away, or the dev tools on. The dungeon last played still stands in 落星镇, where it shows nothing. */
export function allowScene(s) {
  if (s.dev) throw new Error('store: the dev tools are on');
  allow({ dungeon: s.play ? s.dungeon : null, boss: s.boss, ending: s.ending });
}

export const SHOT = { w: 1920, h: 1080 }, CLIP = { w: 1440, h: 810, min: 5, max: 8 };
/** All of store/ together, bytes. */
export const MOST = 15 * 1024 * 1024;

/** id → what it shows; the file is `{dir}/{id}.{ext}`. The screenshots in the order they go on the page, the best five first (reports/197-商店素材.md). */
export const SHOTS = {
  baul: '鲍尔的前摇和落点圈', harold: '打断铁笼匠哈罗德', blood: '血刃的血星', town: '十二个人都在的落星镇', saint: '剑圣的剑域',
  rune: '灵阵师的法阵和统领', launch: '没转职的剑士在黑泥洼挑飞一群', epic: '史诗落地的光柱', suit: '重炮手的天降重装', muster: '发条师的一队机械',
};
export const CLIPS = { break: '打断首领', awaken: '三派的觉醒技', drop: '史诗掉落' };
export const ART = { K1: '标题图', K2: '摘星仪式', K3: '捡到', K4: '落星镇', K5: '铁笼', K6: '觉醒', K7: '请帖', K8: '刑台' };

/** Painted, not played: scripts/store/paint/ (BACKLOG 198). */
export const PAINTED = ['K2', 'K3'];
/** The shop page's banners (docs/ART.md 商店页的图): id → what it is for and its size. */
export const BANNERS = {
  small: { what: '小横幅', w: 462, h: 174 }, header: { what: '头图、库头图', w: 920, h: 430 }, main: { what: '主横幅', w: 1232, h: 706 }, tall: { what: '竖横幅', w: 748, h: 896 },
  cover: { what: '库封面', w: 600, h: 900 }, hero: { what: '库背景', w: 3840, h: 1240 }, logo: { what: '库标志', w: 1280, h: 720 },
};

/** Every file, in order: { file, what, w, h, secs? }. */
export const FILES = [
  ...Object.entries(SHOTS).map(([id, what]) => ({ file: `shots/${id}.png`, what, ...SHOT })),
  ...Object.entries(CLIPS).map(([id, what]) => ({ file: `clips/${id}.webm`, what, w: CLIP.w, h: CLIP.h })),
  ...Object.entries(ART).map(([id, what]) => ({ file: `art/${id}.png`, what, ...SHOT })),
  ...Object.entries(BANNERS).map(([id, b]) => ({ file: `banners/${id}.png`, ...b })),
];

/** docs/STORY.md's 商店页 as store/介绍.md: M7's word for word, with what its v1.1 section adds and changes (“…”那一段后面加一段：…, “…”改成：…). */
export function intro(story) {
  const at = story.indexOf('### 商店页（不进游戏）'), end = story.indexOf('\n## ', at);
  if (at < 0 || end < 0) throw new Error('store: docs/STORY.md has no 商店页');
  let body = story.slice(story.indexOf('- **一句话**', at), end).trim();
  const from = story.indexOf('### 商店页（不进游戏，v1.1 换掉的两句）'), later = story.slice(from, story.indexOf('\n## ', from)); if (from < 0) throw new Error('store: docs/STORY.md has no 商店页 v1.1');
  const put = (was, now) => { if (body.split(was).length !== 2) throw new Error(`store: 商店页 has no one “${was}”`); body = body.replace(was, () => now); };
  for (const [, title, text] of later.matchAll(/“([^”]+)”那一段后面加一段：(.+)/g)) { const line = body.split('\n').find((l) => l.includes(`**${title}**`)) ?? title; put(line, `${line}\n  - ${text}`); }
  for (const [, was, now] of later.matchAll(/“([^”]+)”改成：([^；\n]+)/g)) put(was, now);
  if (body.includes('月')) throw new Error('store: 商店页 has a 月 in it');
  return `# 坠星\n\n${body}\n`;
}

/** Width and height of a PNG. */
export function pngSize(b) {
  if (b.toString('latin1', 1, 4) !== 'PNG') throw new Error('store: not a PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
/** Width, height and seconds of a WebM, read off its blocks: the browser's recorder writes no length into the head. */
export function webmSize(b) {
  if (b.readUInt32BE(0) !== 0x1a45dfa3) throw new Error('store: not a WebM');
  const out = { w: 0, h: 0, secs: 0 }, INSIDE = new Set([0x18538067, 0x1654ae6b, 0xae, 0xe0, 0x1f43b675, 0xa0]); // Segment, Tracks, a track, its video, Cluster, BlockGroup
  const uint = (at, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[at + i]; return v; };
  let at = 0, cluster = 0;
  while (at < b.length) {
    const idLen = Math.clz32(b[at]) - 23, id = uint(at, idLen); at += idLen;
    const n = Math.clz32(b[at]) - 23, size = uint(at, n) - 2 ** (7 * n); at += n;
    if (INSIDE.has(id)) continue; // (a size left open or not, what is in it comes next)
    if (id === 0xb0) out.w = uint(at, size); else if (id === 0xba) out.h = uint(at, size); else if (id === 0xe7) cluster = uint(at, size);
    else if (id === 0xa3 || id === 0xa1) out.secs = Math.max(out.secs, (cluster + b.readInt16BE(at + 1)) / 1000);
    at += size;
  }
  return out;
}
/** What is wrong with file `f` of FILES, whose bytes are `b`; '' if nothing. */
export function flaw(f, b) {
  const s = f.file.endsWith('.png') ? pngSize(b) : webmSize(b);
  if (s.w !== f.w || s.h !== f.h) return `${f.file}: ${s.w}×${s.h}, not ${f.w}×${f.h}`;
  return 'secs' in s && !(s.secs >= CLIP.min && s.secs <= CLIP.max) ? `${f.file}: ${s.secs.toFixed(1)} s, not ${CLIP.min} to ${CLIP.max}` : '';
}

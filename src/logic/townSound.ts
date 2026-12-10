// 落星镇 ambience (BACKLOG 35, docs/STORY.md 十二个可以点亮的人): every person lit adds one layer of sound. Pure: which
// layers play and when each note falls; the Web Audio synthesis is in src/townAudio.ts behind the `Voice` interface.
import { W, type Backdrop, type Flags, type Game } from './state';
import { PEOPLE } from './story';

/** Layers (town.json `sounds` keys, people.json `town.sound`) of the people lit so far, in ascending order. */
export function townLayers(flags: Flags): number[] {
  const out: number[] = [];
  for (const [id, p] of Object.entries(PEOPLE)) if (flags.rescued[id] && p.town?.sound) out.push(p.town.sound);
  return [...new Set(out)].sort((a, b) => a - b);
}

/** The ambience plays only behind the 落星镇 picture (menus over it), never in a dungeon, the title or the sky, and never muted. */
export const townSoundOn = (mode: Game['mode'], backdrop: Backdrop, muted: boolean): boolean => mode === 'title' && backdrop === 'town' && !muted;

/** What actually makes sound. `begin` / `end` open and close the output (closing silences notes already scheduled). */
export interface Voice { begin(): void; end(): void; note(layer: number, t: number, beat: number): void }

/** Schedules each layer's beats a little ahead of the audio clock. Creates nothing while off or without an audio clock. */
export class TownPlayer {
  playing = false;
  /** Notes handed to the voice since the page loaded (tests and the debug hook). */
  notes = 0;
  /** Layer → start time of its next cycle not scheduled yet. */
  private next = new Map<number, number>();
  constructor(private voice: Voice, private look = 0.25) {}

  /** `now`: the audio clock (s), null when there is no audio yet; `on`: townSoundOn(...); `layers`: townLayers(...). */
  tick(now: number | null, on: boolean, layers: number[]): void {
    if (now === null || !on || !layers.length) { this.stop(); return; }
    if (!this.playing) { this.voice.begin(); this.playing = true; }
    for (const id of [...this.next.keys()]) if (!layers.includes(id)) this.next.delete(id);
    const S = W.D.town.sounds;
    for (const id of layers) {
      const p = S[String(id)]; if (!p) continue;
      let c = this.next.get(id) ?? now + p.at;
      // after a stall (hidden tab) skip the cycles that are already over instead of playing them all at once
      if (c < now) c += Math.ceil((now - c) / p.every) * p.every;
      while (c < now + this.look) { p.beats.forEach((b, i) => { this.voice.note(id, c + b, i); this.notes++; }); c += p.every; }
      this.next.set(id, c);
    }
  }
  stop(): void { if (this.playing) { this.voice.end(); this.playing = false; } this.next.clear(); }
}

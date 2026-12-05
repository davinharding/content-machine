/**
 * Props the Episode composition renders from. Every time here is in seconds on the
 * OUTPUT timeline (after the rough cut). The pipeline resolves edl.json + edit.json
 * (which are in source time) into this shape: see pipeline/lib/resolve.ts.
 */

export type CaptionWord = { text: string; emphasis?: boolean };

export type CaptionChunk = {
  startSec: number;
  endSec: number;
  words: CaptionWord[];
};

export type ZoomKey = { atSec: number; scale: number };

export type EmojiPop = { atSec: number; emoji: string; durationSec?: number };

export type SfxCue = { atSec: number; kind: "whoosh" | "pop"; volume?: number };

export type BRollInsert = {
  /** Path relative to the Remotion public dir. */
  src: string;
  atSec: number;
  durationSec: number;
  style?: "full" | "split";
  /** Seconds into the b-roll file to start from. */
  trimSec?: number;
  kind?: "video" | "image";
};

/** Base reframe of the footage: `scale` crops in, `focusY` is where the eyes are in the SOURCE (0-1). */
export type Frame = { scale: number; focusY: number };

export type RenderProps = {
  /** Path relative to the Remotion public dir, e.g. episodes/day-001/cut.mp4 */
  videoSrc: string;
  durationSec: number;
  frame?: Frame;
  day: number;
  totalDays: number;
  hook: { text: string; durationSec?: number } | null;
  captions: CaptionChunk[];
  zooms: ZoomKey[];
  emojis: EmojiPop[];
  sfx: SfxCue[];
  broll: BRollInsert[];
};

export type EpisodeCompositionProps = {
  /** Which episode to preview in Studio: loads public/episodes/<id>/props.json */
  episodeId: string;
  /** Filled in by calculateMetadata (or passed directly when rendering). */
  resolved?: RenderProps;
};

/**
 * Edit decision list. The rough cut is a list of CUTS (source time) you can review and toggle:
 * set "apply": false to restore a cut, or add {"in","out","reason":"manual"} to cut more.
 * Keep segments are derived from the applied cuts.
 */
import { brand } from "../../brand/brand.config";

export type Cut = {
  id: string;
  in: number;
  out: number;
  reason: string;
  /** The words removed (for review). */
  text?: string;
  apply: boolean;
};

export type Edl = {
  version: 1;
  source: string;
  sourceDurationSec: number;
  cuts: Cut[];
};

export type Segment = { in: number; out: number };

const fps = brand.format.fps;
const toFrame = (t: number) => Math.round(t * fps) / fps;

/** Keep segments from applied cuts, snapped to the frame grid so audio and video stay in sync. */
export const keepSegments = (edl: Edl): Segment[] => {
  const cuts = edl.cuts
    .filter((c) => c.apply)
    .map((c) => ({ in: Math.max(0, c.in), out: Math.min(edl.sourceDurationSec, c.out) }))
    .filter((c) => c.out > c.in)
    .sort((a, b) => a.in - b.in);
  const segs: Segment[] = [];
  let t = 0;
  for (const c of cuts) {
    if (c.in > t) segs.push({ in: t, out: c.in });
    t = Math.max(t, c.out);
  }
  if (t < edl.sourceDurationSec) segs.push({ in: t, out: edl.sourceDurationSec });
  return segs
    .map((s) => ({ in: toFrame(s.in), out: toFrame(s.out) }))
    .filter((s) => s.out - s.in >= 1 / fps);
};

export const outputDuration = (segs: Segment[]) => segs.reduce((a, s) => a + (s.out - s.in), 0);

/**
 * Map a source time to output time. A time inside a cut maps to where the next kept segment starts.
 * Returns null if the time is after the last kept segment.
 */
export const makeTimeMap = (segs: Segment[]) => {
  const starts: number[] = [];
  let acc = 0;
  for (const s of segs) {
    starts.push(acc);
    acc += s.out - s.in;
  }
  const total = acc;
  const toOutput = (t: number): number | null => {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (t < s.in) return starts[i];
      if (t < s.out) return starts[i] + (t - s.in);
    }
    return null;
  };
  const isKept = (t: number) => segs.some((s) => t >= s.in && t < s.out);
  /** A word survives if its onset does. (Onsets are reliable; estimated word ends can run long.) */
  const keepsWord = (w: { start: number; end: number }) => isKept(w.start + Math.min(0.1, (w.end - w.start) / 2));
  /** Output times where a jump cut happens (a joint between two kept segments). */
  const joints = starts.slice(1);
  return { toOutput, isKept, keepsWord, joints, total };
};

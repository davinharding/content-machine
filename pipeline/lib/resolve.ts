/** edl.json + edit.json (source time) + episode.json -> RenderProps (output time) for Remotion. */
import { brand } from "../../brand/brand.config";
import type { RenderProps } from "../../remotion/types";
import type { EditPlan, EpisodeMeta } from "../plan";
import { type Edl, keepSegments, makeTimeMap } from "./edl";
import type { EpisodePaths } from "./paths";

export const resolveProps = (p: EpisodePaths, edl: Edl, plan: EditPlan, meta: EpisodeMeta): RenderProps => {
  const tm = makeTimeMap(keepSegments(edl));
  const o = (t: number) => tm.toOutput(t);
  const r = (t: number) => +t.toFixed(3);

  const captions: RenderProps["captions"] = [];
  for (const c of plan.captions) {
    const a = o(c.start);
    const b = o(c.end) ?? tm.total;
    if (a === null || b - a < 0.05) continue;
    captions.push({
      startSec: r(a),
      endSec: r(b),
      words: c.text
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => (/^\*.+\*$/.test(w) ? { text: w.slice(1, -1), emphasis: true } : { text: w })),
    });
  }
  for (let i = 0; i < captions.length - 1; i++) captions[i].endSec = Math.min(captions[i].endSec, captions[i + 1].startSec);

  const at = <T extends { at: number }>(xs: T[]) =>
    xs.flatMap((x) => {
      const t = o(x.at);
      return t === null ? [] : [{ ...x, t: r(t) }];
    });

  return {
    videoSrc: p.publicRel.cutVideo,
    durationSec: r(tm.total),
    ...(meta.frame ? { frame: meta.frame } : {}),
    day: meta.day,
    totalDays: brand.dayBadge.totalDays,
    hook: meta.hook ? { text: meta.hook, durationSec: meta.hookDurationSec ?? brand.hookCard.durationSec } : null,
    captions,
    zooms: at(plan.zooms).map((z) => ({ atSec: z.t, scale: z.scale })),
    emojis: at(plan.emojis).map((e) => ({ atSec: e.t, emoji: e.emoji })),
    sfx: at(plan.sfx).map((s) => ({ atSec: Math.max(0, s.t), kind: s.kind })),
    broll: at(plan.broll).map((b) => ({
      src: p.publicRel.broll(b.file),
      atSec: b.t,
      durationSec: Math.min(b.duration, tm.total - b.t),
      style: b.style,
      trimSec: b.trim,
    })),
  };
};

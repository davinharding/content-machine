/**
 * Stage 6: draft Instagram caption + hashtags -> caption.md.
 * Deterministic template from episode.json + what survived the cut. Ask Claude to punch it up.
 */
import { brand } from "../brand/brand.config";
import { type Edl, keepSegments, makeTimeMap } from "./lib/edl";
import { writeText } from "./lib/io";
import type { EpisodePaths } from "./lib/paths";
import type { EpisodeMeta } from "./plan";
import type { Transcript } from "./transcribe";

export const draftCaption = (p: EpisodePaths, transcript: Transcript, edl: Edl, meta: EpisodeMeta) => {
  const tm = makeTimeMap(keepSegments(edl));
  const spoken = transcript.words
    .filter((w) => tm.isKept((w.start + w.end) / 2))
    .map((w) => w.text)
    .join(" ");
  const sentences = spoken.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [spoken];
  const question = [...sentences].reverse().find((s) => s.endsWith("?"));
  const hook = (meta.hook ?? sentences[0] ?? "").replace(/\*/g, "");
  const tags = [
    ...brand.caption.hashtags.always,
    ...(meta.theme ? brand.caption.hashtags.byTheme[meta.theme] ?? [] : []),
  ];

  const body = [
    hook,
    "",
    sentences.slice(1, 3).join(" "),
    "",
    question ? `👇 ${question}` : "👇 What should I build next? Tell me in the comments.",
    "",
    `Day ${meta.day}/${brand.dayBadge.totalDays}. Follow along and see if I make it to ${brand.dayBadge.totalDays}.`,
    brand.caption.footer,
    "",
    [...new Set(tags)].join(" "),
  ].join("\n");

  const md = [
    `# Caption draft: Day ${meta.day}${meta.title ? `, ${meta.title}` : ""}`,
    "",
    "> Draft from the transcript. Edit freely, or ask Claude to tighten it.",
    "",
    "```text",
    body,
    "```",
    "",
    "## Full transcript (after cut)",
    "",
    spoken,
    "",
  ].join("\n");
  writeText(p.captionMd, md);
};

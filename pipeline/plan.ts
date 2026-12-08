/**
 * Stage 4: enhance plan. From transcript + EDL, propose captions, punch-in zooms, emoji pops,
 * SFX and b-roll placement. Written to edit.json (hand-editable, times in SOURCE seconds so
 * editing the EDL later doesn't break anything) plus edit.md (readable summary on output time).
 */
import path from "node:path";
import { brand } from "../brand/brand.config";
import { type Edl, keepSegments, makeTimeMap } from "./lib/edl";
import { exists, fmt, listMedia, readJson, writeJson, writeText } from "./lib/io";
import { type EpisodePaths, ROOT } from "./lib/paths";
import type { Transcript, Word } from "./transcribe";
import { norm } from "./cut";

export type EpisodeMeta = {
  day: number;
  title: string;
  theme?: string;
  /** Proven format this episode borrows (a slug from content/formats.md, e.g. "before-after"). */
  format?: string;
  /** Hook card text. Wrap words in *asterisks* to highlight them amber. */
  hook?: string;
  hookDurationSec?: number;
  /** Reframe the footage: scale crops in, focusY = where the eyes are in the raw clip (0 top, 1 bottom). */
  frame?: { scale: number; focusY: number };
  /** B-roll placements. `anchor` = words from the script where the insert starts. */
  broll?: Array<{ file: string; anchor?: string; at?: number; duration: number; style?: "full" | "split"; trim?: number }>;
  notes?: string;
};

export type EditPlan = {
  version: 1;
  /** "*word*" marks the emphasis word. Times are source seconds. */
  captions: Array<{ start: number; end: number; text: string }>;
  zooms: Array<{ at: number; scale: number; why?: string }>;
  emojis: Array<{ at: number; emoji: string; word?: string }>;
  sfx: Array<{ at: number; kind: "whoosh" | "pop" }>;
  broll: Array<{ file: string; at: number; duration: number; style?: "full" | "split"; trim?: number }>;
};

const STOPWORDS = new Set(
  "a an the and or but so to of in on at for with from by is are was were be been am i im i'm you your we our it its it's this that these those my me he she they them his her their there here as if then than just like really very do does did done have has had not no yes can could would should will what when where who how why all any some one about into out up down over more most also get got go going gonna wanna kind sort thing things know mean yeah okay ok well".split(" "),
);
const BRAND_WORDS = new Set(["stagesnap", "harding", "labs", "claude", "ai"]);

type EmojiMap = Record<string, string>;
const loadEmojiMap = (): EmojiMap => {
  const raw = readJson<Record<string, string>>(path.join(ROOT, "brand/emoji-map.json"));
  return Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k.toLowerCase(), v]));
};

const emojiFor = (words: Word[], i: number, map: EmojiMap): { emoji: string; len: number } | null => {
  for (const len of [3, 2, 1]) {
    const key = words.slice(i, i + len).map((w) => norm(w.text)).join(" ");
    if (words.length < i + len) continue;
    if (map[key]) return { emoji: map[key], len };
    if (len === 1 && key.endsWith("s") && map[key.slice(0, -1)]) return { emoji: map[key.slice(0, -1)], len };
  }
  return null;
};

const wordScore = (w: Word, map: EmojiMap) => {
  const n = norm(w.text);
  if (!n || STOPWORDS.has(n)) return -5;
  let s = Math.min(n.length, 10) / 4;
  if (/\d/.test(n)) s += 3;
  if (map[n] || map[n.replace(/s$/, "")]) s += 2;
  if (BRAND_WORDS.has(n)) s += 2.5;
  if (/[!]/.test(w.text)) s += 1;
  if (/^[A-Z]/.test(w.text) && n !== "i") s += 0.5;
  return s;
};

const EMPHASIS_MIN = 1.5;
const STRONG_EMPHASIS = 3.8;

export const planEdit = (p: EpisodePaths, transcript: Transcript, edl: Edl, meta: EpisodeMeta): EditPlan => {
  const segs = keepSegments(edl);
  const tm = makeTimeMap(segs);
  const map = loadEmojiMap();
  const c = brand.captions;
  const hookDur = meta.hook ? meta.hookDurationSec ?? brand.hookCard.durationSec : 0;

  // Words that survive the cut, with output times.
  const words = transcript.words
    .filter((w) => tm.keepsWord(w))
    .map((w) => ({ ...w, o: tm.toOutput(w.start)!, oe: tm.toOutput(w.end - 0.001) ?? tm.total }));

  // --- Captions: 2-3 word chunks, break on punctuation, pauses, or length.
  type Chunk = { ws: typeof words };
  const chunks: Chunk[] = [];
  let cur: typeof words = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const chars = cur.map((x) => x.text).join(" ").length;
    const brk =
      !next ||
      cur.length >= c.wordsPerChunk.max ||
      chars >= 16 ||
      /[.,!?;:…]["')]?$/.test(w.text) ||
      next.o - w.oe >= c.breakOnGapSec ||
      (cur.length >= c.wordsPerChunk.min && (next.text + " " + cur.map((x) => x.text).join(" ")).length > 18);
    if (brk) {
      chunks.push({ ws: cur });
      cur = [];
    }
  });
  const captions: EditPlan["captions"] = [];
  const emphasisWords: Array<{ w: (typeof words)[number]; score: number }> = [];
  chunks.forEach((ch, i) => {
    const scores = ch.ws.map((w) => wordScore(w, map));
    const best = scores.indexOf(Math.max(...scores));
    const marked = scores[best] >= EMPHASIS_MIN ? best : -1;
    if (marked >= 0) emphasisWords.push({ w: ch.ws[marked], score: scores[marked] });
    const nextStart = chunks[i + 1]?.ws[0].start ?? Infinity;
    const end = Math.min(nextStart, ch.ws[ch.ws.length - 1].end + c.maxHoldSec);
    captions.push({
      start: +ch.ws[0].start.toFixed(3),
      end: +end.toFixed(3),
      text: ch.ws.map((w, j) => (j === marked ? `*${w.text}*` : w.text)).join(" "),
    });
  });

  // --- Emoji pops on keywords (output-time spacing, none under the hook card).
  const emojis: EditPlan["emojis"] = [];
  let lastEmojiO = -Infinity;
  const maxEmojis = Math.ceil((tm.total / 60) * brand.emoji.maxPerMinute);
  for (let i = 0; i < words.length && emojis.length < maxEmojis; i++) {
    const w = words[i];
    if (w.o < hookDur + 0.2 || w.o - lastEmojiO < brand.emoji.minGapSec) continue;
    const hit = emojiFor(words, i, map);
    if (!hit) continue;
    emojis.push({ at: +w.start.toFixed(3), emoji: hit.emoji, word: words.slice(i, i + hit.len).map((x) => x.text).join(" ") });
    lastEmojiO = w.o;
    i += hit.len - 1;
  }

  // --- Zooms: alternate base/punch. Prefer jump cuts (a zoom change hides the cut), then emphasis words.
  const z = brand.zoom;
  const zoomsO: Array<{ o: number; scale: number; why: string }> = [];
  let lastO = 0;
  const strongAt = (from: number, to: number) =>
    emphasisWords.filter((e) => e.score >= STRONG_EMPHASIS && e.w.o >= from && e.w.o <= to).map((e) => e.w.o);
  const wordOnsets = words.map((w) => w.o);
  const pickIn = (from: number, to: number) => {
    const joint = tm.joints.find((j) => j >= from && j <= to);
    if (joint !== undefined) return { o: joint, why: "jump cut" };
    const strong = strongAt(from, to)[0];
    if (strong !== undefined) return { o: strong, why: "emphasis" };
    const onset = wordOnsets.find((o) => o >= (from + to) / 2 && o <= to) ?? wordOnsets.find((o) => o >= from && o <= to);
    if (onset !== undefined) return { o: onset, why: "pacing" };
    return { o: to, why: "pacing" };
  };
  while (lastO + z.intervalSec.min < tm.total - 1) {
    const from = lastO + z.intervalSec.min;
    // Never plan a gap longer than the pacing rule allows.
    const to = Math.min(lastO + Math.min(z.intervalSec.max, brand.pacing.maxStaticSec - 0.2), tm.total - 0.5);
    if (from > to) break;
    const pick = pickIn(from, to);
    const isStrong = strongAt(pick.o - 0.3, pick.o + 0.3).length > 0;
    zoomsO.push({ o: pick.o, scale: 0, why: isStrong && pick.why !== "emphasis" ? `${pick.why} + emphasis` : pick.why });
    lastO = pick.o;
  }
  // Hide the remaining jump cuts too: flip zoom at any joint that's 1.2s+ from another zoom change.
  for (const j of tm.joints) {
    if (zoomsO.some((x) => Math.abs(x.o - j) < 1.2)) continue;
    zoomsO.push({ o: j, scale: 0, why: "jump cut" });
  }
  // Alternate in final time order: base -> punch (or emphasis punch) -> base ...
  zoomsO.sort((a, b) => a.o - b.o);
  let s: number = z.baseScale;
  for (const zz of zoomsO) {
    const strong = zz.why.includes("emphasis") || strongAt(zz.o - 0.3, zz.o + 0.3).length > 0;
    zz.scale = s === z.baseScale ? (strong ? z.emphasisScale : z.punchScale) : z.baseScale;
    s = zz.scale;
  }

  // Map output -> source time for storage. (Inverse map: walk segments.)
  const toSource = (o: number) => {
    let acc = 0;
    for (const sg of segs) {
      const len = sg.out - sg.in;
      if (o < acc + len) return sg.in + (o - acc);
      acc += len;
    }
    return segs[segs.length - 1].out;
  };
  // A zoom on a joint must land on the first frame of the next segment.
  const zooms = zoomsO.map((x) => ({ at: +(toSource(x.o) + 0.001).toFixed(3), scale: x.scale, why: x.why }));

  // --- SFX
  const sfx: EditPlan["sfx"] = [];
  for (const e of emojis) sfx.push({ at: e.at, kind: "pop" });
  if (brand.sfx.whooshOn !== "none") {
    for (const zz of zooms) {
      if (brand.sfx.whooshOn === "all" || zz.scale === z.emphasisScale) sfx.push({ at: +(zz.at - 0.12).toFixed(3), kind: "whoosh" });
    }
  }

  // --- B-roll from episode.json (anchored to words or explicit source times).
  const broll: EditPlan["broll"] = [];
  for (const b of meta.broll ?? []) {
    let at = b.at;
    if (at === undefined && b.anchor) {
      const target = b.anchor.split(/\s+/).map(norm).filter(Boolean);
      const all = transcript.words.map((w) => norm(w.text));
      // Last occurrence = the clean take if there were retakes.
      for (let i = all.length - target.length; i >= 0; i--) {
        if (target.every((t, k) => all[i + k] === t) && tm.isKept(transcript.words[i].start + 0.01)) {
          at = transcript.words[i].start;
          break;
        }
      }
      if (at === undefined) console.warn(`  ! b-roll anchor not found: "${b.anchor}"`);
    }
    if (at !== undefined) broll.push({ file: b.file, at: +at.toFixed(3), duration: b.duration, style: b.style, trim: b.trim });
  }
  for (const b of broll) sfx.push({ at: +(b.at - 0.1).toFixed(3), kind: "whoosh" });
  sfx.sort((a, b) => a.at - b.at);

  const plan: EditPlan = { version: 1, captions, zooms, emojis, sfx, broll };
  writeJson(p.edit, plan);
  writeText(p.editSummary, summarizePlan(p, plan, edl, meta));
  return plan;
};

const startsWithAny = (text: string, starts: readonly string[]) => starts.some((s) => text.startsWith(s));
const mentions = (text: string, words: readonly string[]) => words.filter((w) => new RegExp(`\\b${w}\\b`).test(text));
/** Lowercased, no markers or punctuation, single-spaced, with a trailing space so "i " matches a lone "I". */
const plain = (t: string) =>
  `${t.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim()} `;

/** Warnings for the hook card: length, product-first, me-first. Empty = looks good. */
export const lintHook = (hook: string | undefined): string[] => {
  if (!hook?.trim()) return [];
  const r = brand.hookRules;
  const text = plain(hook);
  const n = text.trim().split(" ").length;
  const out: string[] = [];
  if (n < r.minWords || n > r.maxWords) out.push(`hook is ${n} words (aim for ${r.minWords}-${r.maxWords})`);
  const prod = mentions(text, r.productWords);
  if (prod.length) out.push(`hook names the product (${prod.join(", ")}): make it about the viewer, let the product appear mid-video`);
  if (startsWithAny(text, r.selfStarts)) out.push(`hook starts with "${text.split(" ")[0]}": lead with the viewer's curiosity or pain, not me`);
  if (!hook.includes("*")) out.push("hook has no *highlighted* word");
  return out;
};

/** Warnings for the first spoken line (first ~10 kept words): warm-ups and product-first openings. */
export const lintOpening = (plan: EditPlan): string[] => {
  const words = plan.captions.flatMap((c) => c.text.split(/\s+/)).filter(Boolean);
  if (!words.length) return [];
  const opening = plain(words.slice(0, 10).join(" "));
  const r = brand.hookRules;
  const out: string[] = [];
  if (startsWithAny(opening, r.warmups)) out.push(`video opens with a warm-up ("${opening.slice(0, 40).trim()}…"): cut to the first strong line`);
  const prod = mentions(opening, r.productWords);
  if (prod.length) out.push(`first spoken line names the product (${prod.join(", ")}): open on the viewer's problem instead`);
  return out;
};

/** Readable plan on OUTPUT time, with a pacing check. */
export const summarizePlan = (p: EpisodePaths, plan: EditPlan, edl: Edl, meta: EpisodeMeta) => {
  const segs = keepSegments(edl);
  const tm = makeTimeMap(segs);
  const o = (t: number) => tm.toOutput(t) ?? tm.total;
  const hookDur = meta.hook ? meta.hookDurationSec ?? brand.hookCard.durationSec : 0;

  // Visual changes: zooms, emoji, b-roll in/out, hook end.
  const changes = [
    0,
    ...(hookDur ? [hookDur] : []),
    ...plan.zooms.map((z) => o(z.at)),
    ...plan.emojis.map((e) => o(e.at)),
    ...plan.broll.flatMap((b) => [o(b.at), o(b.at) + b.duration]),
    tm.total,
  ].sort((a, b) => a - b);
  const stale: string[] = [];
  for (let i = 1; i < changes.length; i++) {
    if (changes[i] - changes[i - 1] > brand.pacing.maxStaticSec) stale.push(`${fmt(changes[i - 1])}-${fmt(changes[i])}`);
  }

  const brollFiles = listMedia(p.broll, /\.(mov|mp4|m4v|png|jpe?g|webp)$/i).map((f) => path.basename(f));
  const unplaced = brollFiles.filter((f) => !plan.broll.some((b) => b.file === f));
  const missing = plan.broll.filter((b) => !brollFiles.includes(b.file)).map((b) => b.file);

  const emph = plan.captions.filter((c) => c.text.includes("*")).length;
  const hookWarnings = [...lintHook(meta.hook), ...lintOpening(plan)];
  return [
    `# Edit plan: Day ${meta.day}`,
    "",
    `Output length **${fmt(tm.total)}** (target ${brand.format.targetDurationSec.min}-${brand.format.targetDurationSec.max}s)` +
      (tm.total > brand.format.targetDurationSec.max ? "  ⚠️ over target: consider trimming" : ""),
    `Format: ${meta.format || "⚠️ none set in episode.json (pick one from content/formats.md)"}`,
    `Hook card: ${meta.hook ? `"${meta.hook}" (${hookDur}s)` : "⚠️ none set in episode.json"}`,
    ...hookWarnings.map((w) => `⚠️ Hook: ${w}`),
    `Captions: ${plan.captions.length} chunks, ${emph} with an emphasis word`,
    `Zooms: ${plan.zooms.length} · Emoji: ${plan.emojis.length} · SFX: ${plan.sfx.length} · B-roll: ${plan.broll.length}`,
    stale.length ? `⚠️ Static stretches over ${brand.pacing.maxStaticSec}s: ${stale.join(", ")}` : `Pacing: no stretch over ${brand.pacing.maxStaticSec}s without a visual change ✅`,
    unplaced.length ? `⚠️ B-roll files not placed (add them to episode.json "broll"): ${unplaced.join(", ")}` : "",
    missing.length ? `⚠️ B-roll in plan but missing from broll/: ${missing.join(", ")}` : "",
    "",
    "## Timeline (output time)",
    "",
    "| time | captions | zoom | emoji | b-roll |",
    "|---|---|---|---|---|",
    ...plan.captions.map((cap, i) => {
      const a = o(cap.start);
      const b = plan.captions[i + 1] ? o(plan.captions[i + 1].start) : tm.total + 1;
      const inRow = (t: number) => o(t) >= a && o(t) < b;
      const zz = plan.zooms.filter((z) => inRow(z.at)).map((z) => `${Math.round(z.scale * 100)}% (${z.why})`).join(" ");
      const ee = plan.emojis.filter((e) => inRow(e.at)).map((e) => e.emoji).join(" ");
      const bb = plan.broll.filter((x) => inRow(x.at)).map((x) => `${x.file} ${x.duration}s`).join(" ");
      return `| ${fmt(a)} | ${cap.text.replace(/\*([^*]+)\*/g, "**$1**")} | ${zz} | ${ee} | ${bb} |`;
    }),
    "",
  ]
    .filter((l, i, arr) => !(l === "" && arr[i - 1] === ""))
    .join("\n");
};

export const loadMeta = (p: EpisodePaths): EpisodeMeta => {
  if (!exists(p.episodeJson)) throw new Error(`Missing ${p.episodeJson}. Run: npm run new-episode`);
  return readJson<EpisodeMeta>(p.episodeJson);
};


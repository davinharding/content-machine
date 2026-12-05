/**
 * Stage 3: rough cut. Finds silences, filler words, botched/repeated takes and verbal
 * "scratch that" markers, and writes them as reviewable cuts in edl.json (+ edl.md summary).
 * Nothing is cut from the video here: render applies the EDL.
 */
import { brand } from "../brand/brand.config";
import { analyzeEnergy, findSilences, quietestNear } from "./lib/audio";
import { type Cut, type Edl, keepSegments, makeTimeMap, outputDuration } from "./lib/edl";
import { fmt, writeJson, writeText } from "./lib/io";
import type { EpisodePaths } from "./lib/paths";
import type { Transcript, Word } from "./transcribe";

const rc = brand.roughCut;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
const endsSentence = (w: Word) => /[.!?…]["')]?$/.test(w.text);
const endsClause = (w: Word) => /[,;:—–-]["')]?$/.test(w.text) || endsSentence(w);

type Range = { in: number; out: number; reason: string; words: Word[] };

/** Split words into phrases at pauses or sentence ends. */
const toPhrases = (words: Word[], pauseSec: number) => {
  const phrases: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || endsSentence(w) || next.start - w.end >= pauseSec) {
      phrases.push(cur);
      cur = [];
    }
  });
  return phrases;
};

/** Longest common subsequence length of two token lists. */
const lcs = (a: string[], b: string[]) => {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
};

/**
 * Is phrase `a` a botched take that phrase `b` redoes?
 * True when b restarts with the same opening words, or a is mostly contained in b's opening.
 */
export const isRetake = (a: Word[], b: Word[]) => {
  const ta = a.map((w) => norm(w.text)).filter(Boolean);
  const tb = b.map((w) => norm(w.text)).filter(Boolean);
  if (ta.length === 0 || tb.length === 0) return false;
  let k = 0;
  while (k < ta.length && k < tb.length && ta[k] === tb[k]) k++;
  const aComplete = endsSentence(a[a.length - 1]);
  // Same opening, and the first attempt trailed off (no full stop) or b is the longer, fuller version.
  if (k >= 2 && (k >= Math.min(3, ta.length)) && (!aComplete || tb.length > ta.length)) return true;
  // Fuzzy: most of a reappears in the start of b (reworded restart).
  if (ta.length >= 3) {
    const ratio = lcs(ta, tb.slice(0, ta.length + 2)) / ta.length;
    if (ratio >= 0.75 && k >= 1 && !aComplete) return true;
  }
  return false;
};

const isSoftFiller = (words: Word[], i: number) => {
  const w = words[i];
  const prev = words[i - 1];
  const next = words[i + 1];
  for (const phrase of rc.softFillers) {
    const parts = phrase.split(" ");
    const slice = words.slice(i, i + parts.length).map((x) => norm(x.text));
    if (slice.join(" ") !== parts.join(" ")) continue;
    const last = words[i + parts.length - 1];
    const after = words[i + parts.length];
    const pausedBefore = !prev || endsClause(prev) || w.start - prev.end >= 0.15;
    const pausedAfter = !after || endsClause(last) || after.start - last.end >= 0.15;
    if (pausedBefore && pausedAfter) return parts.length;
  }
  void next;
  return 0;
};

export const roughCut = (p: EpisodePaths, transcript: Transcript): Edl => {
  const words = transcript.words;
  const duration = transcript.durationSec;
  const energy = analyzeEnergy(p.audio, rc.silenceDbBelowSpeech);
  const ranges: Range[] = [];
  const removed = new Set<Word>();

  if (words.length === 0) throw new Error("Transcript has no words");

  // 1. Verbal retake markers: "scratch that" drops the previous phrase and the marker.
  const phrases = toPhrases(words, 0.4);
  phrases.forEach((ph, i) => {
    const text = ph.map((w) => norm(w.text)).join(" ");
    const marker = rc.retakePhrases.find((m) => text.includes(m.replace(/[^a-z0-9' ]/g, "")));
    if (!marker) return;
    const prev = phrases[i - 1] ?? [];
    const drop = [...prev, ...ph];
    ranges.push({ in: drop[0].start - 0.05, out: ph[ph.length - 1].end + 0.05, reason: `retake marker "${marker}"`, words: drop });
    drop.forEach((w) => removed.add(w));
  });

  // 2a. Restarts inside a phrase: "I built an app that, um, I built an app that stages..."
  //     A run of 3+ words (or 2+ right after a filler/pause) repeated within the next ~15 words:
  //     drop the first attempt, keep the last.
  {
    const toks = words.map((w) => norm(w.text));
    const isFillerTok = (t: string) => rc.fillers.includes(t as never);
    for (let j = 1; j < words.length; j++) {
      if (removed.has(words[j]) || isFillerTok(toks[j])) continue;
      for (let i = Math.max(0, j - 15); i < j; i++) {
        if (removed.has(words[i])) continue;
        let k = 0;
        while (j + k < words.length && i + k < j && toks[i + k] && toks[i + k] === toks[j + k]) k++;
        const prev = words[j - 1];
        // A comma alone isn't a restart ("if you stick around, if you want...") - need an um or a real pause.
        const afterBreak = isFillerTok(toks[j - 1]) || words[j].start - prev.end >= 0.3;
        if (k >= 3 || (k >= 2 && afterBreak && j - i <= 8)) {
          const span = words.slice(i, j);
          ranges.push({ in: words[i].start - 0.03, out: words[j].start - rc.padBeforeSec, reason: "retake", words: span });
          span.forEach((w) => removed.add(w));
          break;
        }
      }
    }
  }

  // 2b. Botched takes across phrases: a phrase immediately redone by the next one.
  const live = phrases.filter((ph) => !ph.some((w) => removed.has(w)));
  for (let i = 0; i < live.length - 1; i++) {
    if (isRetake(live[i], live[i + 1])) {
      const a = live[i];
      ranges.push({ in: a[0].start - 0.03, out: live[i + 1][0].start - rc.padBeforeSec, reason: "retake", words: a });
      a.forEach((w) => removed.add(w));
    }
  }

  // 3. Fillers (always) and soft fillers ("like", "you know") only when set off by pauses/commas.
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (removed.has(w)) continue;
    let n = rc.fillers.includes(norm(w.text) as never) ? 1 : 0;
    let reason = "filler";
    if (!n) {
      n = isSoftFiller(words, i);
      reason = "filler (soft)";
    }
    if (!n) continue;
    const first = w;
    const last = words[i + n - 1];
    const prev = words[i - 1];
    const next = words[i + n];
    const from = prev ? Math.max(first.start - 0.15, (prev.end + first.start) / 2) : first.start - 0.1;
    const to = next ? Math.min(last.end + 0.15, (last.end + next.start) / 2) : last.end + 0.1;
    const ws = words.slice(i, i + n);
    ranges.push({ in: from, out: to, reason, words: ws });
    ws.forEach((x) => removed.add(x));
    i += n - 1;
  }

  const kept = words.filter((w) => !removed.has(w));

  // 4. Silences (from the audio itself), leaving a little air around speech. A kept word always
  //    wins over the silence detector: quiet words are still words.
  for (const [s0, e0] of findSilences(energy, rc.minSilenceSec)) {
    let pieces: Array<[number, number]> = [[s0, e0]];
    for (const w of kept) {
      if (w.end <= s0 || w.start >= e0) continue;
      pieces = pieces.flatMap(([a, b]): Array<[number, number]> =>
        w.end <= a || w.start >= b ? [[a, b]] : [[a, Math.min(b, w.start)], [Math.max(a, w.end), b]],
      );
    }
    for (const [s, e] of pieces) {
      if (e - s < rc.minSilenceSec) continue;
      const a = s + rc.padAfterSec;
      const b = e - rc.padBeforeSec;
      if (b - a >= 0.05) ranges.push({ in: a, out: b, reason: `silence ${(e - s).toFixed(2)}s`, words: [] });
    }
  }

  // 5. Head and tail: start right before the first word, end tight after the last (loop-friendly).
  if (kept.length) {
    const first = kept[0].start - rc.headSec;
    if (first > 0.02) ranges.push({ in: 0, out: first, reason: "head", words: [] });
    const last = kept[kept.length - 1].end + rc.endTailSec;
    if (last < duration - 0.02) ranges.push({ in: last, out: duration, reason: "tail", words: [] });
  }

  // Merge overlapping ranges, never cutting into a kept word.
  ranges.sort((a, b) => a.in - b.in);
  const merged: Range[] = [];
  for (const r of ranges) {
    const top = merged[merged.length - 1];
    if (top && r.in <= top.out + 0.02) {
      top.out = Math.max(top.out, r.out);
      if (!top.reason.includes(r.reason.split(" ")[0])) top.reason += ` + ${r.reason}`;
      top.words.push(...r.words);
    } else merged.push({ ...r, words: [...r.words] });
  }
  for (const r of merged) {
    for (const w of kept) {
      if (w.end > r.in && w.start < r.in) r.in = Math.min(r.out, w.end); // overlap at left edge
      if (w.start < r.out && w.end > r.out) r.out = Math.max(r.in, w.start); // overlap at right edge
    }
    // Splice at the quietest nearby point (not at the very start/end of the file).
    if (r.in > 0.05) r.in = quietestNear(energy, r.in, 0.03);
    if (r.out < duration - 0.05) r.out = quietestNear(energy, r.out, 0.03);
  }

  const cuts: Cut[] = merged
    .filter((r) => r.out - r.in >= 0.04)
    .map((r, i) => ({
      id: `c${String(i + 1).padStart(3, "0")}`,
      in: +r.in.toFixed(3),
      out: +r.out.toFixed(3),
      reason: r.reason,
      ...(r.words.length ? { text: r.words.map((w) => w.text).join(" ") } : {}),
      apply: true,
    }));

  const edl: Edl = { version: 1, source: "build/normalized.mp4", sourceDurationSec: duration, cuts };
  writeJson(p.edl, edl);
  writeText(p.edlSummary, summarizeEdl(edl, transcript, energy.thresholdDb));
  return edl;
};

export const summarizeEdl = (edl: Edl, transcript: Transcript, thresholdDb?: number) => {
  const segs = keepSegments(edl);
  const out = outputDuration(segs);
  const applied = edl.cuts.filter((c) => c.apply);
  const byReason = new Map<string, { n: number; sec: number }>();
  for (const c of applied) {
    const key = c.reason.split(" ")[0].replace(/[^a-z-]/gi, "") || c.reason;
    const v = byReason.get(key) ?? { n: 0, sec: 0 };
    v.n++;
    v.sec += c.out - c.in;
    byReason.set(key, v);
  }
  const tm = makeTimeMap(segs);
  const kept = transcript.words.filter((w) => tm.keepsWord(w));
  const lines = [
    `# Rough cut: ${edl.cuts.length} cuts`,
    "",
    `Source ${fmt(edl.sourceDurationSec)} -> output **${fmt(out)}** (${((1 - out / edl.sourceDurationSec) * 100).toFixed(0)}% removed, ${segs.length} segments)`,
    thresholdDb !== undefined ? `Silence threshold: ${thresholdDb.toFixed(1)} dBFS` : "",
    "",
    "| reason | cuts | seconds |",
    "|---|---|---|",
    ...[...byReason].map(([k, v]) => `| ${k} | ${v.n} | ${v.sec.toFixed(1)} |`),
    "",
    "## Cuts that remove words (check these)",
    "",
    "Toggle a cut off by setting `\"apply\": false` on its id in edl.json.",
    "",
    ...edl.cuts
      .filter((c) => c.text)
      .map((c) => `- \`${c.id}\` ${fmt(c.in)}-${fmt(c.out)} **${c.reason}**${c.apply ? "" : " (OFF)"}: ~~${c.text}~~`),
    "",
    "## What's left",
    "",
    kept.map((w) => w.text).join(" "),
    "",
  ];
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
};

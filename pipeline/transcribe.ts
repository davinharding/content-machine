/**
 * Stage 2: local word-level transcription with whisper.cpp (Metal-accelerated on Apple Silicon).
 * Output: transcript.json, hand-editable. Fix a misheard word there and the captions follow.
 */
import fs from "node:fs";
import path from "node:path";
import { brand } from "../brand/brand.config";
import { analyzeEnergy, findSilences } from "./lib/audio";
import { run } from "./lib/exec";
import { writeJson } from "./lib/io";
import { type EpisodePaths, WHISPER_MODELS_DIR } from "./lib/paths";

export const WHISPER_MODEL = "large-v3-turbo" as const;
const DTW_PRESET = "large.v3.turbo";
export const whisperModelPath = () => path.join(WHISPER_MODELS_DIR, `ggml-${WHISPER_MODEL}.bin`);

/**
 * Whisper normally "cleans up" disfluencies. Priming it with a prompt full of fillers makes it
 * transcribe the ums and uhs, so the rough cut can find and remove them.
 */
const DISFLUENCY_PROMPT =
  "Umm, so, uh, I was like, you know, building this app, StageSnap, for Harding Labs. Hmm, okay. Uh, let me, um, start over.";

export type Word = {
  text: string;
  /** Seconds, source time. */
  start: number;
  end: number;
  /** Model confidence 0-1. */
  p: number;
};

export type Transcript = {
  model: string;
  language: string;
  durationSec: number;
  text: string;
  words: Word[];
};

type WhisperToken = {
  text: string;
  offsets: { from: number; to: number };
  t_dtw: number;
  p: number;
};
type WhisperJson = {
  result: { language: string };
  transcription: Array<{ text: string; offsets: { from: number; to: number }; tokens: WhisperToken[] }>;
};

/** Merge whisper's sub-word tokens into words. A token that starts with a space begins a new word. */
export const tokensToWords = (json: WhisperJson): Word[] => {
  const words: Word[] = [];
  let cur: { text: string; start: number; end: number; ps: number[] } | null = null;
  const flush = () => {
    if (cur && cur.text.trim()) {
      words.push({
        text: cur.text.trim(),
        start: cur.start,
        end: Math.max(cur.end, cur.start + 0.05),
        p: cur.ps.reduce((a, b) => a + b, 0) / cur.ps.length,
      });
    }
    cur = null;
  };
  for (const seg of json.transcription) {
    for (const tok of seg.tokens) {
      // Special tokens like [_BEG_], [_TT_123], <|endoftext|>
      if (/^\s*(\[_[A-Z]+_?\d*\]|<\|.*\|>)\s*$/.test(tok.text)) continue;
      const startSec = tok.t_dtw >= 0 ? tok.t_dtw / 100 : tok.offsets.from / 1000;
      const endSec = tok.offsets.to / 1000;
      const isPunctOnly = /^[.,!?;:…'"\-–—)]+$/.test(tok.text.trim());
      if (cur && (isPunctOnly || !tok.text.startsWith(" "))) {
        cur.text += tok.text;
        cur.end = Math.max(cur.end, endSec);
        if (!isPunctOnly) cur.ps.push(tok.p);
      } else {
        flush();
        cur = { text: tok.text, start: startSec, end: endSec, ps: [tok.p] };
      }
    }
    flush();
  }
  // DTW starts are good; whisper's token ends are sloppy. Never let a word end after the next starts.
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].end > words[i + 1].start) words[i].end = Math.max(words[i].start + 0.05, words[i + 1].start);
  }
  return words;
};

/**
 * DTW gives good onsets (a token's peak, ~0.1s after it starts) but no reliable ends.
 * Snap each word to the actual speech "islands" in the audio: start slightly before the onset
 * (not before its island starts), end where speech stops or the next word begins.
 */
export const refineWithEnergy = (words: Word[], audioPath: string): Word[] => {
  const energy = analyzeEnergy(audioPath, brand.roughCut.silenceDbBelowSpeech);
  const sil = findSilences(energy, 0.12);
  const islands: Array<[number, number]> = [];
  let t = 0;
  for (const [s, e] of sil) {
    if (s > t) islands.push([t, s]);
    t = e;
  }
  if (t < energy.durationSec) islands.push([t, energy.durationSec]);
  const islandAt = (x: number) => islands.find(([a, b]) => x >= a - 0.05 && x <= b + 0.05);

  // Coarse islands (pauses under 0.3s bridged) for word ENDS: quiet syllables inside a word
  // must not end it early ("Vibe|cation").
  const coarse: Array<[number, number]> = [];
  for (const isl of islands) {
    const top = coarse[coarse.length - 1];
    if (top && isl[0] - top[1] < 0.3) top[1] = isl[1];
    else coarse.push([isl[0], isl[1]]);
  }
  const coarseAt = (x: number) => coarse.find(([a, b]) => x >= a - 0.05 && x <= b + 0.05);

  const out = words.map((w) => ({ ...w }));
  for (const w of out) {
    const isl = islandAt(w.start);
    w.start = isl ? Math.max(isl[0], w.start - 0.12) : w.start - 0.08;
  }
  for (let i = 0; i < out.length; i++) {
    const w = out[i];
    const next = out[i + 1];
    // If the audio analysis can't see the word at all (very quiet), estimate from its length.
    const byLength = w.start + Math.min(0.7, Math.max(0.18, w.text.replace(/[^a-z0-9]/gi, "").length * 0.07));
    const isl = coarseAt(w.start + 0.1) ?? coarseAt(w.start);
    let end = isl ? isl[1] : byLength;
    if (next) end = Math.min(end, next.start);
    w.end = Math.max(end, w.start + 0.06);
    w.start = +w.start.toFixed(3);
    w.end = +w.end.toFixed(3);
  }
  return out;
};

/** Run whisper.cpp on a 16kHz mono wav and return raw word timings. */
export const whisperWords = async (audioPath: string, outBase: string) => {
  const model = whisperModelPath();
  if (!fs.existsSync(model)) throw new Error(`Whisper model missing. Run: npm run setup:whisper`);
  await run(
    "whisper-cli",
    [
      "-m", model,
      "-f", audioPath,
      "-l", "en",
      "-ojf",
      "-of", outBase,
      "--dtw", DTW_PRESET,
      "-nfa", // DTW timestamps are silently disabled when flash attention is on
      "--prompt", DISFLUENCY_PROMPT,
      "-np", // no progress spam
    ],
    { quiet: true },
  );
  const json = JSON.parse(fs.readFileSync(`${outBase}.json`, "utf8")) as WhisperJson;
  return { words: tokensToWords(json), language: json.result.language };
};

export const transcribeEpisode = async (p: EpisodePaths, durationSec: number) => {
  const raw = await whisperWords(p.audio, path.join(p.build, "whisper"));
  const words = refineWithEnergy(raw.words, p.audio);
  const transcript: Transcript = {
    model: WHISPER_MODEL,
    language: raw.language,
    durationSec,
    text: words.map((w) => w.text).join(" "),
    words,
  };
  writeJson(p.transcript, transcript);
  return transcript;
};

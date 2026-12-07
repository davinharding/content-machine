# Content Machine

A raw talking-head phone recording goes in. A finished, high-retention 1080x1920 Reel comes out, in a recognizable house style: tight jump cuts, word-by-word captions, punch-in zooms, emoji pops, a hook card and loudness-matched audio.

I built it to keep up with a 100-day daily video series ([@hi_im_davin](https://www.instagram.com/hi_im_davin/)) without spending an hour in an editor every day. I record, the pipeline plus [Claude Code](https://claude.com/claude-code) does the edit, and every decision lands in a reviewable JSON file before anything renders.

Everything runs locally: [whisper.cpp](https://github.com/ggml-org/whisper.cpp) for transcription, ffmpeg for audio and cutting, [Remotion](https://www.remotion.dev) for the overlays.

```
raw/*.mov ──ingest──▶ normalized.mp4 ──transcribe──▶ transcript.json
                                              │
                                     cut ─────▶ edl.json + edl.md        ◀── review: toggle cuts
                                              │
                                     plan ────▶ edit.json + edit.md      ◀── review: captions, zooms, emoji, b-roll
                                              │
                                   caption ───▶ caption.md
                                              │
                                   render ────▶ out/day-XXX.mp4
```

## Setup (once, on a Mac)

You need macOS (Apple Silicon recommended, since whisper runs on Metal), [Homebrew](https://brew.sh) and Node.js 24. About 2 GB of disk goes to the whisper model and Remotion's headless Chrome.

```bash
git clone https://github.com/davinharding/content-machine.git
```

```bash
cd content-machine
```

```bash
brew install ffmpeg whisper-cpp
```

```bash
npm install
```

```bash
npm run setup:whisper
```

`setup:whisper` downloads the `large-v3-turbo` whisper model (1.6 GB) into `.whisper/`. The first render also downloads Remotion's headless Chrome.

If your iPhone records HDR (the default), ingest tone-maps it to SDR with `ffmpeg-full`. `whisper-cpp` already installs that as a dependency. You can also turn off **Settings › Camera › Record Video › HDR Video**.

If you edit with Claude Code, also install Remotion's agent skills into `.claude/skills/`. They aren't checked in.

```bash
npx remotion skills add
```

Then run the [checks](#checks) to confirm everything works.

## Daily workflow

### The easy way

1. Drop your recording into `inbox/` (or just tell Claude where the file is).
2. Tell Claude "go".

Claude files the clip into the next day's folder, runs the pipeline, reviews the cuts, writes the hook, renders, and hands back the finished video and caption. Give feedback in plain words ("captions bigger", "cut the bit about X") and it re-renders. The editing playbook Claude follows is in [`CLAUDE.md`](CLAUDE.md).

Without Claude, `npm run go` does the filing and runs up to the review stop.

### By hand

```bash
npm run new-episode
```

This creates `episodes/day-00N/` with `raw/`, `broll/` and `episode.json`. Then:

1. Drop your recording(s) into `raw/`. Several files are joined in filename order.
2. In `episode.json`, set `format` (a slug from [`content/formats.md`](content/formats.md)) and `hook`, the big text shown for the first ~2s. Wrap words in `*asterisks*` to make them amber. Make the hook about the viewer, not the product.
3. Optional: drop screen recordings or images into `broll/` and place them in `episode.json` (see below).
4. Run the pipeline:

```bash
npm run episode -- day-001
```

This runs ingest, transcribe, cut, plan and caption, then **stops for review**:

- `edl.md` lists every cut, with the removed words for each one. In `edl.json`, set `"apply": false` on a cut to restore it, or add `{"id":"m1","in":12.3,"out":13.1,"reason":"manual","apply":true}` to cut more.
- `edit.md` shows the timeline on output time and a pacing check. Edit `edit.json` to change caption text, the emphasis word (`*word*`), zooms, emoji and SFX.
- `caption.md` is the draft Instagram caption and hashtags.

5. Render:

```bash
npm run episode -- day-001 render
```

The output lands at `episodes/day-001/out/day-001.mp4`.

Stages skip when their output already exists, so your hand edits survive re-runs. Other forms:

| Command | What it does |
|---|---|
| `npm run episode -- day-001 --redo cut` | Re-run `cut` and every later stage. Keeps a `.bak` of the files it overwrites. |
| `npm run episode -- day-001 --yes` | Run everything, including render, with no review stop. |
| `npm run episode -- day-001 preview` then `npm run studio` | Preview in Remotion Studio. Set `episodeId` in the props panel. |

### B-roll

Put files in `episodes/day-XXX/broll/` and anchor each one to the words you say when it should appear:

```json
"broll": [
  { "file": "stagesnap-before-after.mov", "anchor": "here's what it does", "duration": 5, "style": "full" }
]
```

`style` is `full` (covers the frame, your voice continues underneath) or `split` (b-roll on top, you visible below). You can use `at` (source seconds) instead of `anchor`, and `trim` to start partway into the file.

## What to film

The edit can only polish what was filmed, so the biggest lever comes before recording. Viral videos rarely invent anything: they borrow a format the audience already knows and change one thing. Before recording, pick the three layers:

1. **Topic:** what the audience cares about, not what you sell.
2. **Format:** a proven structure to copy (before/after, challenge, reaction, "how much does it cost"...).
3. **Hook:** the first 2 seconds, about the viewer. The product shows up mid-video, never in the hook.

[`content/formats.md`](content/formats.md) is the format library, with hooks, shot lists and where the product sits in each. [`content/plan.md`](content/plan.md) maps each weekday to formats and logs how each one performed, so the winners get repeated. Set `format` in `episode.json`. `edit.md` warns when the hook or the opening line is product-first, me-first or a warm-up (rules in `brand.config.ts` → `hookRules`). Ask Claude "what should I film today?" to get hook options and a shot list.

The framework comes from [Tuan Le's breakdown](content/sources/tuan-le-going-viral.md).

## Recording tips that make the machine work better

- Restart a botched sentence from its beginning: "I built an app that, um... I built an app that stages houses". The cutter keeps the last clean take.
- Say **"scratch that"** to drop the previous phrase. It's a verbal cut marker.
- Pause between thoughts. Pauses are free, because silences over 0.35s get removed.
- Record vertical, eyes in the upper third (zooms push toward about 36% height), and keep the room quiet.
- Open on your strongest line, said to the viewer. No "hey guys, so today...". The first words play under the hook card.
- Capture proof while you're at it: screen recordings, dashboards and before/afters for b-roll.
- End with a tease for tomorrow when you have one. Open loops carry people into the next day.

## The style

Every visual and pacing value lives in [`brand/brand.config.ts`](brand/brand.config.ts): colors, Outfit font, caption size and position, the Day badge, the progress bar, the hook card, zoom levels, emoji, SFX, safe zones, rough-cut thresholds and audio loudness. Components never hardcode style.

To tweak the look:

```bash
npm run studio
```

Open the **Sample** composition and edit `brand.config.ts`. Studio hot-reloads. `npm run sample` renders `out/sample.mp4`.

Keyword → emoji pairs live in [`brand/emoji-map.json`](brand/emoji-map.json). The whoosh and pop SFX in `brand/sfx/` are synthesized locally with ffmpeg, so they're license-free. Drop in better ones under the same file names whenever you like.

### Making it yours

The pipeline isn't tied to my series. To use it for your own videos:

1. Change colors, font, the Day badge and the rest in `brand/brand.config.ts`.
2. Delete `episodes/day-001/` (my Day 1 edit decisions, kept as a worked example) and rewrite `content/plan.md`.
3. Update the series details at the top of `CLAUDE.md` (name, handle, brand words whisper tends to mishear) if you edit with Claude.

## How it works (and why)

- **Ingest** normalizes everything to 1080x1920, constant 30fps, H.264 + AAC. HDR is tone-mapped to SDR.
- **Transcribe** runs whisper.cpp `large-v3-turbo` locally on Metal. A disfluency prompt makes whisper write down the "um"s instead of hiding them. Word starts come from DTW token timing. Word ends snap to where speech actually stops in the audio.
- **Cut** combines audio energy with the transcript. Silences are measured on a denoised copy of the audio, relative to your speech level, and a kept word always wins over the silence detector. Transcript rules remove fillers, "like"/"you know" only when set off by pauses or commas, restarts (a repeated run of words after an "um" or a pause), and "scratch that". Splices land on the quietest nearby point. The result is a list of toggleable cuts, not cut video. Claude then adds editorial cuts (`m1`, `m2`…) for ramps, stumbles and long outros.
- **Plan** works on source time, so editing the EDL later never breaks captions or zooms. It chunks captions to 2-3 words and scores an emphasis word in each chunk. It alternates zooms between 100% and 112%, landing them on jump cuts, which hides the cut. Strong emphasis words get 120% plus a whoosh. Emoji pops are spaced at least 2.5s apart. A pacing check flags any stretch over 4s with no visual change.
- **Framing** is per episode: `"frame": {"scale": 1.15, "focusY": 0.5}` in `episode.json` crops in and moves your eyes toward the upper third. Captions sit on your chest, the hook card above your head, emoji beside it.
- **Render** denoises the voice over the whole recording (RNNoise), cuts each kept segment frame-accurately with 12ms audio fades at each splice (no clicks), renders the overlays in Remotion, and masters to -14 LUFS with two-pass loudnorm, the level Instagram and TikTok normalize to.
- **Verify** transcribes the finished video and compares it with the words that were meant to stay. A missing word means a splice clipped it.

## Repo layout

```
brand/              brand.config.ts, emoji-map.json, fonts/ (Outfit, OFL), sfx/, audio/ (RNNoise model)
remotion/           Root, Episode, Sample, components/ (Captions, DayBadge, ProgressBar, HookCard, Zoom, EmojiPop, BRoll)
pipeline/           go.ts (drop-and-go), episode.ts (CLI), ingest, transcribe, cut, plan, render, caption, new-episode, selftest, lib/
episodes/day-XXX/   episode.json, transcript.json, edl.json/.md, edit.json/.md, caption.md   (versioned)
                    raw/, broll/, build/, out/                                                (local only)
inbox/              drop clips here
content/            plan.md (100-day plan + log), ideas.md
public/             generated: brand assets and episode media linked in for Remotion
CLAUDE.md           the drop-and-go editing playbook for Claude Code
```

Footage, intermediate files and renders are gitignored. Code, config and each episode's JSON and markdown edit files are versioned, so every video is reproducible from its decisions.

## Checks

```bash
npm run typecheck
```

```bash
npm run selftest
```

`selftest` builds a synthetic clip with the macOS voice: a filler, a restart, "scratch that" and long pauses. It runs the whole pipeline on that clip and asserts the rough cut leaves exactly the clean script. Add `-- render` to render it too.

## Roadmap

- [x] 1. Scaffold: Remotion, brand config, signature overlays, 10s sample
- [x] 2. Transcribe + rough cut with a reviewable EDL
- [x] 3. Captions, zooms, emoji and SFX driven by `edit.json`
- [x] 4. Day 1 end-to-end on the real recording
- [ ] 5. Series tooling: `new-episode` and `go` are done; batch rendering is still to do
- [ ] 6. Posting/scheduling via Buffer, plus per-video performance notes in `content/`

## License

The code is [MIT](LICENSE). Bundled assets keep their own licenses: the Outfit font is [SIL OFL 1.1](brand/fonts/OFL.txt), and the RNNoise model is BSD-3-Clause (see [`brand/audio/README.txt`](brand/audio/README.txt)).

Remotion itself has its own [license](https://www.remotion.dev/license): it's free for individuals and companies of up to 3 people, and larger companies need a company license to render with it.

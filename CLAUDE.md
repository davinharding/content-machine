# Content Machine: notes for Claude

This repo turns Davin's raw talking-head recordings into finished Reels for a 100-day series (@hi_im_davin, promoting Harding Labs / StageSnap). Read README.md for the pipeline.

## Drop-and-go: the default way this is used

Davin wants this stupid easy: he drops a clip and says "go" (or "new video", "run it", or just attaches or points at a file). Take it all the way to a finished video without asking him to run or review anything:

- Clip in `inbox/`: `npm run go`. Clip elsewhere (he gives a path, or says it's in Downloads / on the Desktop): `npm run go -- <path>` (copies it, leaves the original). A file whose name starts with `broll`, or any image, goes to `broll/`.
- `go` picks the next day number itself. Never ask which day unless he says this is a redo of an earlier one.
- Then do steps 2-6 below yourself: review the cut, write the hook, fix the plan, render, check frames. Send him the finished MP4 (SendUserFile) with the caption text and a 3-line summary.
- Only stop to ask when it's a real judgement call he'd care about: the video is far over 75s and needs content cut, a take is ambiguous, or the audio or video is unusable.
- He gives feedback in plain words ("captions bigger", "cut the part about X", "hook is weak"). Apply it and re-render. Style feedback goes into `brand/brand.config.ts` so it sticks for every future video.

## The editing steps

1. `npm run go` (or `npm run episode -- day-00N` for an existing episode). This runs up to the review stop.
2. **Review the cut** (`edl.md`, `edl.json`, `transcript.json`):
   - Read "What's left" as a viewer would. Does it flow? Is any sentence missing a word, or does a botched take remain?
   - Check every cut that removes words. Restore wrong ones with `"apply": false`. Add manual cuts for retakes the heuristics missed (reworded restarts, rambling, weak tangents).
   - Fix misheard words in `transcript.json` (brand names: StageSnap, Harding Labs). Then `--redo plan` so captions pick up the fix.
   - Aim for 30-75s. If it's over, propose what to cut and why (retention first).
3. **Review the plan** (`edit.md`, `edit.json`):
   - Emphasis words should be the words that carry meaning. Change `*word*` markers where the scoring picked badly.
   - Emoji must feel apt, not literal noise. Delete weak ones.
   - Hook: `go` leaves `episode.json` → `hook` empty. Write it from the transcript: 4-8 words, the strongest curiosity gap in the first 2 seconds, `*asterisks*` on the 1-2 key words. Also set `title`. Then `--redo plan`.
   - Place b-roll from `broll/` via `episode.json` anchors, then `--redo plan`.
4. Tighten `caption.md`. Keep Davin's voice: direct, builder, no hype words.
5. `npm run episode -- day-00N render`, then check frames: `ffmpeg -ss <t> -i out/day-00N.mp4 -frames:v 1 frame.png`, at the hook, a zoom, an emoji, b-roll and the ending.
6. Report: length, what was cut, any judgement calls Davin should eyeball.

`--redo cut` / `--redo plan` overwrite hand edits (a `.bak` is kept). After hand-editing, re-run without `--redo`.

## Conventions

- Style values live in `brand/brand.config.ts`. Never hardcode style in components or pipeline code.
- `edit.json` and `edl.json` are in **source** seconds. `pipeline/lib/resolve.ts` maps them to output time. Remotion props (`remotion/types.ts`) are in output seconds.
- Remotion Studio writes prop changes back into `remotion/Root.tsx`. Keep `defaultProps` plain (no casts) so those saves still typecheck.
- Run `npm run typecheck` and `npm run selftest` after changing the pipeline. Commit after each milestone.
- Remotion agent skills are installed in `.claude/skills/` (`remotion-best-practices` is the router).

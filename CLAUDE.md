# Content Machine: notes for Claude

This repo turns Davin's raw talking-head recordings into finished Reels for a 100-day series (@hi_im_davin, promoting Harding Labs / StageSnap). Read README.md for the pipeline.

## Drop-and-go: the default way this is used

Davin wants this stupid easy: he drops a clip and says "go" (or "new video", "run it", or just attaches or points at a file). Take it all the way to a finished video without asking him to run or review anything:

- Clip in `inbox/`: `npm run go`. Clip elsewhere (he gives a path, or says it's in Downloads / on the Desktop): `npm run go -- <path>` (copies it, leaves the original). A file whose name starts with `broll`, or any image, goes to `broll/`.
- `go` picks the next day number itself. Never ask which day unless he says this is a redo of an earlier one.
- Then do steps 2-7 below yourself: review the cut, write the hook, fix the plan, render, check frames. Send him the finished MP4 (SendUserFile) with the caption text and a 3-line summary.
- Only stop to ask when it's a real judgement call he'd care about: the video is far over 75s and needs content cut, a take is ambiguous, or the audio or video is unusable.
- He gives feedback in plain words ("captions bigger", "cut the part about X", "hook is weak"). Apply it and re-render. Style feedback goes into `brand/brand.config.ts` so it sticks for every future video.

## The editing steps

1. `npm run go` (or `npm run episode -- day-00N` for an existing episode). This runs up to the review stop.
2. **Review the cut** (`edl.md`, `edl.json`, `transcript.json`):
   - Read "What's left" as a viewer would. Does it flow? Is any sentence missing a word, or does a botched take remain?
   - Check every cut that removes words. Restore wrong ones with `"apply": false`. Add manual cuts for retakes the heuristics missed (reworded restarts, rambling, weak tangents).
   - Fix misheard words in `transcript.json` (brand names: StageSnap, Harding Labs). Then `--redo plan` so captions pick up the fix.
   - Then do an editorial pass with manual cuts (`"id": "m1"`, `"reason": "editorial: ..."`): verbal ramps ("And, yeah,"), stumbles, repeated points, long outros (end on the CTA or a short sign-off). Cut at dips in the audio, never mid-word; when two words run together, keep both.
   - Aim for 30-75s. If it's still over, propose what content to cut and why (retention first).
3. **Check the framing.** Grab a frame from `build/normalized.mp4`. If the eyes aren't near 36% of the height (Davin often films a low-angle selfie with his face mid-frame and ceiling above), set `"frame": {"scale": 1.15, "focusY": <eyes as a fraction of height>}` in `episode.json`. Captions sit on the chest (y≈1480), the hook card above the head, emoji beside the head: confirm none of them cover the face.
4. **Review the plan** (`edit.md`, `edit.json`):
   - Emphasis words should be the words that carry meaning. Change `*word*` markers where the scoring picked badly.
   - Emoji must feel apt, not literal noise. Delete weak ones.
   - Hook: `go` leaves `episode.json` → `hook` empty. Write it from the transcript: 4-8 words, the strongest curiosity gap in the first 2 seconds, `*asterisks*` on the 1-2 key words. Also set `title`. Then `--redo plan`.
   - Place b-roll from `broll/` via `episode.json` anchors, then `--redo plan`.
5. Tighten `caption.md`. Keep Davin's voice: direct, builder, no hype words.
6. `npm run episode -- day-00N render`. Read the `verify:` line: it transcribes the finished video and lists any kept word that can't be heard any more (a clipped splice: move that cut's `in`/`out` to a quieter point and re-render). Then check frames: `ffmpeg -ss <t> -i out/day-00N.mp4 -frames:v 1 frame.png`, at the hook, a zoom, an emoji, b-roll and the ending.
7. Report: length, what was cut, any judgement calls Davin should eyeball.

`--redo cut` / `--redo plan` overwrite hand edits (a `.bak` is kept). After hand-editing, re-run without `--redo`.

## Conventions

- Style values live in `brand/brand.config.ts`. Never hardcode style in components or pipeline code.
- `edit.json` and `edl.json` are in **source** seconds. `pipeline/lib/resolve.ts` maps them to output time. Remotion props (`remotion/types.ts`) are in output seconds.
- Remotion Studio writes prop changes back into `remotion/Root.tsx`. Keep `defaultProps` plain (no casts) so those saves still typecheck.
- Run `npm run typecheck` and `npm run selftest` after changing the pipeline. Commit after each milestone.
- Remotion agent skills live in `.claude/skills/` (`remotion-best-practices` is the router). They are not versioned: if the folder is missing, run `npx remotion skills add`.

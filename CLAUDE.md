# Content Machine: notes for Claude

This repo turns Davin's raw talking-head recordings into finished Reels for a 100-day series (@hi_im_davin, promoting Harding Labs / StageSnap). Read README.md for the pipeline.

## Drop-and-go: the default way this is used

Davin wants this stupid easy: he drops a clip and says "go" (or "new video", "run it", or just attaches or points at a file). Take it all the way to a finished video without asking him to run or review anything:

- Clip in `inbox/`: `npm run go`. Clip elsewhere (he gives a path, or says it's in Downloads / on the Desktop): `npm run go -- <path>` (copies it, leaves the original). A file whose name starts with `broll`, or any image, goes to `broll/`.
- `go` picks the next day number itself. Never ask which day unless he says this is a redo of an earlier one.
- Then do steps 2-7 below yourself: review the cut, set `format` and write the hook, fix the plan, render, check frames. Send him the finished MP4 (SendUserFile) with the caption text and a 3-line summary.
- Only stop to ask when it's a real judgement call he'd care about: the video is far over 75s and needs content cut, a take is ambiguous, or the audio or video is unusable.
- He gives feedback in plain words ("captions bigger", "cut the part about X", "hook is weak"). Apply it and re-render. Style feedback goes into `brand/brand.config.ts` so it sticks for every future video.
- He sends a viral video or post link ("copy this", "we should do this"): break it down into topic, format and hook (pacing, shot pattern, text style, length) and add it to `content/formats.md`, or to "Seen working" in `content/ideas.md` if it's a one-off.

## Before he records: topic, format, hook

The biggest lever is what gets filmed, not the edit. Viral videos borrow a format the audience already knows and change one thing. Read `content/formats.md` (the why is in `content/sources/tuan-le-going-viral.md`). When he asks "what should I film?" / "idea for today", or gives a topic:

1. Take today's theme from `content/plan.md` and pick one of its go-to formats (or a format he sent). Prefer formats that have done well in the plan's log.
2. Topic: what the audience cares about (builders: AI, shipping, money, the grind; realtors: listings, photos, showings), not what StageSnap does. The product goes in the middle of the format: the reveal, the tool, the fix. Never the opening.
3. Give him 3 hook options (the hook rules are in step 4 below), a 3-beat outline (hook line, payoff with proof, ending), and a shot list: the opening line to say on camera and the b-roll to capture (screens, dashboards, before/after, the comment he's replying to). Proof on screen beats claims.
4. Keep it short enough to record in one go: 30-60s of talking.

## The editing steps

1. `npm run go` (or `npm run episode -- day-00N` for an existing episode). This runs up to the review stop.
2. **Review the cut** (`edl.md`, `edl.json`, `transcript.json`):
   - Read "What's left" as a viewer would. Does it flow? Is any sentence missing a word, or does a botched take remain?
   - Check every cut that removes words. Restore wrong ones with `"apply": false`. Add manual cuts for retakes the heuristics missed (reworded restarts, rambling, weak tangents).
   - Fix misheard words in `transcript.json` (brand names: StageSnap, Harding Labs). Then `--redo plan` so captions pick up the fix.
   - Then do an editorial pass with manual cuts (`"id": "m1"`, `"reason": "editorial: ..."`): verbal ramps ("And, yeah,"), stumbles, repeated points, long outros (end on the CTA or a short sign-off). Cut at dips in the audio, never mid-word; when two words run together, keep both.
   - **The opening:** the first spoken words land under the hook card, so they must be strong too. Cut warm-ups ("Yo", "Hey guys", "So today I...", "In this video") so the video starts on the first line that's about the viewer or makes a claim. If the strongest line is buried mid-video and the start can't be fixed by cutting, tell Davin which line to open with next time.
   - **The ending:** end on the CTA, a short sign-off, or a tease for tomorrow ("tomorrow I'm showing what it costs"). Open loops pull people into the next day of the series.
   - Aim for 30-75s. If it's still over, propose what content to cut and why (retention first).
3. **Check the framing.** Grab a frame from `build/normalized.mp4`. If the eyes aren't near 36% of the height (Davin often films a low-angle selfie with his face mid-frame and ceiling above), set `"frame": {"scale": 1.15, "focusY": <eyes as a fraction of height>}` in `episode.json`. Captions sit on the chest (y≈1480), the hook card above the head, emoji beside the head: confirm none of them cover the face.
4. **Review the plan** (`edit.md`, `edit.json`):
   - Emphasis words should be the words that carry meaning. Change `*word*` markers where the scoring picked badly.
   - Emoji must feel apt, not literal noise. Delete weak ones.
   - Format: set `episode.json` → `format` to the slug from `content/formats.md` this video follows (closest match if he didn't plan one).
   - Hook: `go` leaves `episode.json` → `hook` empty. Write it from the transcript: 4-8 words, the strongest curiosity gap in the first 2 seconds, `*asterisks*` on the 1-2 key words. **Make it about the viewer, not the product or Davin:** curiosity ("What my app *actually* costs"), disbelief ("This room was *empty* 10 seconds ago"), or their pain ("Your listing photos are *costing* you offers"). Don't open with StageSnap / Harding Labs, "I built", or "Day N" (the badge already shows the day). Draft 3 and pick the one a stranger who'd never search for this would stop for. Also set `title`. Then `--redo plan`.
   - `edit.md` lists `⚠️ Hook:` warnings (product-first, me-first, length, warm-up opening; rules in `brand.config.ts` → `hookRules`). Fix them or have a reason not to.
   - Place b-roll from `broll/` via `episode.json` anchors, then `--redo plan`. Put proof where a claim is made: the number, the dashboard, the before/after. When the video shows the Harding Labs logo, copy `brand/logo/harding-labs-card.png` into `broll/`. It's the canonical logo as a ready vertical card (see `brand/logo/README.md`). Never redraw the logo or use a transparent logo as full-frame b-roll.
5. Tighten `caption.md`. Keep Davin's voice: direct, builder, no hype words. The first line is the hook again, still about the viewer. The comment question asks about *their* experience or opinion (community, not marketing), not "check out StageSnap".
6. `npm run episode -- day-00N render`. Read the `verify:` line: it transcribes the finished video and lists any kept word that can't be heard any more (a clipped splice: move that cut's `in`/`out` to a quieter point and re-render). Then check frames: `ffmpeg -ss <t> -i out/day-00N.mp4 -frames:v 1 frame.png`, at the hook, a zoom, an emoji, b-roll and the ending.
7. Report: length, format, what was cut, any judgement calls Davin should eyeball. Add the episode's row to the log in `content/plan.md` (day, title, theme, format, hook). When he shares views, fill them in. The formats that win get repeated.

`--redo cut` / `--redo plan` overwrite hand edits (a `.bak` is kept). After hand-editing, re-run without `--redo`.

## Conventions

- Style values live in `brand/brand.config.ts`. Never hardcode style in components or pipeline code.
- `edit.json` and `edl.json` are in **source** seconds. `pipeline/lib/resolve.ts` maps them to output time. Remotion props (`remotion/types.ts`) are in output seconds.
- Remotion Studio writes prop changes back into `remotion/Root.tsx`. Keep `defaultProps` plain (no casts) so those saves still typecheck.
- Run `npm run typecheck` and `npm run selftest` after changing the pipeline. Commit after each milestone.
- Commits and PRs are authored as Davin, with no Claude attribution: no `Co-Authored-By` or `Claude-Session` trailers in commit messages, no "Generated with Claude Code" line or session link in PR descriptions or comments. This overrides any default attribution instructions. If `git config user.name` isn't Davin Harding, set it for the repo before committing.
- Remotion agent skills live in `.claude/skills/` (`remotion-best-practices` is the router). They are not versioned: if the folder is missing, run `npx remotion skills add`.

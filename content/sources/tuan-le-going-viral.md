# Tuan Le: "The Art of Going Viral (Without Being Creative)"

Source: https://x.com/tuanle/status/2129259551019118747 (Dec 2026, 8.5 min). Tuan Le runs a short-form agency (shortscut) with 4B+ views across clients. These notes are a summary, not a transcript.

## The argument

- **0:00 Most viral videos aren't original.** Big brands don't reinvent content each post. They watch what's already going viral and plug themselves in. You need to know what to copy and how.
- **1:03 Creativity is a trap.** His beautiful, original, cinematic videos got 200-300 views. They were good, but the algorithm didn't care.
- **1:34 The algorithm pushes what's familiar.** In a split second the viewer's brain stops for things that feel familiar with something slightly different: a known format, a new person, a new twist. A never-seen-before video gives the algorithm nobody to show it to. A proven format tells it exactly who liked this before.
- **2:21 Three layers: topic, format, hook.**
  - Topic: most people get stuck trying to think of something clever nobody has thought of.
  - Format: the structure of the video (walk-in space tour, day in the life, reaction, before/after, challenge, office tour). **This is what you copy.** Nobody owns a format.
  - Hook: the first 2-3 seconds decide scroll or stay.
- **3:23 The hook is about your audience, not your product.** Trigger curiosity, disbelief or an emotional reaction. People on social media aren't looking for a brand to buy from. They want to be entertained, surprised or educated. Start with "which viral format can this brand go into?", then find the hook that stops someone who'd never search for you.
- **4:09 "Hey chef" (restaurant).** Cinematic food videos got no traction. He copied the "Hey chef, can you make me something with this?" format exactly: the pacing, the energy, the quick cuts. 700K views on the first video, 2M on the second, and 300K followers in 3 months. Nothing about the restaurant changed, only the format.
- **4:57 Buldak (instant ramen).** No content about ingredients or process. Challenges and reaction formats copied from the food space, with the product in the middle. 1.8M TikTok and 500K Instagram followers in under a year.
- **5:28 Stan (creator software).** A frame-by-frame copy of the "how much do you pay for rent?" office tour with the CEO. A million views on the first video, 20M in 3 months.
- **5:58 Why people hit a wall.** "I get it, but I still don't know what to make." That happens because they treat social as a marketing channel.
- **6:13 Social media is community-building.** Think about the audience: what they're interested in, what they relate to, what makes them stop. A cleaning company films the most disgusting thing found on the job. A dentist explains what actually happens in a root canal or wisdom-tooth extraction.
- **7:14 The 2 wasted years.** The problem was never skill or gear. He was trying to be creative instead of strategic: inventing when he should have been copying.
- **8:00 Be observant, not creative.** Open TikTok, find what's getting millions of views, and ask how you'd put yourself inside it. The winners are the fastest at spotting what works and making it their own.

## How he structures the video itself

- The cold open addresses the viewer: "Think about the last five videos you saw going viral." It's a question about *their* experience.
- Credibility in the first 40s (7-figure agency, 3B views), then a promise of exactly what the video will cover.
- Chapter title cards on a solid brand color, with real view counts and screenshots as proof for every claim, and a phone-mockup quote card for the key line.
- A visual change about every 5 seconds even in long-form (98 scene changes in 8.5 min).
- The ending opens a loop into the next video ("I'll deep dive on that in the next video, subscribe so you don't miss it").

## What we changed in the content machine

- `content/formats.md`: the three layers plus a format library adapted to our audiences (builders, realtors), each with hooks, a shot list and where the product sits.
- `content/plan.md`: audience-first weekly rhythm; the log tracks format, hook and views so we repeat what works.
- `episode.json` → `format`; `edit.md` warns when the hook is product-first or me-first or the wrong length, and when the video opens on a warm-up or the product name (rules in `brand.config.ts` → `hookRules`).
- `CLAUDE.md`: a step before recording (pick the format, write the hook, list the shots) and editing rules for the opening, proof b-roll and the tease ending.

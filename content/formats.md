# Formats: what to film

Viral videos are rarely original. They take a format the audience already knows and change one thing: a new person, a new setting, a twist. The algorithm knows who liked that format before, so it knows who to show yours to. Something nobody has seen before gives it nothing to go on. (Distilled from [Tuan Le, "The Art of Going Viral"](sources/tuan-le-going-viral.md).)

## The three layers

Every video has three layers. Decide all three **before** recording.

1. **Topic: what the audience cares about, not what we sell.** Social media is a community channel, not a marketing channel. Ask what they're interested in, what they relate to, and what would make them stop. A cleaning company posts the grossest thing they found on the job, not cleaning tips. For us that means AI, building and shipping, money and the founder grind for builders, and listing photos, buyer psychology and slow listings for realtors.
2. **Format: the structure, copied from something that already works.** Nobody owns a format. Copy the pacing, the energy and the shot pattern, then put Davin and the product inside it.
3. **Hook: the first 2-3 seconds, about the viewer.** Trigger curiosity, disbelief or an emotional reaction. A hook about the product has already lost: nobody on Reels is looking for a new app to follow.

**The product goes in the middle, not up front.** Buldak didn't film their ingredients. They dropped their noodles into food challenges and reactions. StageSnap is the reveal in a before/after, the tool in a build challenge, the punchline in a rating video. Never the opening line.

**Stay observant.** When Davin sees a Reel blow up (any niche), send it over. Claude breaks it down into topic, format and hook and adds it below as a new entry. Then check the log in [plan.md](plan.md): the formats that work for us get repeated.

## The library

Each entry: the familiar pattern, our version, hook starters, what to film, and where the product sits. The `slug` goes in `episode.json` → `format`.

### `before-after`: the reveal
- **Familiar from:** makeovers, room transformations, glow-ups.
- **Ours:** an empty listing room, then the staged version. Or messy code, then the shipped feature.
- **Hooks:** "This room was *empty* 10 seconds ago" · "Same room. *$0* spent." · "Which one gets more *showings*?"
- **Film:** the "before" on screen or in person (2-3s), a beat of anticipation, a hard cut to the "after". Screen recording as b-roll (`style: "full"`).
- **Product:** it *is* the reveal. Name it once, after the "after".

### `make-me-something`: a challenge on the spot
- **Familiar from:** "Hey chef, can you make me something with this?"
- **Ours:** someone (a friend, a realtor, a commenter) gives Davin a random app idea and a time limit. He builds it with AI and shows the result.
- **Hooks:** "My friend gave me *10 minutes* to build this" · "You comment it, I *build* it"
- **Film:** the ask (on camera or a comment screenshot), fast cuts of building, a visible timer, the reveal, the reaction.
- **Product:** the AI workflow is the tool. StageSnap appears when the ask is real-estate-shaped.

### `how-much`: the money question
- **Familiar from:** "How much do you pay for rent?" office tours, "what do you do and how much do you make?"
- **Ours:** what it really costs to run an app per month, line by line with receipts. Later: asking other founders what their app makes.
- **Hooks:** "What my app *actually* costs to run" · "This app makes *$X*. Here's the breakdown."
- **Film:** walk through the real dashboards (Stripe, hosting, AI bills) as b-roll. Show the numbers on screen; proof beats claims.
- **Product:** it's the subject, but the hook is the viewer's curiosity about money.

### `reaction`: show a real person's response
- **Familiar from:** reaction and duet videos, "showing my dad X".
- **Ours:** a realtor reacts to virtual staging. A non-tech friend reacts to something built in an hour.
- **Hooks:** "I showed a realtor *this*" · "My dad thinks this is *witchcraft*"
- **Film:** split framing (their face on top, the thing below) or cut back and forth. Keep the first genuine reaction.
- **Product:** the thing being reacted to.

### `rating`: rate real examples
- **Familiar from:** "Rating X out of 10", tier lists.
- **Ours:** rating real listing photos from public listings. Rating AI app landing pages.
- **Hooks:** "Rating real listing photos *1-10*" · "This listing photo is *costing* them offers"
- **Film:** screenshots as b-roll, a quick verdict for each, then the fix on the worst one.
- **Product:** the fix on the worst example (StageSnap stages the empty room).

### `worst-find`: the gross or shocking thing from the job
- **Familiar from:** "The most disgusting thing I found cleaning", "craziest thing a patient said".
- **Ours:** the worst listing photo of the week. The dumbest bug I shipped. The most expensive AI mistake I've made.
- **Hooks:** "The *worst* listing photo I saw this week" · "This bug cost me *$300*"
- **Film:** the thing itself on screen within the first 2s, then the story.
- **Product:** optional. Mention it only if it's how the problem got fixed.

### `explainer`: answer what people wonder
- **Familiar from:** "What actually happens during a root canal?"
- **Ours:** what really happens when you ask AI to build an app. How virtual staging works. Why some listings sit for months.
- **Hooks:** "What *actually* happens when you…" · "Everyone says X. Here's what's *really* going on."
- **Film:** talking head plus 2-3 b-roll proofs (screens, diagrams).
- **Product:** an example in the middle.

### `hot-take`: a contrarian opinion
- **Familiar from:** "Stop doing X", "Unpopular opinion".
- **Ours:** AI and building takes: "You don't need to learn to code", "Stop building features nobody asked for".
- **Hooks:** "*Stop* building your app like this" · "Unpopular opinion: *X*"
- **Film:** the take in the first line, one reason, one proof, the turn. Under 45s.
- **Product:** usually none. This builds the audience.

### `list`: N things
- **Familiar from:** "3 things I'd never do again", "things that just make sense".
- **Ours:** mistakes from the first apps, tools that changed how I build, things realtors should never do in listing photos.
- **Hooks:** "*3* things I'd never do again building an app"
- **Film:** count each item on screen (hook card or caption emphasis). Quick pace, one sentence per item.
- **Product:** at most one item.

### `day-in-life`: the solo founder's day
- **Familiar from:** "Day in the life of a…"
- **Ours:** a solo founder's real day in 30s: code, calls, the gym, the 1am bug.
- **Hooks:** "Day in the life of a *solo* app founder" · "What a *$0*-salary founder does all day"
- **Film:** 10-15 clips of 1-3s each through the day, plus a voiceover or one talking-head line.
- **Product:** a glimpse on the laptop screen.

### `reply`: answer a comment
- **Familiar from:** TikTok comment-reply stickers.
- **Ours:** reply to a real comment (questions, doubters, requests). This is pure community-building.
- **Hooks:** start by reading the comment out loud.
- **Film:** the comment screenshot as the first frame, then the answer.
- **Product:** only if the comment asks about it.

### `progress-check`: the series pulse
- **Familiar from:** "Day X of Y" challenges.
- **Ours:** honest check-ins on the 100 days: numbers, what worked, what flopped.
- **Hooks:** lead with the result, not the day: "*0* to 1,000 followers. What worked." The Day badge already shows the day number.
- **Film:** real analytics screenshots as b-roll.
- **Product:** a mention in passing.

## Adding a format

When Davin sends a viral video (any niche), add an entry with the same fields. Write down what to copy (pacing, shot pattern, text style, length) and what to swap in (Davin, the audience's topic, the product's spot).

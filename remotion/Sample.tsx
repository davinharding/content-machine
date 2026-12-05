import React from "react";
import { EpisodeView } from "./Episode";
import type { RenderProps } from "./types";

/** 10-second style test over a placeholder video (public/sample/placeholder.mp4). */
export const sampleProps: RenderProps = {
  videoSrc: "sample/placeholder.mp4",
  durationSec: 10,
  day: 1,
  totalDays: 100,
  hook: { text: "I built an app *nobody knows* exists", durationSec: 2.2 },
  captions: [
    ["Day", "one", "of"], ["a", "hundred."], ["I", "built", "an"], ["app", "that", "stages"],
    ["empty", "houses"], ["in", "seconds."], ["And", "almost", "nobody"], ["knows", "it", "exists."],
    ["That", "changes"], ["today."],
  ].map((words, i, all) => {
    const start = 0.4 + (i * 9.4) / all.length;
    const emph = ["hundred.", "stages", "seconds.", "nobody", "today."];
    return {
      startSec: start,
      endSec: start + 9.4 / all.length,
      words: words.map((w) => ({ text: w, emphasis: emph.includes(w) })),
    };
  }),
  zooms: [
    { atSec: 2.6, scale: 1.12 },
    { atSec: 5.4, scale: 1.0 },
    { atSec: 7.2, scale: 1.2 },
    { atSec: 9.0, scale: 1.0 },
  ],
  emojis: [
    { atSec: 3.8, emoji: "🏠" },
    { atSec: 6.6, emoji: "🤫" },
  ],
  sfx: [
    { atSec: 3.8, kind: "pop" },
    { atSec: 6.6, kind: "pop" },
    { atSec: 7.2, kind: "whoosh" },
  ],
  broll: [],
};

export const Sample: React.FC = () => <EpisodeView p={sampleProps} />;

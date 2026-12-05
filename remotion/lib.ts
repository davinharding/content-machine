import { Easing, interpolate } from "remotion";

/** Seconds -> frames at the composition fps. */
export const sec = (s: number, fps: number) => Math.round(s * fps);

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0 -> 1 pop progress with a little overshoot, over `ms` starting at frame `startFrame`. */
export const pop = (frame: number, startFrame: number, ms: number, fps: number) =>
  interpolate(frame, [startFrame, startFrame + (ms / 1000) * fps], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.back(2.2)),
  });

/** Split "Stages *empty houses* fast" into segments with highlight flags. */
export const parseHighlights = (text: string) =>
  text
    .split(/(\*[^*]+\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("*") && part.endsWith("*")
        ? { text: part.slice(1, -1), highlight: true }
        : { text: part, highlight: false },
    );

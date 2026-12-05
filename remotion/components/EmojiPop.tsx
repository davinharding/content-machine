import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import { clamp, pop } from "../lib";

const e = brand.emoji;

/** One emoji that pops in above the captions. Mount inside a <Sequence>. */
export const EmojiPop: React.FC<{ emoji: string; durationSec: number; seed: number }> = ({
  emoji,
  durationSec,
  seed,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, 0, e.popMs, fps);
  const total = durationSec * fps;
  const out = interpolate(frame, [total - 5, total], [1, 0], clamp);
  // Deterministic tilt/offset per pop so they don't all look identical.
  const tilt = ((seed * 37) % 24) - 12;
  const spot = e.positions[seed % e.positions.length];
  const float = interpolate(frame, [0, total], [0, -30], clamp);

  return (
    <div
      style={{
        position: "absolute",
        left: spot.x,
        top: spot.y + float,
        translate: "-50% -50%",
        fontSize: e.size,
        lineHeight: 1,
        scale: String(p * out),
        rotate: `${tilt}deg`,
        filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.4))",
      }}
    >
      {emoji}
    </div>
  );
};

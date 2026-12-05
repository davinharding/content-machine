import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import { FONT_STACK } from "../fonts";
import { clamp, parseHighlights, pop } from "../lib";

const h = brand.hookCard;

/** Big text over the first ~2 seconds. Mount inside a <Sequence> sized to its duration. */
export const HookCard: React.FC<{ text: string; durationSec: number }> = ({ text, durationSec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = pop(frame, 0, h.enterMs, fps);
  const total = durationSec * fps;
  const exit = interpolate(frame, [total - (h.exitMs / 1000) * fps, total], [1, 0], clamp);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: h.centerY,
        display: "flex",
        justifyContent: "center",
        translate: "0 -50%",
      }}
    >
      <div
        style={{
          maxWidth: h.maxWidth,
          background: h.background,
          color: h.textColor,
          fontFamily: FONT_STACK,
          fontSize: h.fontSize,
          fontWeight: h.fontWeight,
          lineHeight: h.lineHeight,
          textAlign: "center",
          padding: `${h.paddingY}px ${h.paddingX}px`,
          borderRadius: h.radius,
          rotate: `${h.rotationDeg}deg`,
          scale: String(0.7 + 0.3 * enter),
          opacity: Math.min(enter * 1.5, 1) * exit,
          boxShadow: "0 18px 60px rgba(0,0,0,0.45)",
          textWrap: "balance",
        }}
      >
        {parseHighlights(text).map((seg, i) => (
          <span key={i} style={seg.highlight ? { color: h.highlightColor } : undefined}>
            {seg.text}
          </span>
        ))}
      </div>
    </div>
  );
};

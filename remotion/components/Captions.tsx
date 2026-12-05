import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import { FONT_STACK } from "../fonts";
import { pop } from "../lib";
import type { CaptionChunk } from "../types";

const c = brand.captions;

/** 2-3 word chunks, centered in the lower-middle, emphasis word amber with a scale-pop. */
export const Captions: React.FC<{ chunks: CaptionChunk[] }> = ({ chunks }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunk = chunks.find((ch) => t >= ch.startSec && t < ch.endSec);
  if (!chunk) return null;

  // One line if it fits at a readable size; otherwise wrap, shrinking only if a single word is too long.
  const total = chunk.words.map((w) => w.text).join(" ").length;
  const longest = Math.max(...chunk.words.map((w) => w.text.length));
  const oneLine = c.maxWidth / (total * c.charWidthEm);
  const singleLine = oneLine >= c.fontSize * c.singleLineMinScale;
  const fontSize = Math.max(c.minFontSize, Math.min(c.fontSize, c.maxWidth / ((singleLine ? total : longest) * c.charWidthEm)));

  const startFrame = Math.round(chunk.startSec * fps);
  const p = pop(frame, startFrame, c.popMs, fps);
  const scale = c.popFromScale + (1 - c.popFromScale) * p;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: c.centerY,
        display: "flex",
        justifyContent: "center",
        translate: "0 -50%",
      }}
    >
      <div
        style={{
          maxWidth: c.maxWidth,
          textAlign: "center",
          fontFamily: FONT_STACK,
          fontSize,
          fontWeight: c.fontWeight,
          lineHeight: c.lineHeight,
          color: c.textColor,
          textTransform: c.uppercase ? "uppercase" : "none",
          WebkitTextStroke: `${c.strokeWidth}px ${c.strokeColor}`,
          paintOrder: "stroke fill",
          textShadow: "0 8px 24px rgba(0,0,0,0.45)",
          scale: String(scale),
          textWrap: "balance",
          whiteSpace: singleLine ? "nowrap" : "normal",
        }}
      >
        {chunk.words.map((w, i) => (
          <React.Fragment key={i}>
            {i > 0 ? " " : null}
            <span
              style={
                w.emphasis
                  ? {
                      color: c.emphasisColor,
                      display: "inline-block",
                      scale: String(1 + (c.emphasisPopScale - 1) * Math.sin(Math.PI * Math.min(p, 1))),
                    }
                  : undefined
              }
            >
              {c.stripPunctuation ? w.text.replace(/[.,;:…]+(["')]?)$/, "$1") : w.text}
            </span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

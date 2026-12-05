import React from "react";
import { Video } from "@remotion/media";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import { clamp } from "../lib";
import type { BRollInsert } from "../types";

const b = brand.broll;

/** A b-roll / screen-recording insert. Mount inside a <Sequence>. The speaker's audio keeps playing underneath. */
export const BRoll: React.FC<{ insert: BRollInsert }> = ({ insert }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const style = insert.style ?? b.defaultStyle;
  const enter = interpolate(frame, [0, (b.enterMs / 1000) * fps], [0, 1], clamp);
  // Slow push-in keeps static screens alive.
  const drift = interpolate(frame, [0, insert.durationSec * fps], [1.0, 1.06], clamp);
  const isImage = insert.kind === "image" || /\.(png|jpe?g|webp)$/i.test(insert.src);

  const media = isImage ? (
    <Img src={staticFile(insert.src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(drift) }} />
  ) : (
    <Video
      src={staticFile(insert.src)}
      muted
      trimBefore={Math.round((insert.trimSec ?? 0) * fps)}
      objectFit="cover"
      style={{ width: "100%", height: "100%", scale: String(drift) }}
    />
  );

  if (style === "split") {
    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: b.splitHeight,
          overflow: "hidden",
          borderBottomLeftRadius: b.radius,
          borderBottomRightRadius: b.radius,
          translate: `0 ${(1 - enter) * -60}px`,
          opacity: enter,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
        }}
      >
        {media}
      </div>
    );
  }
  return <div style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: enter }}>{media}</div>;
};

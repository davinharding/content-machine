import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import type { ZoomKey } from "../types";

const z = brand.zoom;

/** Scales its children by the zoom keyframes. Each key holds until the next one (punch-in style). */
export const Zoom: React.FC<{ keys: ZoomKey[]; children: React.ReactNode }> = ({ keys, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  let idx = -1;
  for (let i = 0; i < keys.length; i++) if (keys[i].atSec <= t) idx = i;
  const current = idx >= 0 ? keys[idx].scale : z.baseScale;
  const previous = idx > 0 ? keys[idx - 1].scale : z.baseScale;
  const startFrame = idx >= 0 ? keys[idx].atSec * fps : 0;
  const easeFrames = Math.max((z.easeMs / 1000) * fps, 0.001);
  const scale = interpolate(frame, [startFrame, startFrame + easeFrames], [previous, current], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        scale: String(scale),
        transformOrigin: `${z.originX * 100}% ${z.originY * 100}%`,
      }}
    >
      {children}
    </div>
  );
};

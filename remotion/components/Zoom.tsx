import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../../brand/brand.config";
import type { Frame, ZoomKey } from "../types";

const z = brand.zoom;

/**
 * Reframes and punches in on its children. The base frame crop and each zoom key multiply into one
 * scale; the picture is then shifted so the eyes (focusY in the source) sit at brand.zoom.originY,
 * as far as possible without showing an edge. Each key holds until the next one (punch-in style).
 */
export const Zoom: React.FC<{ keys: ZoomKey[]; frame?: Frame; children: React.ReactNode }> = ({ keys, frame: base, children }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const f = base ?? z.defaultFrame;

  let idx = -1;
  for (let i = 0; i < keys.length; i++) if (keys[i].atSec <= t) idx = i;
  const current = idx >= 0 ? keys[idx].scale : z.baseScale;
  const previous = idx > 0 ? keys[idx - 1].scale : z.baseScale;
  const startFrame = idx >= 0 ? keys[idx].atSec * fps : 0;
  const easeFrames = Math.max((z.easeMs / 1000) * fps, 0.001);
  const punch = interpolate(frame, [startFrame, startFrame + easeFrames], [previous, current], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const s = f.scale * punch;
  const tx = (width - width * s) * z.originX;
  const ty = Math.min(0, Math.max(height - height * s, z.originY * height - f.focusY * height * s));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transformOrigin: "0 0",
        transform: `translate(${tx}px, ${ty}px) scale(${s})`,
      }}
    >
      {children}
    </div>
  );
};

import React from "react";
import { brand } from "../../brand/brand.config";

const p = brand.progressBar;

/** Thin bar along one edge, filled to day/totalDays. Static: it marks series progress, not playback. */
export const ProgressBar: React.FC<{ day: number; totalDays: number }> = ({ day, totalDays }) => {
  const pct = Math.max(0, Math.min(1, day / totalDays)) * 100;
  const vertical = p.edge === "left";
  const track: React.CSSProperties = vertical
    ? { left: 0, top: 0, bottom: 0, width: p.thickness }
    : { left: 0, right: 0, height: p.thickness, [p.edge]: 0 };
  const fill: React.CSSProperties = vertical
    ? { left: 0, bottom: 0, width: "100%", height: `${pct}%` }
    : { left: 0, top: 0, height: "100%", width: `${pct}%` };
  return (
    <div style={{ position: "absolute", background: p.trackColor, ...track }}>
      <div style={{ position: "absolute", background: p.fillColor, ...fill }} />
    </div>
  );
};

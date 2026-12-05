import React from "react";
import { brand } from "../../brand/brand.config";
import { FONT_STACK } from "../fonts";

const b = brand.dayBadge;

/** Persistent "DAY X/100" pill. Series signature: on every video. */
export const DayBadge: React.FC<{ day: number; totalDays: number }> = ({ day, totalDays }) => {
  const side = b.corner === "top-left" ? { left: b.x } : { right: b.x };
  return (
    <div
      style={{
        position: "absolute",
        top: b.y,
        ...side,
        fontFamily: FONT_STACK,
        fontSize: b.fontSize,
        fontWeight: b.fontWeight,
        letterSpacing: "0.02em",
        color: b.textColor,
        background: b.background,
        border: `${b.borderWidth}px solid ${b.borderColor}`,
        borderRadius: b.radius,
        padding: `${b.paddingY}px ${b.paddingX}px`,
        lineHeight: 1,
        boxShadow: "0 6px 24px rgba(0,0,0,0.35)",
      }}
    >
      DAY <span style={{ color: b.dayColor }}>{day}</span>
      <span style={{ opacity: 0.7 }}>/{totalDays}</span>
    </div>
  );
};

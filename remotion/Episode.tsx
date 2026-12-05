import React from "react";
import { Audio, Video } from "@remotion/media";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { brand } from "../brand/brand.config";
import { BRoll } from "./components/BRoll";
import { Captions } from "./components/Captions";
import { DayBadge } from "./components/DayBadge";
import { EmojiPop } from "./components/EmojiPop";
import { HookCard } from "./components/HookCard";
import { ProgressBar } from "./components/ProgressBar";
import { Zoom } from "./components/Zoom";
import "./fonts";
import { sec } from "./lib";
import type { EpisodeCompositionProps, RenderProps } from "./types";

/** The whole look, driven entirely by resolved props. */
export const EpisodeView: React.FC<{ p: RenderProps }> = ({ p }) => {
  const { fps } = useVideoConfig();
  const hookDur = p.hook?.durationSec ?? brand.hookCard.durationSec;

  return (
    <AbsoluteFill style={{ backgroundColor: brand.colors.navy }}>
      <Zoom keys={p.zooms} frame={p.frame}>
        <Video src={staticFile(p.videoSrc)} objectFit="cover" style={{ width: "100%", height: "100%" }} />
      </Zoom>

      {p.broll.map((b, i) => (
        <Sequence key={`b${i}`} from={sec(b.atSec, fps)} durationInFrames={Math.max(1, sec(b.durationSec, fps))} name={`B-roll ${i + 1}`}>
          <BRoll insert={b} />
        </Sequence>
      ))}

      <Captions chunks={p.captions} />

      {p.emojis.map((e, i) => {
        const d = e.durationSec ?? brand.emoji.durationSec;
        return (
          <Sequence key={`e${i}`} from={sec(e.atSec, fps)} durationInFrames={Math.max(1, sec(d, fps))} name={`Emoji ${e.emoji}`}>
            <EmojiPop emoji={e.emoji} durationSec={d} seed={i + 1} />
          </Sequence>
        );
      })}

      {p.hook ? (
        <Sequence from={0} durationInFrames={sec(hookDur, fps)} name="Hook card">
          <HookCard text={p.hook.text} durationSec={hookDur} />
        </Sequence>
      ) : null}

      <ProgressBar day={p.day} totalDays={p.totalDays} />
      <DayBadge day={p.day} totalDays={p.totalDays} />

      {p.sfx.map((s, i) => {
        const cfg = brand.sfx[s.kind];
        return (
          <Sequence key={`s${i}`} from={sec(s.atSec, fps)} name={`SFX ${s.kind}`} layout="none">
            <Audio src={staticFile(cfg.file)} volume={s.volume ?? cfg.volume} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const Episode: React.FC<EpisodeCompositionProps> = ({ resolved, episodeId }) => {
  if (!resolved) {
    return (
      <AbsoluteFill style={{ background: brand.colors.navy, color: "white", fontSize: 48, padding: 80, justifyContent: "center" }}>
        No props for "{episodeId}". Run: npm run episode -- {episodeId}
      </AbsoluteFill>
    );
  }
  return <EpisodeView p={resolved} />;
};

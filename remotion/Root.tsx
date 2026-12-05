import React from "react";
import { Composition, staticFile } from "remotion";
import { brand } from "../brand/brand.config";
import { Episode } from "./Episode";
import { Sample, sampleProps } from "./Sample";
import type { EpisodeCompositionProps, RenderProps } from "./types";

const { width, height, fps } = brand.format;

export const Root: React.FC = () => (
  <>
    <Composition
      id="Episode"
      component={Episode}
      width={width}
      height={height}
      fps={fps}
      durationInFrames={fps * 10}
      defaultProps={{ episodeId: "day-001" } as EpisodeCompositionProps}
      calculateMetadata={async ({ props }) => {
        if (props.resolved) {
          return { durationInFrames: Math.ceil(props.resolved.durationSec * fps), props };
        }
        try {
          const res = await fetch(staticFile(`episodes/${props.episodeId}/props.json`));
          if (!res.ok) throw new Error(String(res.status));
          const resolved = (await res.json()) as RenderProps;
          return { durationInFrames: Math.ceil(resolved.durationSec * fps), props: { ...props, resolved } };
        } catch {
          return { durationInFrames: fps * 5, props };
        }
      }}
    />
    <Composition
      id="Sample"
      component={Sample}
      width={width}
      height={height}
      fps={fps}
      durationInFrames={Math.round(sampleProps.durationSec * fps)}
    />
  </>
);

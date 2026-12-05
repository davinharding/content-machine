/** Milestone 1: render a 10-second style sample over a generated placeholder video. */
import path from "node:path";
import { brand } from "../brand/brand.config";
import { ffmpeg } from "./lib/exec";
import { exists } from "./lib/io";
import { PUBLIC_DIR, ROOT } from "./lib/paths";
import { syncBrandToPublic } from "./lib/public";
import { renderComposition } from "./lib/remotion";

const { width, height, fps } = brand.format;
const placeholder = path.join(PUBLIC_DIR, "sample/placeholder.mp4");

export const ensurePlaceholder = async () => {
  if (exists(placeholder)) return;
  await import("node:fs").then((fs) => fs.mkdirSync(path.dirname(placeholder), { recursive: true }));
  // Slow-moving gradient with a soft "head" blob so zooms are visible.
  await ffmpeg([
    "-f", "lavfi", "-i", `gradients=s=${width}x${height}:c0=0x334155:c1=0x0f172a:c2=0x1e3a5f:speed=0.015:r=${fps}:d=10`,
    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-filter_complex",
    `[0:v]drawbox=x=${width / 2 - 170}:y=${height * 0.36 - 210}:w=340:h=420:color=0xcbd5e1@0.35:t=fill,` +
      `drawbox=x=${width / 2 - 330}:y=${height * 0.36 + 230}:w=660:h=900:color=0x94a3b8@0.25:t=fill,format=yuv420p[v]`,
    "-map", "[v]", "-map", "1:a", "-t", "10",
    "-c:v", "libx264", "-crf", "20", "-c:a", "aac", "-shortest", placeholder,
  ]);
};

const main = async () => {
  syncBrandToPublic();
  await ensurePlaceholder();
  const output = path.join(ROOT, "out/sample.mp4");
  await renderComposition({ compositionId: "Sample", inputProps: {}, output });
  console.log(`\nSample rendered: ${path.relative(ROOT, output)}`);
};

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => {
  console.error(e);
  process.exit(1);
});

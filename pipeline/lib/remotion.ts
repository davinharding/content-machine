import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { brand } from "../../brand/brand.config";
import { syncBrandToPublic } from "./public";
import { PUBLIC_DIR, ROOT } from "./paths";

let serveUrl: string | null = null;

const getBundle = async () => {
  if (serveUrl) return serveUrl;
  syncBrandToPublic();
  process.stdout.write("  bundling Remotion project...\n");
  serveUrl = await bundle({
    entryPoint: path.join(ROOT, "remotion/index.ts"),
    publicDir: PUBLIC_DIR,
    // Don't copy gigabytes of footage into the bundle: link it.
    symlinkPublicDir: true,
  });
  return serveUrl;
};

export const renderComposition = async (opts: {
  compositionId: string;
  inputProps: Record<string, unknown>;
  output: string;
}) => {
  const url = await getBundle();
  const composition = await selectComposition({ serveUrl: url, id: opts.compositionId, inputProps: opts.inputProps });
  let last = -1;
  await renderMedia({
    composition,
    serveUrl: url,
    codec: "h264",
    crf: brand.encode.crf,
    x264Preset: brand.encode.preset as "medium",
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    audioBitrate: brand.encode.audioBitrate,
    imageFormat: "jpeg",
    jpegQuality: 95,
    outputLocation: opts.output,
    inputProps: opts.inputProps,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= last + 10) {
        last = pct - (pct % 10);
        process.stdout.write(`  render ${last}%\n`);
      }
    },
  });
};

import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import { brand } from "../brand/brand.config";

// Variable font: one file covers every weight we use.
export const fontsReady = loadFont({
  family: brand.font.family,
  url: staticFile(brand.font.file),
  weight: "100 900",
});

export const FONT_STACK = `${brand.font.family}, system-ui, sans-serif`;

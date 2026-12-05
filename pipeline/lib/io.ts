import fs from "node:fs";
import path from "node:path";

export const exists = (p: string) => fs.existsSync(p);

export const readJson = <T>(p: string): T => JSON.parse(fs.readFileSync(p, "utf8")) as T;

export const writeJson = (p: string, data: unknown) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + "\n");
};

export const writeText = (p: string, text: string) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};

/** Hard-link (free, no copy) and fall back to copy across volumes. */
export const linkOrCopy = (src: string, dest: string) => {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.rmSync(dest, { force: true });
  try {
    fs.linkSync(src, dest);
  } catch {
    fs.copyFileSync(src, dest);
  }
};

export const listMedia = (dir: string, exts = /\.(mov|mp4|m4v)$/i) =>
  exists(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => exts.test(f) && !f.startsWith("."))
        .sort()
        .map((f) => path.join(dir, f))
    : [];

export const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, "0")}`;
};

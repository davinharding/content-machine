import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PUBLIC_DIR = path.join(ROOT, "public");
export const EPISODES_DIR = path.join(ROOT, "episodes");
export const WHISPER_MODELS_DIR = path.join(ROOT, ".whisper");

export const episodePaths = (id: string) => {
  const dir = path.join(EPISODES_DIR, id);
  const build = path.join(dir, "build");
  return {
    id,
    dir,
    raw: path.join(dir, "raw"),
    broll: path.join(dir, "broll"),
    build,
    episodeJson: path.join(dir, "episode.json"),
    normalized: path.join(build, "normalized.mp4"),
    audio: path.join(build, "audio.wav"),
    cutVideo: path.join(build, "cut.mp4"),
    overlay: path.join(build, "overlay.mp4"),
    props: path.join(build, "props.json"),
    transcript: path.join(dir, "transcript.json"),
    edl: path.join(dir, "edl.json"),
    edlSummary: path.join(dir, "edl.md"),
    edit: path.join(dir, "edit.json"),
    editSummary: path.join(dir, "edit.md"),
    captionMd: path.join(dir, "caption.md"),
    outDir: path.join(dir, "out"),
    outVideo: path.join(dir, "out", `${id}.mp4`),
    /** Paths inside the Remotion public dir (relative, for staticFile()). */
    publicRel: {
      dir: `episodes/${id}`,
      cutVideo: `episodes/${id}/cut.mp4`,
      props: `episodes/${id}/props.json`,
      broll: (file: string) => `episodes/${id}/broll/${file}`,
    },
  };
};

export type EpisodePaths = ReturnType<typeof episodePaths>;

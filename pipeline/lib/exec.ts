import { spawn } from "node:child_process";

/** Run a command, capture stdout/stderr, reject on non-zero exit. */
export const run = (
  bin: string,
  args: string[],
  opts: { quiet?: boolean; cwd?: string } = {},
): Promise<{ stdout: string; stderr: string }> =>
  new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd: opts.cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => {
      stderr += d;
      if (!opts.quiet) process.stderr.write(d);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${bin} exited with ${code}\n${stderr.slice(-4000)}`));
    });
  });

export const ffmpeg = (args: string[], quiet = true) =>
  run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { quiet });

export const probeDuration = async (file: string) => {
  const { stdout } = await run(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
    { quiet: true },
  );
  return Number(stdout.trim());
};

export const probe = async (file: string) => {
  const { stdout } = await run(
    "ffprobe",
    ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file],
    { quiet: true },
  );
  return JSON.parse(stdout) as {
    streams: Array<Record<string, unknown> & { codec_type: string }>;
    format: { duration: string };
  };
};

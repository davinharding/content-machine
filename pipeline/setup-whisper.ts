/** Download the local whisper.cpp model (once). The whisper-cli binary comes from `brew install whisper-cpp`. */
import { downloadWhisperModel } from "@remotion/install-whisper-cpp";
import { run } from "./lib/exec";
import { WHISPER_MODELS_DIR } from "./lib/paths";
import { WHISPER_MODEL } from "./transcribe";

export const ensureWhisper = async () => {
  try {
    await run("whisper-cli", ["--help"], { quiet: true });
  } catch {
    throw new Error("whisper-cli not found. Install it with: brew install whisper-cpp");
  }
  await downloadWhisperModel({ model: WHISPER_MODEL, folder: WHISPER_MODELS_DIR, printOutput: true });
};

if (import.meta.url === `file://${process.argv[1]}`) {
  await ensureWhisper();
  console.log("whisper ready");
}

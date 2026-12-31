import { spawn } from "child_process";

export function parseDurationSeconds(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return Math.round(duration * 1000) / 1000;
}

export function probeMediaDuration(filePath) {
  return new Promise((resolve) => {
    if (!filePath) {
      resolve(null);
      return;
    }

    const child = spawn(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { windowsHide: true }
    );

    let stdout = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.on("error", () => resolve(null));
    child.on("close", () => {
      resolve(parseDurationSeconds(stdout.trim()));
    });
  });
}

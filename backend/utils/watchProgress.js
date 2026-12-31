const MEDIA_TYPES = new Set(["video", "mp3"]);
const MIN_RESUME_SECONDS = 5;
const END_REMAINING_SECONDS = 8;
const END_RATIO = 0.95;

export function parseMediaType(value) {
  const mediaType = String(value ?? "").trim().toLowerCase();
  return MEDIA_TYPES.has(mediaType) ? mediaType : null;
}

export function parseMediaId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

export function parseSeconds(value, { allowZero = true } = {}) {
  if (value === null || value === undefined || value === "") return null;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  if (!allowZero && seconds === 0) return 0;
  return seconds;
}

export function isFinished(position, duration) {
  if (!Number.isFinite(position) || position <= 0) return false;
  if (!Number.isFinite(duration) || duration <= 0) return false;
  if (duration - position <= END_REMAINING_SECONDS) return true;
  return position / duration >= END_RATIO;
}

export function shouldResume(position, duration) {
  if (!Number.isFinite(position) || position < MIN_RESUME_SECONDS) return false;
  if (isFinished(position, duration)) return false;
  return true;
}

export function emptyProgress() {
  return { position: 0, duration: null, updatedAt: null, saved: false };
}

import { api, useAuthStore } from './axios';

const MIN_RESUME_SECONDS = 5;
const END_REMAINING_SECONDS = 8;
const END_RATIO = 0.95;
const KEY_PREFIX = 'yt-dlp-watch-progress';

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

function storageKey(userId, mediaType, mediaId) {
  return `${KEY_PREFIX}:${userId}:${mediaType}:${mediaId}`;
}

function normalizeProgress(value) {
  if (!value || typeof value !== 'object') {
    return { position: 0, duration: null, updatedAt: 0, saved: false };
  }
  const position = Number(value.position);
  const duration = value.duration == null ? null : Number(value.duration);
  const updatedAt = value.updatedAt ? new Date(value.updatedAt).getTime() : 0;
  const saved = value.saved === true || (Number.isFinite(position) && position > 0);
  return {
    position: Number.isFinite(position) && position > 0 ? position : 0,
    duration: Number.isFinite(duration) && duration > 0 ? duration : null,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
    saved,
  };
}

export function readLocalWatchProgress(userId, mediaType, mediaId) {
  if (!userId || !mediaType || !mediaId) return normalizeProgress(null);
  try {
    const raw = localStorage.getItem(storageKey(userId, mediaType, mediaId));
    return normalizeProgress(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeProgress(null);
  }
}

export function writeLocalWatchProgress(userId, mediaType, mediaId, progress) {
  if (!userId || !mediaType || !mediaId) return;
  const key = storageKey(userId, mediaType, mediaId);
  const next = normalizeProgress({ ...progress, updatedAt: progress.updatedAt || Date.now() });
  if (next.position < MIN_RESUME_SECONDS || isFinished(next.position, next.duration)) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(key, JSON.stringify(next));
}

function newerProgress(local, remote) {
  if (!remote || (!remote.position && !remote.updatedAt)) return local;
  if (!local.updatedAt) return remote;
  if (!remote.updatedAt) return local;
  return remote.updatedAt >= local.updatedAt ? remote : local;
}

export async function loadWatchProgress(userId, mediaType, mediaId) {
  const local = readLocalWatchProgress(userId, mediaType, mediaId);
  try {
    const { data } = await api.get(`/watch-progress/${mediaType}/${mediaId}`);
    const remote = normalizeProgress(data);
    if (!remote.saved) {
      return local.saved ? local : remote;
    }
    const chosen = newerProgress(local, remote);
    if (chosen.position) {
      writeLocalWatchProgress(userId, mediaType, mediaId, chosen);
    }
    return chosen;
  } catch {
    return local;
  }
}

export async function saveWatchProgress(userId, mediaType, mediaId, position, duration) {
  const payload = {
    position: Number(position) || 0,
    duration: Number.isFinite(Number(duration)) ? Number(duration) : null,
    updatedAt: Date.now(),
  };
  writeLocalWatchProgress(userId, mediaType, mediaId, payload);
  try {
    await api.put(`/watch-progress/${mediaType}/${mediaId}`, {
      position: payload.position,
      duration: payload.duration,
    });
  } catch {
    /* Local progress still lets this device resume if the network save fails. */
  }
}

export function saveWatchProgressKeepalive(userId, mediaType, mediaId, position, duration) {
  const payload = {
    position: Number(position) || 0,
    duration: Number.isFinite(Number(duration)) ? Number(duration) : null,
    updatedAt: Date.now(),
  };
  writeLocalWatchProgress(userId, mediaType, mediaId, payload);

  const token = useAuthStore.getState().accessToken;
  const baseURL = api.defaults.baseURL;
  if (!token || !baseURL) return;

  try {
    fetch(`${baseURL}/watch-progress/${mediaType}/${mediaId}`, {
      method: 'PUT',
      keepalive: true,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        position: payload.position,
        duration: payload.duration,
      }),
    }).catch(() => {});
  } catch {
    /* Closing the page can interrupt the request; local storage already has the spot. */
  }
}

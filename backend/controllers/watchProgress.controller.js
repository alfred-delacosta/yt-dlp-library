import { sqlGetVideo } from "../db/queries.videos.js";
import { getMp3 } from "../db/queries.mp3s.js";
import {
  sqlDeleteWatchProgress,
  sqlGetWatchProgress,
  sqlListWatchProgress,
  sqlUpsertWatchProgress,
} from "../db/queries.watchProgress.js";
import {
  emptyProgress,
  isFinished,
  parseMediaId,
  parseMediaType,
  parseSeconds,
} from "../utils/watchProgress.js";

function serialize(row) {
  if (!row) return { ...emptyProgress(), saved: false };
  return {
    position: Number(row.positionSeconds) || 0,
    duration: row.durationSeconds == null ? null : Number(row.durationSeconds),
    updatedAt: row.updatedAt,
    saved: true,
  };
}

async function ownsMedia(userId, mediaType, mediaId) {
  if (mediaType === "video") {
    const rows = await sqlGetVideo(userId, mediaId);
    return rows.length > 0;
  }
  const rows = await getMp3(userId, mediaId);
  return rows.length > 0;
}

function readIds(req, res) {
  const mediaType = parseMediaType(req.params.mediaType);
  const mediaId = parseMediaId(req.params.mediaId);
  if (!mediaType || !mediaId) {
    res.status(400).json({ message: "A valid media type and id are required." });
    return null;
  }
  return { mediaType, mediaId };
}

export const listWatchProgress = async (req, res) => {
  try {
    const rows = await sqlListWatchProgress(req.userId);
    return res.json(
      rows.map((row) => {
        const isVideo = row.mediaType === "video";
        return {
          mediaType: row.mediaType,
          mediaId: Number(row.mediaId),
          id: Number(row.mediaId),
          name: isVideo ? row.videoName : row.mp3Name,
          videoPath: row.videoPath || null,
          mp3Path: row.mp3Path || null,
          thumbnailPath: row.thumbnailPath || null,
          duration: isVideo
            ? (row.videoDuration ?? row.durationSeconds)
            : (row.mp3Duration ?? row.durationSeconds),
          downloadDate: isVideo ? row.videoDate : row.mp3Date,
          position: Number(row.positionSeconds) || 0,
          progressDuration: row.durationSeconds == null ? null : Number(row.durationSeconds),
          updatedAt: row.updatedAt,
        };
      })
    );
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error loading watch history." });
  }
};

export const getWatchProgress = async (req, res) => {
  const ids = readIds(req, res);
  if (!ids) return;

  try {
    if (!(await ownsMedia(req.userId, ids.mediaType, ids.mediaId))) {
      return res.status(404).json({ message: "Media not found." });
    }
    const row = await sqlGetWatchProgress(req.userId, ids.mediaType, ids.mediaId);
    return res.json(serialize(row));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error loading watch progress." });
  }
};

export const saveWatchProgress = async (req, res) => {
  const ids = readIds(req, res);
  if (!ids) return;

  const position = parseSeconds(req.body?.position);
  const duration = parseSeconds(req.body?.duration);
  if (position === null) {
    return res.status(400).json({ message: "A valid playback position is required." });
  }

  try {
    if (!(await ownsMedia(req.userId, ids.mediaType, ids.mediaId))) {
      return res.status(404).json({ message: "Media not found." });
    }

    if (position < 5 || isFinished(position, duration)) {
      await sqlDeleteWatchProgress(req.userId, ids.mediaType, ids.mediaId);
      return res.json({ ...emptyProgress(), saved: false });
    }

    const row = await sqlUpsertWatchProgress(
      req.userId,
      ids.mediaType,
      ids.mediaId,
      position,
      duration
    );
    return res.json(serialize(row));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error saving watch progress." });
  }
};

import { pool } from "./db.pool.js";

export const createWatchProgressTable = `
CREATE TABLE IF NOT EXISTS watch_progress (
  userId INT NOT NULL,
  mediaType VARCHAR(10) NOT NULL,
  mediaId INT NOT NULL,
  positionSeconds DOUBLE NOT NULL DEFAULT 0,
  durationSeconds DOUBLE NULL,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (userId, mediaType, mediaId),
  KEY watch_progress_updated (userId, updatedAt),
  CONSTRAINT fk_watch_progress_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB
`;

export async function sqlGetWatchProgress(userId, mediaType, mediaId) {
  const [rows] = await pool.execute(
    `SELECT positionSeconds, durationSeconds, updatedAt
     FROM watch_progress
     WHERE userId = ? AND mediaType = ? AND mediaId = ?`,
    [userId, mediaType, mediaId]
  );
  return rows[0] || null;
}

export async function sqlUpsertWatchProgress(userId, mediaType, mediaId, position, duration) {
  await pool.execute(
    `INSERT INTO watch_progress (userId, mediaType, mediaId, positionSeconds, durationSeconds)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       positionSeconds = VALUES(positionSeconds),
       durationSeconds = VALUES(durationSeconds),
       updatedAt = CURRENT_TIMESTAMP`,
    [userId, mediaType, mediaId, position, duration]
  );
  return sqlGetWatchProgress(userId, mediaType, mediaId);
}

export async function sqlDeleteWatchProgress(userId, mediaType, mediaId) {
  await pool.execute(
    `DELETE FROM watch_progress WHERE userId = ? AND mediaType = ? AND mediaId = ?`,
    [userId, mediaType, mediaId]
  );
}

export async function sqlListWatchProgress(userId) {
  const [rows] = await pool.execute(
    `SELECT wp.mediaType, wp.mediaId, wp.positionSeconds, wp.durationSeconds, wp.updatedAt,
            v.name AS videoName, v.videoPath, v.duration AS videoDuration, v.downloadDate AS videoDate,
            t.thumbnailPath,
            m.name AS mp3Name, m.mp3Path, m.duration AS mp3Duration, m.downloadDate AS mp3Date
     FROM watch_progress wp
     LEFT JOIN videos v
       ON wp.mediaType = 'video' AND wp.mediaId = v.id AND v.userId = wp.userId
     LEFT JOIN thumbnails t ON t.videoId = v.id
     LEFT JOIN mp3s m
       ON wp.mediaType = 'mp3' AND wp.mediaId = m.id AND m.userId = wp.userId
     WHERE wp.userId = ?
       AND (
         (wp.mediaType = 'video' AND v.id IS NOT NULL)
         OR (wp.mediaType = 'mp3' AND m.id IS NOT NULL)
       )
     ORDER BY wp.updatedAt DESC`,
    [userId]
  );
  return rows;
}

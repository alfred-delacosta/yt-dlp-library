import { pool } from "./db.pool.js";

export const createPlaylistsTable = `
CREATE TABLE IF NOT EXISTS playlists (
  id INT NOT NULL AUTO_INCREMENT,
  userId INT NOT NULL,
  name VARCHAR(80) NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'custom',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY playlists_user (userId),
  KEY playlists_user_kind (userId, kind),
  CONSTRAINT fk_playlists_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB
`;

export const createPlaylistItemsTable = `
CREATE TABLE IF NOT EXISTS playlist_items (
  playlistId INT NOT NULL,
  mediaType VARCHAR(10) NOT NULL,
  mediaId INT NOT NULL,
  position INT NOT NULL DEFAULT 0,
  addedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (playlistId, mediaType, mediaId),
  KEY playlist_items_media (mediaType, mediaId),
  CONSTRAINT fk_playlist_items_playlist FOREIGN KEY (playlistId) REFERENCES playlists (id) ON DELETE CASCADE
) ENGINE=InnoDB
`;

export async function sqlListPlaylists(userId) {
  const [rows] = await pool.execute(
    `SELECT p.id, p.name, p.kind, p.createdAt,
            (SELECT COUNT(*) FROM playlist_items i WHERE i.playlistId = p.id) AS itemCount
     FROM playlists p
     WHERE p.userId = ?
     ORDER BY CASE WHEN p.kind = 'watch_later' THEN 0 ELSE 1 END, p.createdAt DESC`,
    [userId]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    kind: row.kind,
    createdAt: row.createdAt,
    itemCount: Number(row.itemCount) || 0,
  }));
}

export async function sqlGetPlaylist(userId, playlistId) {
  const [rows] = await pool.execute(
    `SELECT id, name, kind, createdAt FROM playlists WHERE userId = ? AND id = ?`,
    [userId, playlistId]
  );
  return rows[0] || null;
}

export async function sqlGetWatchLater(userId) {
  const [rows] = await pool.execute(
    `SELECT id, name, kind, createdAt FROM playlists WHERE userId = ? AND kind = 'watch_later' LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function sqlCreatePlaylist(userId, name, kind = "custom") {
  const [result] = await pool.execute(
    `INSERT INTO playlists (userId, name, kind) VALUES (?, ?, ?)`,
    [userId, name, kind]
  );
  return sqlGetPlaylist(userId, result.insertId);
}

export async function sqlRenamePlaylist(userId, playlistId, name) {
  const [result] = await pool.execute(
    `UPDATE playlists SET name = ? WHERE userId = ? AND id = ? AND kind = 'custom'`,
    [name, userId, playlistId]
  );
  return result.affectedRows === 1;
}

export async function sqlDeletePlaylist(userId, playlistId) {
  const [result] = await pool.execute(
    `DELETE FROM playlists WHERE userId = ? AND id = ? AND kind = 'custom'`,
    [userId, playlistId]
  );
  return result.affectedRows === 1;
}

export async function sqlListPlaylistItems(playlistId) {
  const [rows] = await pool.execute(
    `SELECT mediaType, mediaId, position, addedAt
     FROM playlist_items
     WHERE playlistId = ?
     ORDER BY position ASC, addedAt DESC`,
    [playlistId]
  );
  return rows;
}

export async function sqlAddPlaylistItem(playlistId, mediaType, mediaId) {
  const [countRows] = await pool.execute(
    `SELECT COALESCE(MAX(position), 0) AS maxPosition FROM playlist_items WHERE playlistId = ?`,
    [playlistId]
  );
  const position = Number(countRows[0]?.maxPosition || 0) + 1;
  await pool.execute(
    `INSERT INTO playlist_items (playlistId, mediaType, mediaId, position)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE addedAt = CURRENT_TIMESTAMP`,
    [playlistId, mediaType, mediaId, position]
  );
}

export async function sqlRemovePlaylistItem(playlistId, mediaType, mediaId) {
  const [result] = await pool.execute(
    `DELETE FROM playlist_items WHERE playlistId = ? AND mediaType = ? AND mediaId = ?`,
    [playlistId, mediaType, mediaId]
  );
  return result.affectedRows === 1;
}

export async function sqlRemoveMediaFromPlaylists(userId, mediaType, mediaId) {
  await pool.execute(
    `DELETE i FROM playlist_items i
     INNER JOIN playlists p ON p.id = i.playlistId
     WHERE p.userId = ? AND i.mediaType = ? AND i.mediaId = ?`,
    [userId, mediaType, mediaId]
  );
}

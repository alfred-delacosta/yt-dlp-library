import { sqlGetVideo } from "../db/queries.videos.js";
import { getMp3 } from "../db/queries.mp3s.js";
import { attachMp3Tags, attachVideoTags } from "../db/queries.tags.js";
import {
  sqlAddPlaylistItem,
  sqlCreatePlaylist,
  sqlDeletePlaylist,
  sqlGetPlaylist,
  sqlGetWatchLater,
  sqlListPlaylistItems,
  sqlListPlaylists,
  sqlRemovePlaylistItem,
  sqlRenamePlaylist,
} from "../db/queries.playlists.js";
import { parseMediaId, parseMediaType } from "../utils/watchProgress.js";
import { parsePlaylistId, parsePlaylistName } from "../utils/playlists.js";

async function ownsMedia(userId, mediaType, mediaId) {
  if (mediaType === "video") {
    const rows = await sqlGetVideo(userId, mediaId);
    return rows.length > 0;
  }
  const rows = await getMp3(userId, mediaId);
  return rows.length > 0;
}

async function ensureWatchLater(userId) {
  const existing = await sqlGetWatchLater(userId);
  if (existing) return existing;
  return sqlCreatePlaylist(userId, "Watch later", "watch_later");
}

async function hydrateItems(userId, items) {
  const hydrated = [];
  for (const item of items) {
    if (item.mediaType === "video") {
      const rows = await sqlGetVideo(userId, item.mediaId);
      if (!rows[0]) continue;
      const [withTags] = await attachVideoTags(userId, rows);
      hydrated.push({ ...withTags, mediaType: "video", addedAt: item.addedAt });
    } else if (item.mediaType === "mp3") {
      const rows = await getMp3(userId, item.mediaId);
      if (!rows[0]) continue;
      const [withTags] = await attachMp3Tags(userId, rows);
      hydrated.push({ ...withTags, mediaType: "mp3", addedAt: item.addedAt });
    }
  }
  return hydrated;
}

function serializePlaylist(row) {
  return {
    id: Number(row.id),
    name: row.name,
    kind: row.kind,
    createdAt: row.createdAt,
    itemCount: row.itemCount == null ? undefined : Number(row.itemCount),
  };
}

export const listPlaylists = async (req, res) => {
  try {
    await ensureWatchLater(req.userId);
    const playlists = await sqlListPlaylists(req.userId);
    return res.json(playlists);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error loading playlists." });
  }
};

export const createPlaylist = async (req, res) => {
  const name = parsePlaylistName(req.body?.name);
  if (!name) {
    return res.status(400).json({ message: "A playlist name between 1 and 80 characters is required." });
  }
  try {
    const playlist = await sqlCreatePlaylist(req.userId, name, "custom");
    return res.status(201).json(serializePlaylist(playlist));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error creating the playlist." });
  }
};

export const getWatchLater = async (req, res) => {
  try {
    const playlist = await ensureWatchLater(req.userId);
    const items = await hydrateItems(req.userId, await sqlListPlaylistItems(playlist.id));
    return res.json({ ...serializePlaylist(playlist), items });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error loading Watch later." });
  }
};

export const getPlaylist = async (req, res) => {
  const playlistId = parsePlaylistId(req.params.id);
  if (!playlistId) {
    return res.status(400).json({ message: "A valid playlist id is required." });
  }
  try {
    const playlist = await sqlGetPlaylist(req.userId, playlistId);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    const items = await hydrateItems(req.userId, await sqlListPlaylistItems(playlist.id));
    return res.json({ ...serializePlaylist(playlist), items });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error loading the playlist." });
  }
};

export const renamePlaylist = async (req, res) => {
  const playlistId = parsePlaylistId(req.params.id);
  const name = parsePlaylistName(req.body?.name);
  if (!playlistId || !name) {
    return res.status(400).json({ message: "A valid playlist id and name are required." });
  }
  try {
    const updated = await sqlRenamePlaylist(req.userId, playlistId, name);
    if (!updated) return res.status(404).json({ message: "Playlist not found." });
    const playlist = await sqlGetPlaylist(req.userId, playlistId);
    return res.json(serializePlaylist(playlist));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error renaming the playlist." });
  }
};

export const deletePlaylist = async (req, res) => {
  const playlistId = parsePlaylistId(req.params.id);
  if (!playlistId) {
    return res.status(400).json({ message: "A valid playlist id is required." });
  }
  try {
    const deleted = await sqlDeletePlaylist(req.userId, playlistId);
    if (!deleted) return res.status(404).json({ message: "Playlist not found." });
    return res.json({ message: "Playlist deleted." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error deleting the playlist." });
  }
};

async function mutateItem(req, res, action) {
  const playlistId = parsePlaylistId(req.params.id);
  const mediaType = parseMediaType(req.body?.mediaType || req.params.mediaType);
  const mediaId = parseMediaId(req.body?.mediaId || req.params.mediaId);
  if (!playlistId || !mediaType || !mediaId) {
    return res.status(400).json({ message: "A valid playlist item is required." });
  }
  try {
    const playlist = await sqlGetPlaylist(req.userId, playlistId);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    if (!(await ownsMedia(req.userId, mediaType, mediaId))) {
      return res.status(404).json({ message: "Media not found." });
    }
    if (action === "add") {
      await sqlAddPlaylistItem(playlistId, mediaType, mediaId);
    } else {
      await sqlRemovePlaylistItem(playlistId, mediaType, mediaId);
    }
    const items = await hydrateItems(req.userId, await sqlListPlaylistItems(playlistId));
    return res.json({ ...serializePlaylist(playlist), items });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error updating the playlist." });
  }
}

export const addPlaylistItem = (req, res) => mutateItem(req, res, "add");
export const removePlaylistItem = (req, res) => mutateItem(req, res, "remove");

export const addWatchLaterItem = async (req, res) => {
  try {
    const playlist = await ensureWatchLater(req.userId);
    req.params.id = String(playlist.id);
    return addPlaylistItem(req, res);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error updating Watch later." });
  }
};

export const removeWatchLaterItem = async (req, res) => {
  try {
    const playlist = await ensureWatchLater(req.userId);
    req.params.id = String(playlist.id);
    return removePlaylistItem(req, res);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "There was an error updating Watch later." });
  }
};

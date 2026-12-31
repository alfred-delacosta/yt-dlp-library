import express from "express";
import { checkAuth } from "../middleware/jwt.middleware.js";
import {
  addPlaylistItem,
  addWatchLaterItem,
  createPlaylist,
  deletePlaylist,
  getPlaylist,
  getWatchLater,
  listPlaylists,
  removePlaylistItem,
  removeWatchLaterItem,
  renamePlaylist,
} from "../controllers/playlists.controller.js";

const router = express.Router();

router.get("/", checkAuth, listPlaylists);
router.post("/", checkAuth, createPlaylist);
router.get("/watch-later", checkAuth, getWatchLater);
router.post("/watch-later/items", checkAuth, addWatchLaterItem);
router.delete("/watch-later/items/:mediaType/:mediaId", checkAuth, removeWatchLaterItem);
router.get("/:id", checkAuth, getPlaylist);
router.put("/:id", checkAuth, renamePlaylist);
router.delete("/:id", checkAuth, deletePlaylist);
router.post("/:id/items", checkAuth, addPlaylistItem);
router.delete("/:id/items/:mediaType/:mediaId", checkAuth, removePlaylistItem);

export default router;

import express from "express";
import { checkAuth } from "../middleware/jwt.middleware.js";
import { getWatchProgress, listWatchProgress, saveWatchProgress } from "../controllers/watchProgress.controller.js";

const router = express.Router();

router.get("/", checkAuth, listWatchProgress);
router.get("/:mediaType/:mediaId", checkAuth, getWatchProgress);
router.put("/:mediaType/:mediaId", checkAuth, saveWatchProgress);

export default router;

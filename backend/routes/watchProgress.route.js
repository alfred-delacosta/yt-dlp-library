import express from "express";
import { checkAuth } from "../middleware/jwt.middleware.js";
import { getWatchProgress, saveWatchProgress } from "../controllers/watchProgress.controller.js";

const router = express.Router();

router.get("/:mediaType/:mediaId", checkAuth, getWatchProgress);
router.put("/:mediaType/:mediaId", checkAuth, saveWatchProgress);

export default router;

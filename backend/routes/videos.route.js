import express from 'express';
import { checkAuth } from '../middleware/jwt.middleware.js';
import { getVideos, getVideoById, getVideoSubtitles, getRelatedVideos, getUserVideoCount, listDuplicateVideos, removeDuplicateVideos, deleteVideoByIdAndUserId, searchVideos, updateVideo, moveVideoToJellyfin, generateSubtitles, whisperXAPIConvertVideoToMp3, whisperXApiTranscribeVideo } from '../controllers/videos.controller.js';
import { setVideoTagsHandler } from '../controllers/tags.controller.js';

const router = express.Router();

router.get("/", checkAuth, getVideos)
router.get("/count", checkAuth, getUserVideoCount);
router.get("/duplicates", checkAuth, listDuplicateVideos);
router.post("/duplicates/remove", checkAuth, removeDuplicateVideos);
router.put("/:id/tags", checkAuth, setVideoTagsHandler);
router.get("/:id/related", checkAuth, getRelatedVideos)
router.get("/:id/subtitles", checkAuth, getVideoSubtitles)
router.get("/:id", checkAuth, getVideoById)
router.delete("/:id", checkAuth, deleteVideoByIdAndUserId);
router.post("/search", checkAuth, searchVideos);
router.post("/update", checkAuth, updateVideo);
router.post("/transfertojellyfin/:id", checkAuth, moveVideoToJellyfin);
router.post("/generatesubtitles/:id", checkAuth, generateSubtitles);
router.post("/whisperx/convertvideo/:id", checkAuth, whisperXAPIConvertVideoToMp3);
router.post("/whisperx/generateSubtitles/:id", checkAuth, whisperXApiTranscribeVideo);


export default router;
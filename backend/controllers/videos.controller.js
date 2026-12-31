import { sqlDeleteVideo, sqlDeleteVideoRowsOnly, sqlListVideosForDuplicateScan, getAllVideosForUser, sqlGetVideo, getVideoCountForUser, sqlUpdateVideo, sqlAddSubtitlesToVideo, sqlAddSubtitlesFileToVideo, sqlRelatedVideosByTags, sqlRecentVideosExcept } from "../db/queries.videos.js"
import { pickRelatedMedia } from "../utils/relatedMedia.js";
import { sqlDeleteWatchProgress } from "../db/queries.watchProgress.js";
import { sqlRemoveMediaFromPlaylists } from "../db/queries.playlists.js";
import { attachVideoTags } from "../db/queries.tags.js";
import { groupDuplicateVideos } from "../utils/duplicateVideos.js"
import { sqlGetThumbnailsForVideo } from "../db/queries.thumbnails.js";
import { removeMediaFiles } from "../utils/mediaFiles.js";
import { sqlSearchVideos } from "../db/queries.search.js";
import { Readable } from "stream";
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';
import FormDataGrok from '../utils/form-data-grok.js';
import { copyFile, readFile, rm } from "fs/promises";
import "@dotenvx/dotenvx/config";
import { fileURLToPath } from 'url';
import {
    createVideoProcessingFolder
} from "../utils/fileOperations.js";
import { setSSEHeaders, sseProcessOutput } from "../utils/ytdlpOperations.js";
import { spawn } from "child_process";
import { whisperXApiConvertToMp3, whisperXApiGetSubtitlesText, whisperXApiTranscribe } from "../service/whisperXApi.service.js";
import { Agent, fetch } from "undici";

const env = process.env;

const WHISPER_X_API_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const whisperAgent = new Agent({
  headersTimeout: WHISPER_X_API_TIMEOUT_MS,
  bodyTimeout: WHISPER_X_API_TIMEOUT_MS,
  connectTimeout: 30000,
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const getVideos = async (req, res) => {
    try {
        const videos = await getAllVideosForUser(req.userId);
        const withTags = await attachVideoTags(req.userId, videos.reverse());
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error getting the videos for the user.' })
    }
}

export const getRelatedVideos = async (req, res) => {
    try {
        const videoId = Number(req.params.id);
        if (!Number.isInteger(videoId) || videoId < 1) {
            return res.status(400).json({ message: "Video id is invalid." });
        }
        const current = await sqlGetVideo(req.userId, videoId);
        if (current.length < 1) {
            return res.status(404).json({ message: "Video not found." });
        }
        const tagged = await sqlRelatedVideosByTags(req.userId, videoId);
        const recent = tagged.length >= 12 ? [] : await sqlRecentVideosExcept(req.userId, videoId);
        const related = pickRelatedMedia([...tagged, ...recent], videoId, 12);
        const withTags = await attachVideoTags(req.userId, related);
        res.json(withTags.map((item) => ({ ...item, mediaType: "video" })));
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "There was an error loading related videos." });
    }
}

export const getVideoById = async (req, res) => {
    try {
        const videoId = req.params.id;
        const video = await sqlGetVideo(req.userId, videoId);
        const withTags = await attachVideoTags(req.userId, video);
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error getting the videos for the user.' })
    }
}

async function readVideoSubtitleText(video) {
    if (video?.subtitles) return video.subtitles;

    const candidates = [];
    if (video?.subtitlesFile) candidates.push(video.subtitlesFile);
    if (video?.id && video?.name) {
        candidates.push(path.join(__dirname, '..', 'media', 'subtitles', `${video.id}-${video.name}-subtitle.vtt`));
        candidates.push(path.join(__dirname, '..', 'media', 'subtitles', `${video.id}-${video.name}-subtitle.txt`));
    }

    for (const filePath of candidates) {
        try {
            const text = await readFile(filePath, 'utf-8');
            if (text) return text;
        } catch {
            // Try the next stored subtitle file.
        }
    }

    return '';
}

export const getVideoSubtitles = async (req, res) => {
    try {
        const videoId = Number(req.params.id);
        if (!Number.isInteger(videoId) || videoId < 1) {
            return res.status(400).json({ message: 'Video id is invalid.' });
        }

        const rows = await sqlGetVideo(req.userId, videoId);
        if (rows.length < 1) {
            return res.status(404).json({ message: 'Video not found.' });
        }

        const subtitles = await readVideoSubtitleText(rows[0]);
        res.json({ subtitles });
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error getting the subtitles for this video.' });
    }
}

export const getUserVideoCount = async (req, res) => {
    try {
        const count = await getVideoCountForUser(req.userId);
        res.json(count);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error getting the videos for the user.' })
    }
}

export const listDuplicateVideos = async (req, res) => {
    try {
        const rows = await sqlListVideosForDuplicateScan(req.userId);
        return res.json(groupDuplicateVideos(rows));
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "There was an error finding duplicate videos." });
    }
}

export const removeDuplicateVideos = async (req, res) => {
    const ids = duplicateIds(req.body?.ids);
    if (!ids) return res.status(400).json({ message: "Video ids are invalid." });

    try {
        const deleted = await sqlDeleteVideoRowsOnly(req.userId, ids);
        if (!deleted) return res.status(400).json({ message: "One or more videos could not be removed." });
        return res.json({ deletedIds: ids });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "There was an error removing the videos." });
    }
}

function duplicateIds(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 1000) return null;
    const ids = [];
    const seen = new Set();
    for (const item of value) {
        const id = Number(item);
        if (!Number.isInteger(id) || id < 1) return null;
        if (seen.has(id)) continue;
        seen.add(id);
        ids.push(id);
    }
    if (ids.length === 0 || ids.length > 1000) return null;
    return ids;
}

export const deleteVideoByIdAndUserId = async (req, res) => {
    const videoId = Number(req.params.id);
    if (!Number.isInteger(videoId) || videoId < 1) {
        return res.status(400).json({ message: "Video id is invalid." });
    }

    try {
        const videos = await sqlGetVideo(req.userId, videoId);
        if (videos.length < 1) {
            return res.status(404).json({ message: "Video not found." });
        }

        const thumbnails = await sqlGetThumbnailsForVideo(videoId);
        const deleted = await sqlDeleteVideo(req.userId, videoId);
        if (!deleted) {
            return res.status(404).json({ message: "Video not found." });
        }
        try {
            await sqlDeleteWatchProgress(req.userId, "video", videoId);
            await sqlRemoveMediaFromPlaylists(req.userId, "video", videoId);
        } catch (cleanupError) {
            console.error(cleanupError);
        }

        const paths = [];
        for (const video of videos) {
            paths.push(video.serverPath, video.videoPath, video.subtitlesFile);
        }
        for (const thumbnail of thumbnails) {
            paths.push(thumbnail.serverPath, thumbnail.thumbnailPath);
        }
        try {
            await removeMediaFiles(paths);
        } catch (fileError) {
            console.error(fileError);
        }

        return res.json({ message: "Video deleted." });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "There was an error deleting the video." });
    }
}

export const searchVideos = async (req, res) => {
    try {
        const { searchTerm } = req.body;
        const results = await sqlSearchVideos(searchTerm, req.userId);
        const withTags = await attachVideoTags(req.userId, results);
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error searching for the video.' })
    }
}

export const updateVideo = async (req, res) => {
    try {
        const video = req.body;
        const results = await sqlUpdateVideo(video);
        res.json(results)
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error updating the video.' })
    }
}

export const moveVideoToJellyfin = async (req, res) => {
    try {
        const videoId = req.params.id;
        const queryResults = await sqlGetVideo(req.userId, videoId);
        const serverPath = queryResults[0].serverPath;
        const jellyfinPath = env.JELLYFIN_FOLDER_PATH;

        await copyFile(serverPath, path.join(jellyfinPath, `${queryResults[0].name}.${queryResults[0].ext}`));
        return res.json({ message: "File successfully copied to Jellyfin. " })
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error copying the video.' })
    }
}

export const generateSubtitles = async (req, res) => {
    try {
        const videoId = req.params.id;
        const queryResults = await sqlGetVideo(req.userId, videoId);
        const video = queryResults[0];
        const videoPath = video.serverPath;
        const audioFileName = `${video.id}-${video.name}-subtitle.mp3`;
        const whisperXFilesNamePrefix = `${video.id}-${video.name}-subtitle`;
        const subtitleName = `${video.id}-${video.name}-subtitle.vtt`;

        //#region FFMPEG Conversion
        setSSEHeaders(res);
        const tempDir = await createVideoProcessingFolder(req, res);
        const audioFilePath = path.join(tempDir, audioFileName);

        // "ffmpeg -i `"$InputFile`" -c:a libmp3lame -ar 16000 -ac 1 -b:a 128k -map 0:a:0 -y `"$outputFile`""
        const ffmpegProcess = spawn(
            "ffmpeg",
            [
                '-loglevel',
                'verbose',
                "-i",
                videoPath,
                // "-c:a",
                // "libmp3lame",
                // "-ar",
                // "16000",
                // "-ac",
                // "1",
                // "-b:a",
                // "128k",
                // "-map",
                // "0:a:0",
                // "-y",
                audioFilePath
            ],
            { cwd: tempDir }
        );

        sseProcessOutput(req, res, ffmpegProcess);

        // Handle process completion
        ffmpegProcess.on("exit", async (code) => {
            try {
                //#region WhisperX
                const whisperX = spawn(
                    "whisperx",
                    // Uncomment below for CUDA per 02-23-2026 documentation
                    // [
                    //     '--language',
                    //     'en',
                    //     '--compute_type',
                    //     'float32',
                    //     audioFilePath
                    // ],
                    // Uncomment below for CPU per 02-23-2026 documentation
                    [
                        '--language',
                        'en',
                        '--compute_type',
                        'int8',
                        '--device',
                        'cpu',
                        '--highlight_words',
                        'True',
                        audioFilePath
                    ],
                    { cwd: tempDir }
                );

                sseProcessOutput(req, res, whisperX);

                // Handle process completion
                whisperX.on("exit", async (code) => {
                    try {
                        res.write(`data: Process exited with code ${code}\n\n`);
                        res.write(`Subtitles generated successfully.\n\n`);
                        const subtitlesFileLocation = path.join(__dirname, '..', 'media', 'subtitles', subtitleName);
                        const subtitlesTxt = await readFile(path.join(tempDir, `${whisperXFilesNamePrefix}.txt`), 'utf-8');
                        await copyFile(path.join(tempDir, subtitleName), subtitlesFileLocation);
                        res.write(`Subtitles moved to subtitle folder successfully.\n\n`);
                        try { await sqlAddSubtitlesToVideo(videoId, subtitlesTxt); } catch(e){ console.error(e); }
                        const sqlResponse2 = await sqlAddSubtitlesFileToVideo(videoId, subtitlesFileLocation)
                        //   res.write(`Subtitles saved to db successfully.\n\n`);
                        await rm(tempDir, { recursive: true, force: true });
                        res.write("data: Processing folder deleted.\n\n");

                        res.status(200).send();
                    } catch (error) {
                        console.error(error);
                        res.status(400).json({ message: 'There was an error!' })
                    }
                });

                // Clean up if client disconnects
                //   req.on("close", () => {
                //     if (!whisperFasterProcess.killed) {
                //       whisperFasterProcess.kill(); // Terminate whisper-faster process
                //     }
                //   });

                //#endregion
            } catch (error) {
                console.error(error);
                res.status(400).json({ message: 'There was an error!' })
            }
        });

        // Clean up if client disconnects
        // req.on("close", () => {
        //   if (!ffmpegProcess.killed) {
        //     ffmpegProcess.kill(); // Terminate ytdlpProcess
        //   }
        // });
        //#endregion


        // res.json(video);
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error generating the subtitles.' })
    }
}

export const whisperXAPIConvertVideoToMp3 = async (req, res) => {
    try {
        req.setTimeout(30 * 60 * 1000);
        res.setTimeout(30 * 60 * 1000);
        const videoId = req.params.id;
        const queryResults = await sqlGetVideo(req.userId, videoId);
        const video = queryResults[0];
        const videoPath = video.serverPath;
        const videoName = `${video.name}${video.ext}`

        // Read the file
        const fileBuffer = await fs.readFile(videoPath);
        // Convert Buffer to Blob
        const fileBlob = new Blob([fileBuffer], { type: 'video/mp4' });


        // Create the form
        const form = new FormData();
        form.append('video', fileBlob, videoName)

        const whisperXApiResponse = await fetch(`${env.WHISPER_X_API_URL}/ffmpeg/convertVideoToMp3`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(WHISPER_X_API_TIMEOUT_MS),
            dispatcher: whisperAgent,
        });

        //#region Handling the file download from the response
        // Extract filename from Content-Disposition header
        const contentDisposition = whisperXApiResponse.headers.get('Content-Disposition');
        let downloadFileName = `${videoName}.mp3`; // Default
        if (contentDisposition) {
            const match = contentDisposition.match(/filename=([^;]+)/);
            if (match) {
                downloadFileName = match[1].replace(/"/g, ''); // Remove quotes
            }
        }

        // Sanitize filename and set save path
        const sanitizedName = path.basename(downloadFileName).replace(/[^a-zA-Z0-9._\-]/g, '_');
        const saveDir = path.resolve(__dirname, '..', 'temp'); // Adjust folder as needed (e.g., `./downloads/${req.userId}`)
        await fs.mkdir(saveDir, { recursive: true }); // Ensure directory exists
        const savePath = path.join(saveDir, sanitizedName);

        // Pipe response body to file
        const writer = fsSync.createWriteStream(savePath);
        const reader = whisperXApiResponse.body;

        // Convert Web ReadableStream to Node.js Readable stream
        const nodeReader = Readable.fromWeb(reader);

        nodeReader.pipe(writer);

        // Wait for piping to complete
        await new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
            nodeReader.on('error', reject);
        });

        //#endregion

        // Respond to client with success and file info
        res.status(200).json({
            message: 'Video converted and downloaded successfully',
            originalVideo: videoName,
            downloadedFile: sanitizedName,
            downloadPath: savePath
        });

        // if (whisperXApiResponse.ok) {
        //     console.log(whisperXApiResponse);
        //     const data = await whisperXApiResponse.json();
        //     res.json(data);
        // } else {
        //     res.status(whisperXApiResponse.status).json({ error: `API responded with ${whisperXApiResponse.status}` });
        // }
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error with converting the video through the WhisperX API.' })
    }
}

export const whisperXApiTranscribeVideo = async (req, res) => {
    try {
        req.setTimeout(30 * 60 * 1000);
        res.setTimeout(30 * 60 * 1000);
        const videoId = req.params.id;
        const queryResults = await sqlGetVideo(req.userId, videoId);
        const video = queryResults[0];

        const mp3Path = await whisperXApiConvertToMp3(video);

        const subtitlesTempPath = await whisperXApiTranscribe(mp3Path, video);
        const newSubtitlesFileName = path.join(__dirname, '..', 'media', 'subtitles', `${video.id}-${video.name}-subtitle.vtt`);
        await fs.rename(subtitlesTempPath, newSubtitlesFileName);

        await sqlAddSubtitlesFileToVideo(video.id, newSubtitlesFileName);
        await fs.rm(mp3Path);

        const subtitlesText = await whisperXApiGetSubtitlesText(video);
        try { await sqlAddSubtitlesToVideo(video.id, subtitlesText); } catch(e){ console.error(e); }

        res.json({ message: "Video transcribed successfully!", video });
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: 'There was an error with converting the video through the WhisperX API.' })
    }
}
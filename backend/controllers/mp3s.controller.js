import { getAllMp3sForUser, getMp3, getMp3CountForUser, sqlDeleteMp3, sqlRelatedMp3sByTags, sqlRecentMp3sExcept } from "../db/queries.mp3s.js"
import { sqlSearchMp3s } from "../db/queries.search.js";
import { attachMp3Tags } from "../db/queries.tags.js";
import { removeMediaFiles } from "../utils/mediaFiles.js";
import { pickRelatedMedia } from "../utils/relatedMedia.js";
import { sqlDeleteWatchProgress } from "../db/queries.watchProgress.js";
import { sqlRemoveMediaFromPlaylists } from "../db/queries.playlists.js";

export const getMp3s = async (req, res) => {
    try {
        const mp3s = await getAllMp3sForUser(req.userId);
        const withTags = await attachMp3Tags(req.userId, mp3s.reverse());
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.send(400).json({ message: 'There was an error getting the mp3s for the user.' })
    }
}

export const getRelatedMp3s = async (req, res) => {
    try {
        const mp3Id = Number(req.params.id);
        if (!Number.isInteger(mp3Id) || mp3Id < 1) {
            return res.status(400).json({ message: "MP3 id is invalid." });
        }
        const current = await getMp3(req.userId, mp3Id);
        if (current.length < 1) {
            return res.status(404).json({ message: "MP3 not found." });
        }
        const tagged = await sqlRelatedMp3sByTags(req.userId, mp3Id);
        const recent = tagged.length >= 12 ? [] : await sqlRecentMp3sExcept(req.userId, mp3Id);
        const related = pickRelatedMedia([...tagged, ...recent], mp3Id, 12);
        const withTags = await attachMp3Tags(req.userId, related);
        res.json(withTags.map((item) => ({ ...item, mediaType: "mp3" })));
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "There was an error loading related audio." });
    }
}

export const getMp3ById = async (req, res) => {
    try {
        const mp3Id = req.params.id;
        const mp3 = await getMp3(req.userId, mp3Id);
        const withTags = await attachMp3Tags(req.userId, mp3);
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.send(400).json({ message: 'There was an error getting the mp3 for the user.' })
    }
}

export const getUserMp3Count = async (req, res) => {
    try {
        const count = await getMp3CountForUser(req.userId);

        return res.json(count);
    } catch (error) {
        console.error(error);
        return res.send(400).json({ message: 'There was an error getting the mp3s for the user.' })
    }
}

export const deleteMp3ByIdAndUserId = async (req, res) => {
    const mp3Id = Number(req.params.id);
    if (!Number.isInteger(mp3Id) || mp3Id < 1) {
        return res.status(400).json({ message: "MP3 id is invalid." });
    }

    try {
        const mp3s = await getMp3(req.userId, mp3Id);
        if (mp3s.length < 1) {
            return res.status(404).json({ message: "MP3 not found." });
        }

        const deleted = await sqlDeleteMp3(req.userId, mp3Id);
        if (!deleted) {
            return res.status(404).json({ message: "MP3 not found." });
        }
        try {
            await sqlDeleteWatchProgress(req.userId, "mp3", mp3Id);
            await sqlRemoveMediaFromPlaylists(req.userId, "mp3", mp3Id);
        } catch (cleanupError) {
            console.error(cleanupError);
        }

        try {
            await removeMediaFiles(mp3s.flatMap((mp3) => [mp3.serverPath, mp3.mp3Path]));
        } catch (fileError) {
            console.error(fileError);
        }

        return res.json({ message: "MP3 deleted." });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "There was an error deleting the MP3." });
    }
}

export const searchMp3s = async (req, res) => {
    try {
        const { searchTerm } = req.body;
        const results = await sqlSearchMp3s(searchTerm, req.userId);
        const withTags = await attachMp3Tags(req.userId, results);
        res.json(withTags);
    } catch (error) {
        console.error(error);
        res.send(400).json({ message: 'There was an error searching for the mp3.' })
    }
}
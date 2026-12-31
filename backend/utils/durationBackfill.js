import { pool } from "../db/db.pool.js";
import { probeMediaDuration } from "./mediaDuration.js";

async function backfillTable(table, pathColumn) {
  const [rows] = await pool.execute(
    `SELECT id, ${pathColumn} AS filePath, serverPath FROM ${table} WHERE duration IS NULL`
  );

  for (const row of rows) {
    const duration = await probeMediaDuration(row.serverPath || row.filePath);
    if (duration == null) continue;
    await pool.execute(`UPDATE ${table} SET duration = ? WHERE id = ?`, [duration, row.id]);
  }
}

export async function backfillMissingDurations() {
  try {
    await backfillTable("videos", "videoPath");
    await backfillTable("mp3s", "mp3Path");
  } catch (error) {
    console.error("Duration backfill failed", error);
  }
}

export async function saveMediaDuration(table, id, filePath) {
  const duration = await probeMediaDuration(filePath);
  if (duration == null || !id) return null;
  await pool.execute(`UPDATE ${table} SET duration = ? WHERE id = ?`, [duration, id]);
  return duration;
}

import assert from "node:assert/strict";
import test from "node:test";
import { parseDurationSeconds } from "../utils/mediaDuration.js";
import { parsePlaylistId, parsePlaylistName } from "../utils/playlists.js";
import { pickRelatedMedia } from "../utils/relatedMedia.js";

test("parseDurationSeconds accepts positive numbers", () => {
  assert.equal(parseDurationSeconds("12.3456"), 12.346);
  assert.equal(parseDurationSeconds(8), 8);
  assert.equal(parseDurationSeconds(0), null);
  assert.equal(parseDurationSeconds("nope"), null);
});

test("parsePlaylistName trims and limits length", () => {
  assert.equal(parsePlaylistName("  Favorites  "), "Favorites");
  assert.equal(parsePlaylistName(""), null);
  assert.equal(parsePlaylistName("x".repeat(81)), null);
});

test("parsePlaylistId accepts positive integers", () => {
  assert.equal(parsePlaylistId("4"), 4);
  assert.equal(parsePlaylistId(0), null);
  assert.equal(parsePlaylistId("1.2"), null);
});

test("pickRelatedMedia skips the current item and duplicates", () => {
  const related = pickRelatedMedia(
    [{ id: 1 }, { id: 2 }, { id: 2 }, { id: 3 }, { id: 4 }],
    1,
    2
  );
  assert.deepEqual(related.map((item) => item.id), [2, 3]);
});

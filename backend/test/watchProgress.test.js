import assert from "node:assert/strict";
import test from "node:test";
import {
  isFinished,
  parseMediaId,
  parseMediaType,
  parseSeconds,
  shouldResume,
} from "../utils/watchProgress.js";

test("parseMediaType accepts video and mp3 only", () => {
  assert.equal(parseMediaType("video"), "video");
  assert.equal(parseMediaType("MP3"), "mp3");
  assert.equal(parseMediaType("audio"), null);
  assert.equal(parseMediaType(""), null);
});

test("parseMediaId accepts positive integers", () => {
  assert.equal(parseMediaId("12"), 12);
  assert.equal(parseMediaId(3), 3);
  assert.equal(parseMediaId("0"), null);
  assert.equal(parseMediaId("1.5"), null);
  assert.equal(parseMediaId("abc"), null);
});

test("parseSeconds rejects invalid values", () => {
  assert.equal(parseSeconds(12.5), 12.5);
  assert.equal(parseSeconds("8"), 8);
  assert.equal(parseSeconds(-1), null);
  assert.equal(parseSeconds("nope"), null);
  assert.equal(parseSeconds(null), null);
});

test("shouldResume matches YouTube-style thresholds", () => {
  assert.equal(shouldResume(2, 120), false);
  assert.equal(shouldResume(12, 120), true);
  assert.equal(shouldResume(115, 120), false);
  assert.equal(shouldResume(114, 120), false);
  assert.equal(isFinished(118, 120), true);
  assert.equal(isFinished(40, 120), false);
});

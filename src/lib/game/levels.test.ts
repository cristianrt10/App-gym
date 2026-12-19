import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRank, estimateOneRepMax, hunterLevel, nextRank, statLevel, totalXpForHunterLevel, hunterXpToNext } from "./levels";

test("hunter level starts at 1 and rolls over exactly at the curve", () => {
  assert.equal(hunterLevel(0).level, 1);
  assert.equal(hunterLevel(hunterXpToNext(1) - 1).level, 1);
  assert.equal(hunterLevel(hunterXpToNext(1)).level, 2);
  assert.equal(hunterLevel(totalXpForHunterLevel(10)).level, 10);
  assert.equal(hunterLevel(totalXpForHunterLevel(10)).xpIntoLevel, 0);
});

test("negative XP never produces a level below 1", () => {
  const l = hunterLevel(-500);
  assert.equal(l.level, 1);
  assert.equal(l.totalXp, 0);
});

test("stat levels progress and stay within 0..1", () => {
  const s = statLevel(1000);
  assert.ok(s.level > 1);
  assert.ok(s.progress >= 0 && s.progress <= 1);
});

test("ranks require every condition, in order", () => {
  assert.equal(computeRank({ level: 1, workouts: 0, longestStreak: 0, minAttributeLevel: 1 }), "E");
  assert.equal(computeRank({ level: 8, workouts: 10, longestStreak: 5, minAttributeLevel: 2 }), "D");
  // High level alone is not enough — consistency and balance matter.
  assert.equal(computeRank({ level: 100, workouts: 5, longestStreak: 100, minAttributeLevel: 30 }), "E");
  assert.equal(computeRank({ level: 200, workouts: 9999, longestStreak: 999, minAttributeLevel: 99 }), "NATIONAL");
  assert.equal(nextRank("NATIONAL"), null);
  assert.equal(nextRank("E")?.rank, "D");
});

test("Epley e1RM clamps high-rep sets", () => {
  assert.equal(estimateOneRepMax(100, 1), 100);
  assert.equal(estimateOneRepMax(0, 10), 0);
  assert.equal(estimateOneRepMax(100, 30), estimateOneRepMax(100, 12));
  assert.ok(Math.abs(estimateOneRepMax(100, 5) - 116.67) < 0.01);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateMinutes, estimateRepMax, platesPerSide, suggestNext, weeklyVolumeStatus } from "./workout-math";

test("double progression adds weight only when every set hits the top of the range", () => {
  const up = suggestNext([{ weightKg: 60, reps: 12 }, { weightKg: 60, reps: 12 }, { weightKg: 60, reps: 12 }], 8, 12, "barbell");
  assert.equal(up?.kind, "add_weight");
  assert.equal(up?.weightKg, 62.5);
  assert.equal(up?.reps, 8);

  const reps = suggestNext([{ weightKg: 60, reps: 10 }, { weightKg: 60, reps: 9 }], 8, 12, "barbell");
  assert.equal(reps?.kind, "add_reps");
  assert.equal(reps?.weightKg, 60);
  assert.equal(reps?.reps, 10);

  const hold = suggestNext([{ weightKg: 60, reps: 9 }, { weightKg: 60, reps: 6 }], 8, 12, "dumbbell");
  assert.equal(hold?.kind, "consolidate");
  assert.equal(hold?.reps, 8);
});

test("progression uses the heaviest working weight and handles bodyweight and empty history", () => {
  assert.equal(suggestNext([], 8, 12, "barbell"), null);
  const mixed = suggestNext([{ weightKg: 40, reps: 12 }, { weightKg: 50, reps: 12 }], 8, 12, "dumbbell");
  assert.equal(mixed?.weightKg, 52);
  const bw = suggestNext([{ weightKg: 0, reps: 14 }, { weightKg: 0, reps: 11 }], 8, 12, "bodyweight");
  assert.deepEqual([bw?.kind, bw?.reps, bw?.weightKg], ["beat_reps", 15, 0]);
});

test("plate calculator loads each side greedily and reports leftovers", () => {
  assert.deepEqual(platesPerSide(100).perSide, [25, 15]);
  assert.deepEqual(platesPerSide(62.5).perSide, [20, 1.25]);
  assert.equal(platesPerSide(20).perSide.length, 0);
  const odd = platesPerSide(21);
  assert.equal(odd.loadedKg, 20);
  assert.equal(odd.remainderKg, 1);
});

test("rep-max estimate inverts Epley and volume guidance bands", () => {
  assert.equal(estimateRepMax(100, 1), 100);
  assert.ok(Math.abs(estimateRepMax(100 * (1 + 5 / 30), 5) - 100) < 1e-9);
  assert.equal(weeklyVolumeStatus(0).label, "Nada");
  assert.equal(weeklyVolumeStatus(6).label, "Bajo");
  assert.equal(weeklyVolumeStatus(14).label, "Productivo");
  assert.equal(weeklyVolumeStatus(24).label, "Alto");
  assert.equal(estimateMinutes([{ sets: 3, restSec: 90 }]), 6);
});

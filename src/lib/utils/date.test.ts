import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayKey, lastNDays, weekKey, weekStart, weekday } from "./date";

test("day arithmetic crosses month and year boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
});

test("ISO week keys", () => {
  assert.equal(weekKey("2026-01-01"), "2026-W01");
  assert.equal(weekKey("2027-01-01"), "2026-W53");
  assert.equal(weekStart("2026-12-20"), "2026-12-14"); // Sunday belongs to the week starting Monday
  assert.equal(weekday("2026-12-20"), 0);
});

test("day keys respect the user's time zone", () => {
  const d = new Date("2026-06-01T02:00:00Z");
  assert.equal(dayKey(d, "UTC"), "2026-06-01");
  assert.equal(dayKey(d, "America/New_York"), "2026-05-31");
  assert.equal(dayKey(d, "Not/AZone"), "2026-06-01");
});

test("lastNDays ends on the given day", () => {
  assert.deepEqual(lastNDays("2026-01-02", 3), ["2025-12-31", "2026-01-01", "2026-01-02"]);
});

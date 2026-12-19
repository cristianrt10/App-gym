/**
 * XP balance model. A "committed hunter" trains 4 days a week, logs recovery, cardio and mobility,
 * and claims about 70% of the mission XP on offer. The test keeps the hunter-level requirement of
 * each rank in step with its workout requirement, so neither becomes a pointless grind.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { RANK_DEFS, totalXpForHunterLevel } from "./levels";

const NON_MISSION_XP_PER_WEEK = 1050; // workouts, cardio, mobility, recovery (capped per day)
const MISSION_XP_PER_WEEK_AT_E = 1880; // ~70% of daily + weekly + special rewards at rank E
const RANK_MULT = [1, 1.1, 1.2, 1.35, 1.5, 1.65, 1.8, 2];
const WORKOUTS_PER_WEEK = 4;

test("rank level thresholds stay within reach of the workout thresholds", () => {
  let xp = 0;
  let rank = 0;
  for (let week = 1; week <= 400 && rank < RANK_DEFS.length - 1; week++) {
    xp += NON_MISSION_XP_PER_WEEK + MISSION_XP_PER_WEEK_AT_E * RANK_MULT[rank];
    const req = RANK_DEFS[rank + 1].requirement;
    if (xp >= totalXpForHunterLevel(req.level) && week * WORKOUTS_PER_WEEK >= req.workouts) {
      rank++;
      const workoutWeeks = req.workouts / WORKOUTS_PER_WEEK;
      // Promotion should never lag the workout requirement by more than ~30%.
      assert.ok(week <= Math.ceil(workoutWeeks * 1.3) + 1, `${RANK_DEFS[rank].rank} at week ${week}, workouts allow week ${workoutWeeks}`);
    }
  }
  assert.equal(RANK_DEFS[rank].rank, "NATIONAL");
});

test("early ranks come quickly enough to hook a new hunter", () => {
  const d = RANK_DEFS.find((r) => r.rank === "D")!;
  const weeklyXp = NON_MISSION_XP_PER_WEEK + MISSION_XP_PER_WEEK_AT_E;
  assert.ok(totalXpForHunterLevel(d.requirement.level) / weeklyXp <= 3);
});

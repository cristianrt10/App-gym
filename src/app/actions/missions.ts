"use server";

import { requireUser } from "@/lib/auth/session";
import { claimMission } from "@/lib/game/missions";
import { userToday } from "@/lib/queries";
import type { ActionResult } from "@/lib/game/types";

export async function claimMissionAction(missionId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (typeof missionId !== "string" || missionId.length > 64) return { ok: false, error: "Invalid mission." };
  return claimMission(user.profile, missionId, userToday(user.profile));
}

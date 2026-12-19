"use server";

import { requireUser } from "@/lib/auth/session";
import { claimAllMissions, claimMission } from "@/lib/game/missions";
import { userToday } from "@/lib/queries";
import type { ActionResult } from "@/lib/game/types";

export async function claimMissionAction(missionId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (typeof missionId !== "string" || missionId.length > 64) return { ok: false, error: "Misión no válida." };
  return claimMission(user.profile, missionId, userToday(user.profile));
}

export async function claimAllMissionsAction(): Promise<ActionResult> {
  const user = await requireUser();
  const r = claimAllMissions(user.profile, userToday(user.profile));
  return r.ok ? { ok: true, events: r.events } : r;
}

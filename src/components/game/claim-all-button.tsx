"use client";

import { Loader2, Sparkles } from "lucide-react";
import { claimAllMissionsAction } from "@/app/actions/missions";
import { useGameAction } from "@/components/system/notifications";

export function ClaimAllButton({ count, xp }: { count: number; xp: number }) {
  const { run, pending } = useGameAction();
  if (count < 1) return null;
  return (
    <button
      disabled={pending}
      onClick={() => run(() => claimAllMissionsAction())}
      className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-black shadow-[0_0_24px_rgba(251,191,36,0.45)] transition hover:brightness-110 disabled:opacity-50"
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
      Reclamar todo ({count}) · +{xp} XP
    </button>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { MuscleMap, type MuscleDatum } from "@/components/game/muscle-map";

export function MuscleMapLink({ data }: { data: MuscleDatum[] }) {
  const router = useRouter();
  return <MuscleMap data={data} onSelect={(m) => router.push(`/profile/muscles?m=${m}`)} />;
}

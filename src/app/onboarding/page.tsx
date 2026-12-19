import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { isAIConfigured } from "@/lib/ai/client";
import { Wizard } from "./wizard";

export const metadata = { title: "Activate your System" };

export default async function OnboardingPage() {
  const user = await requireUser({ allowUnonboarded: true });
  if (user.profile.onboarded) redirect("/home");
  return (
    <div className="bg-grid min-h-dvh px-4 py-8 sm:py-14">
      <Wizard hunterName={user.profile.hunterName} aiAvailable={isAIConfigured()} />
    </div>
  );
}

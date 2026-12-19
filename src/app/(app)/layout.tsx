import Link from "next/link";
import { Bot, LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getHunter, readyMissionCount } from "@/lib/queries";
import { isAIConfigured } from "@/lib/ai/client";
import { SystemProvider } from "@/components/system/notifications";
import { BottomNav, SideNav } from "@/components/layout/nav";
import { RankBadge } from "@/components/game/rank-badge";
import { ProgressBar } from "@/components/ui";
import { Avatar } from "@/components/game/avatar";
import { logoutAction } from "@/app/actions/auth";
import { fmt } from "@/lib/utils/cn";
import { Logo } from "@/components/layout/logo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const hunter = getHunter(user.id);
  const ready = readyMissionCount(user.profile);
  const ai = isAIConfigured();

  return (
    <SystemProvider>
      <div className="min-h-dvh lg:flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-ink/60 px-4 py-6 backdrop-blur-xl lg:flex">
          <Link href="/home" className="mb-8 flex items-center gap-2.5 px-2">
            <Logo />
            <div>
              <div className="font-display text-sm font-bold tracking-[0.25em]">HUNTER</div>
              <div className="font-mono text-[9px] tracking-[0.35em] text-violet-soft">SYSTEM</div>
            </div>
          </Link>
          <Link href="/profile" className="panel mb-6 block p-3 transition hover:border-violet/40">
            <div className="flex items-center gap-3">
              <Avatar userId={user.id} path={user.profile.avatarPath} name={user.profile.hunterName} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-sm font-semibold">{user.profile.hunterName}</div>
                <div className="font-mono text-[10px] text-muted">LV. {hunter.level.level} · {fmt(hunter.stats.totalXp)} XP</div>
              </div>
              <RankBadge rank={hunter.stats.rank} size={34} />
            </div>
            <ProgressBar value={hunter.level.progress} className="mt-3" height={4} />
          </Link>
          <SideNav missionsReady={ready} />
          <div className="mt-auto space-y-3">
            <div className="flex items-center gap-2 px-3 font-mono text-[10px] uppercase tracking-wider text-dim">
              <span className={`h-1.5 w-1.5 rounded-full ${ai ? "bg-success shadow-[0_0_8px_#34d399]" : "bg-dim"}`} />
              SYSTEM AI {ai ? "online" : "offline"}
            </div>
            <form action={logoutAction}>
              <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-dim transition hover:bg-white/5 hover:text-fg">
                <LogOut size={16} /> Sign out
              </button>
            </form>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-void/80 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
            <Link href="/profile" className="flex items-center gap-2.5">
              <RankBadge rank={hunter.stats.rank} size={30} />
              <div>
                <div className="font-display text-sm font-semibold leading-tight">{user.profile.hunterName}</div>
                <div className="font-mono text-[10px] text-muted">LV. {hunter.level.level}</div>
              </div>
            </Link>
            <Link href="/ai" className="flex items-center gap-1.5 rounded-full border border-violet/30 bg-violet/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-violet-soft">
              <Bot size={14} /> System AI
            </Link>
          </header>

          {user.isDemo && (
            <div className="border-b border-violet/20 bg-violet/[0.07] px-4 py-2 text-center font-mono text-[11px] uppercase tracking-wider text-violet-200">
              Demo hunter · sample data for exploring the app · <Link href="/register" className="underline underline-offset-2">create your own account</Link>
            </div>
          )}

          <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>
        </div>
      </div>
      <BottomNav missionsReady={ready} />
    </SystemProvider>
  );
}

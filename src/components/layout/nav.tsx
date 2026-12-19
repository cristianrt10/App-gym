"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Dumbbell, Home, Salad, Target, User } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils/cn";

export const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/training", label: "Training", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrition", icon: Salad },
  { href: "/missions", label: "Missions", icon: Target },
  { href: "/profile", label: "Profile", icon: User },
];

function useActive() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(href + "/");
}

export function BottomNav({ missionsReady }: { missionsReady: number }) {
  const isActive = useActive();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-void/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label="Main">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link href={href} className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium uppercase tracking-wider transition-colors", active ? "text-fg" : "text-dim hover:text-muted")}>
                {active && <motion.span layoutId="bnav" className="absolute top-0 h-[2px] w-8 rounded-full bg-gradient-to-r from-violet to-azure shadow-[0_0_12px_rgba(139,92,246,0.8)]" />}
                <span className="relative">
                  <Icon size={21} strokeWidth={active ? 2.2 : 1.7} className={active ? "text-violet-soft" : ""} />
                  {href === "/missions" && missionsReady > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 font-mono text-[9px] font-bold text-black">{missionsReady}</span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ missionsReady }: { missionsReady: number }) {
  const isActive = useActive();
  const items = [...NAV, { href: "/ai", label: "SYSTEM AI", icon: Bot }];
  return (
    <nav className="space-y-1" aria-label="Main">
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
              active ? "bg-white/[0.05] text-fg" : "text-muted hover:bg-white/[0.03] hover:text-fg",
            )}
          >
            {active && <motion.span layoutId="snav" className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-gradient-to-b from-violet to-azure" />}
            <Icon size={18} className={active ? "text-violet-soft" : "text-dim group-hover:text-muted"} />
            <span className="font-display tracking-wide">{label}</span>
            {href === "/missions" && missionsReady > 0 && (
              <span className="ml-auto rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[10px] text-gold">{missionsReady} ready</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

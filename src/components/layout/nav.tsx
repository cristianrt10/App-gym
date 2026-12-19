"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Dumbbell, Home, Salad, Target, User } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils/cn";
import { haptic } from "@/components/fx";

export const NAV = [
  { href: "/home", label: "Inicio", icon: Home },
  { href: "/training", label: "Entreno", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrición", icon: Salad },
  { href: "/missions", label: "Misiones", icon: Target },
  { href: "/profile", label: "Perfil", icon: User },
];

function useActive() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(href + "/");
}

export function BottomNav({ missionsReady }: { missionsReady: number }) {
  const isActive = useActive();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-void/80 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_-10px_rgba(0,0,0,0.9)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
      aria-label="Principal"
    >
      <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-violet/40 to-transparent" />
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={() => !active && haptic(8)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative isolate flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium uppercase tracking-wider transition-colors",
                  active ? "text-fg" : "text-dim active:text-muted",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="bnav"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-x-2 inset-y-1.5 -z-10 rounded-2xl bg-gradient-to-b from-violet/[0.16] to-violet/[0.03] ring-1 ring-inset ring-violet/25"
                  >
                    <span className="absolute left-1/2 top-0 h-[2px] w-6 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet to-azure shadow-[0_0_12px_rgba(139,92,246,0.9)]" />
                  </motion.span>
                )}
                <span className="relative">
                  <Icon size={21} strokeWidth={active ? 2.2 : 1.7} className={cn("transition-transform duration-200", active ? "scale-110 text-violet-soft drop-shadow-[0_0_8px_rgba(167,139,250,0.6)]" : "")} />
                  {href === "/missions" && missionsReady > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 font-mono text-[9px] font-bold text-black shadow-[0_0_10px_rgba(251,191,36,0.7)] ring-2 ring-void">
                      {missionsReady}
                    </span>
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
    <nav className="space-y-1" aria-label="Principal">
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
              <span className="ml-auto rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[10px] text-gold">{missionsReady} listas</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

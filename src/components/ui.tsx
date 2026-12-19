import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { ComponentProps, ReactNode } from "react";

export function Panel({ className, glow, brackets, children, ...rest }: ComponentProps<"div"> & { glow?: boolean; brackets?: boolean }) {
  return (
    <div className={cn(glow ? "panel-glow" : "panel", brackets && "brackets", "p-4 sm:p-5", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ kicker, title, action, className }: { kicker?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div>
        {kicker && <div className="label-mono kicker mb-1">{kicker}</div>}
        <h2 className="font-display text-lg font-semibold tracking-wide text-fg">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ kicker, title, subtitle, action }: { kicker?: string; title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div>
        {kicker && <div className="label-mono mb-2 text-violet-soft">◆ {kicker}</div>}
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet/60 active:scale-[0.98] select-none";
const btnVariants = {
  primary: "bg-gradient-to-r from-violet to-azure text-white shadow-[0_0_24px_rgba(124,58,237,0.35)] hover:shadow-[0_0_32px_rgba(124,58,237,0.55)] hover:brightness-110",
  secondary: "border border-line-strong bg-surface-2 text-fg hover:border-violet/50 hover:bg-surface-3",
  ghost: "text-muted hover:bg-white/5 hover:text-fg",
  danger: "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/20",
  gold: "bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-[0_0_24px_rgba(251,191,36,0.4)] hover:brightness-110",
};
const btnSizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };

export type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof btnVariants; size?: keyof typeof btnSizes };
export function Button({ variant = "primary", size = "md", className, ...rest }: ButtonProps) {
  return <button className={cn(btnBase, btnVariants[variant], btnSizes[size], className)} {...rest} />;
}
export function ButtonLink({ variant = "primary", size = "md", className, ...rest }: ComponentProps<typeof Link> & { variant?: keyof typeof btnVariants; size?: keyof typeof btnSizes }) {
  return <Link className={cn(btnBase, btnVariants[variant], btnSizes[size], className)} {...rest} />;
}

/**
 * Progress gauge. XP-style bars (no `color`) get the violet→blue fill with a light sweep;
 * pass `ticks` for a segmented "system gauge" look.
 */
export function ProgressBar({ value, className, fillClassName, color, height = 8, ticks, sheen }: { value: number; className?: string; fillClassName?: string; color?: string; height?: number; ticks?: boolean; sheen?: boolean }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const withSheen = (sheen ?? !color) && pct > 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("relative w-full overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-inset ring-white/[0.03]", className)}
      style={{ height }}
    >
      <div
        className={cn("relative h-full rounded-full transition-[width] duration-1000 ease-[cubic-bezier(.2,.8,.2,1)]", !color && "xp-fill", withSheen && "sheen", fillClassName)}
        style={{ width: `${pct}%`, ...(color ? { background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 12px ${color}55` } : {}) }}
      />
      {ticks && <div className="ticks pointer-events-none absolute inset-0" />}
    </div>
  );
}

export function Pill({ children, className, color }: { children: ReactNode; className?: string; color?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider", !color && "border-line-strong text-muted", className)}
      style={color ? { borderColor: `${color}55`, color, background: `${color}12` } : undefined}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="label-mono">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      {icon && <div className="mb-3 text-violet-soft">{icon}</div>}
      <div className="font-display text-base font-semibold">{title}</div>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line-strong bg-ink/80 px-3.5 py-2.5 text-sm text-fg placeholder:text-dim outline-none transition focus:border-violet/60 focus:ring-2 focus:ring-violet/20";

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label-mono mb-1.5 block">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-dim">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function Notice({ tone = "info", title, children, className }: { tone?: "info" | "warn" | "danger" | "demo"; title?: string; children: ReactNode; className?: string }) {
  const tones = {
    info: "border-azure/30 bg-azure/[0.06] text-blue-200",
    warn: "border-amber-400/30 bg-amber-400/[0.06] text-amber-200",
    danger: "border-danger/30 bg-danger/[0.06] text-red-200",
    demo: "border-violet/30 bg-violet/[0.08] text-violet-200",
  };
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>
      {title && <div className="mb-0.5 font-mono text-[11px] uppercase tracking-[0.16em]">{title}</div>}
      <div className="text-[13px] leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

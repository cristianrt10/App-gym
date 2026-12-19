"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";

/** Short vibration on devices that support it (Android). Silently ignored elsewhere. */
export function haptic(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* not supported */
  }
}

/** Animated number that counts from its previous value (0 on first mount) to `value`. */
export function CountUp({ value, duration = 1.1, format = (n: number) => Math.round(n).toLocaleString("en-US"), className }: { value: number; duration?: number; format?: (n: number) => string; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = format(value);
      from.current = value;
      return;
    }
    const ctrl = animate(from.current, value, {
      duration,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => { el.textContent = format(v); },
    });
    from.current = value;
    return () => ctrl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, reduce]);
  return <span ref={ref} className={className}>{format(reduce ? value : 0)}</span>;
}

/** Radial burst of glowing particles. Mount it to play once. */
export function ParticleBurst({ color = "#a78bfa", count = 18, radius = 120, className }: { color?: string; count?: number; radius?: number; className?: string }) {
  const reduce = useReducedMotion();
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (((i * 37) % 11) / 11) * 0.5;
        const r = radius * (0.55 + (((i * 53) % 17) / 17) * 0.45);
        return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 2 + ((i * 7) % 4), d: ((i * 13) % 7) * 0.02 };
      }),
    [count, radius],
  );
  if (reduce) return null;
  return (
    <div className={`pointer-events-none absolute inset-0 flex items-center justify-center ${className ?? ""}`} aria-hidden>
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: p.s, height: p.s, background: color, boxShadow: `0 0 8px ${color}, 0 0 2px #fff` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.4 }}
          transition={{ duration: 1.1, delay: p.d, ease: [0.15, 0.7, 0.3, 1] }}
        />
      ))}
    </div>
  );
}

/** Floating "+N XP" label that rises and fades. */
export function FloatingXp({ amount, color = "#fbbf24" }: { amount: number; color?: string }) {
  return (
    <span className="pointer-events-none absolute -top-2 right-2 z-10 font-display text-sm font-bold animate-float-up" style={{ color, textShadow: `0 0 12px ${color}` }} aria-hidden>
      +{amount} XP
    </span>
  );
}

/** Typed-out text with a blinking block cursor, used for SYSTEM messages. */
export function TypeText({ text, speed = 28, delay = 0, onDone, cursor = true }: { text: string; speed?: number; delay?: number; onDone?: () => void; cursor?: boolean }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) { onDone?.(); return; }
    let i = 0;
    let iv: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      iv = setInterval(() => {
        i++;
        setN(i);
        if (i >= text.length) { if (iv) clearInterval(iv); onDone?.(); }
      }, speed);
    }, delay);
    return () => { clearTimeout(start); if (iv) clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, speed, delay, reduce]);
  const done = n >= text.length;
  return (
    <span>
      {text.slice(0, n)}
      {cursor && !done && <span className="ml-0.5 inline-block h-[0.9em] w-[0.5ch] translate-y-[0.1em] bg-current animate-blink" aria-hidden />}
      <span className="sr-only">{text.slice(n)}</span>
    </span>
  );
}

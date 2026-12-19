"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

/** Typewriter-style SYSTEM message. */
export function SystemGreeting({ lines }: { lines: string[] }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= lines.length) return;
    const t = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 250 : 650);
    return () => clearTimeout(t);
  }, [shown, lines.length]);
  return (
    <div className="space-y-1">
      {lines.map((l, i) => (
        <motion.div
          key={l}
          initial={{ opacity: 0, x: -6 }}
          animate={i < shown ? { opacity: 1, x: 0 } : { opacity: 0, x: -6 }}
          transition={{ duration: 0.35 }}
          className={i === 0 ? "font-display text-2xl font-bold tracking-[0.12em] sm:text-3xl" : "font-mono text-[12px] uppercase tracking-[0.2em] text-violet-200/80"}
        >
          {i === 0 ? <span className="text-gradient">{l}</span> : <>▸ {l}</>}
        </motion.div>
      ))}
    </div>
  );
}

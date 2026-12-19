"use client";

import { useState } from "react";
import { TypeText } from "@/components/fx";

/** SYSTEM boot message: each line types out after the previous one finishes. */
export function SystemGreeting({ lines }: { lines: string[] }) {
  const [step, setStep] = useState(0);
  return (
    <div className="space-y-1.5" aria-label={lines.join(" ")}>
      {lines.map((l, i) => (
        <div
          key={l}
          aria-hidden
          className={
            i === 0
              ? "min-h-[1.2em] font-display text-[26px] font-bold leading-tight tracking-[0.1em] sm:text-4xl"
              : "min-h-[1.5em] font-mono text-[11.5px] uppercase tracking-[0.2em] text-violet-200/80 sm:text-[12px]"
          }
        >
          {i <= step &&
            (i === 0 ? (
              <span className="text-gradient drop-shadow-[0_0_18px_rgba(139,92,246,0.35)]">
                <TypeText text={l} speed={38} delay={200} cursor={false} onDone={() => setStep((s) => Math.max(s, 1))} />
              </span>
            ) : (
              <>
                <span className="text-violet-soft">▸ </span>
                <TypeText text={l} speed={22} delay={120} cursor={i === Math.min(step, lines.length - 1)} onDone={() => setStep((s) => Math.max(s, i + 1))} />
              </>
            ))}
        </div>
      ))}
    </div>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Soft enter transition for every screen inside the app shell (re-mounts on navigation).
 * Opacity only on purpose: a transform or filter here would break `position: fixed`
 * children such as the active-workout rest timer.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

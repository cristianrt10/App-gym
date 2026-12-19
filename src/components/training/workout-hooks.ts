"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener?: (t: "release", cb: () => void) => void };

/**
 * Keeps the screen on while a workout is active (Screen Wake Lock API).
 * Browsers drop the lock when the tab is hidden, so it is re-requested when the page becomes visible.
 */
export function useWakeLock(enabled: boolean) {
  const [active, setActive] = useState(false);
  // Detected after mount so server and client render the same markup.
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported("wakeLock" in navigator), []);
  const ref = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!enabled || !supported) return;
    let cancelled = false;
    const request = async () => {
      if (document.visibilityState !== "visible" || ref.current) return;
      try {
        const lock = (await (navigator as unknown as { wakeLock: { request: (t: "screen") => Promise<WakeLockSentinelLike> } }).wakeLock.request("screen"));
        if (cancelled) { void lock.release(); return; }
        ref.current = lock;
        setActive(true);
        lock.addEventListener?.("release", () => { ref.current = null; setActive(false); });
      } catch {
        setActive(false);
      }
    };
    void request();
    const onVis = () => { if (document.visibilityState === "visible") void request(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      void ref.current?.release();
      ref.current = null;
    };
  }, [enabled, supported]);

  return { supported, active };
}

/** Short two-tone beep through Web Audio (no audio files needed). */
export function useBeep() {
  const ctxRef = useRef<AudioContext | null>(null);
  /** Call from a user gesture (e.g. completing a set) so mobile browsers allow audio later. */
  const prime = useCallback(() => {
    if (typeof window === "undefined") return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctxRef.current ??= new Ctor();
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
  }, []);
  const beep = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    [0, 0.22].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = i ? 1175 : 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.2);
    });
  }, []);
  return { prime, beep };
}

/** Small persisted boolean preference (localStorage). */
export function usePref(key: string, initial: boolean) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const v = localStorage.getItem(key);
    if (v != null) setValue(v === "1");
  }, [key]);
  const set = useCallback((v: boolean) => { setValue(v); localStorage.setItem(key, v ? "1" : "0"); }, [key]);
  return [value, set] as const;
}

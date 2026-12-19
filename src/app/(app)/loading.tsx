/** SYSTEM-style skeleton shown while a screen's server data loads. */
export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando">
      <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-violet-soft">
        <span className="h-1.5 w-1.5 rounded-full bg-violet-soft animate-pulse-glow" /> System · synchronizing
      </div>
      <div className="panel h-44 overflow-hidden">
        <div className="h-full w-full bg-[linear-gradient(90deg,transparent,rgba(139,92,246,0.06),transparent)] bg-[length:200%_100%] animate-shimmer" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="panel h-36 overflow-hidden">
            <div className="h-full w-full bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.03),transparent)] bg-[length:200%_100%] animate-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

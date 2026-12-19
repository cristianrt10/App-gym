import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-grid relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet/20 blur-[120px]" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <div className="mt-3 font-display text-xl font-bold tracking-[0.35em]">HUNTER SYSTEM</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] text-violet-soft">Tu evolución empieza ahora</div>
        </div>
        {children}
      </div>
    </div>
  );
}

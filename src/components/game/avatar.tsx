import { cn } from "@/lib/utils/cn";

export function Avatar({ path, name, size = 40, className }: { userId?: string; path: string | null; name: string; size?: number; className?: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden rounded-xl border border-violet/30 bg-gradient-to-br from-violet/30 to-azure/20", className)}
      style={{ width: size, height: size }}
    >
      {path ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/files/${path}`} alt={name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-display font-bold text-violet-100" style={{ fontSize: size * 0.38 }}>
          {initials || "H"}
        </div>
      )}
    </div>
  );
}

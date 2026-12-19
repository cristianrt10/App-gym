"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { uploadPhotoAction, deletePhotoAction } from "@/app/actions/body";
import { useGameAction } from "@/components/system/notifications";
import { Button, inputCls, EmptyState } from "@/components/ui";
import { formatDay } from "@/lib/utils/date";

type Photo = { id: string; day: string; path: string; pose: string; note: string | null };

export function PhotoSection({ photos }: { photos: Photo[] }) {
  const { run, pending } = useGameAction();
  const ref = useRef<HTMLInputElement>(null);
  const [pose, setPose] = useState("front");
  const [a, setA] = useState(photos.at(-1)?.id ?? "");
  const [b, setB] = useState(photos[0]?.id ?? "");
  const [split, setSplit] = useState(50);
  const pa = photos.find((p) => p.id === a);
  const pb = photos.find((p) => p.id === b);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${inputCls} w-auto`} value={pose} onChange={(e) => setPose(e.target.value)}>
          <option value="front">Frente</option><option value="side">Perfil</option><option value="back">Espalda</option>
        </select>
        <Button variant="secondary" onClick={() => ref.current?.click()} disabled={pending}>{pending ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />} Subir foto</Button>
        <span className="text-xs text-dim">JPEG/PNG/WebP hasta 6 MB. Se guardan en privado en tu servidor.</span>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const fd = new FormData(); fd.set("file", f); fd.set("pose", pose);
          run(() => uploadPhotoAction(fd));
          e.target.value = "";
        }} />
      </div>

      {photos.length === 0 ? <EmptyState icon={<Camera size={26} />} title="Sin fotos de progreso" body="Hazte fotos con la misma luz y pose cada 2–4 semanas para comparar con honestidad." /> : (
        <>
          {photos.length >= 2 && pa && pb && (
            <div>
              <div className="mb-3 grid grid-cols-2 gap-2">
                <select className={inputCls} value={a} onChange={(e) => setA(e.target.value)}>{photos.map((p) => <option key={p.id} value={p.id}>Before · {formatDay(p.day, { month: "short", day: "numeric", year: "numeric" })} · {p.pose}</option>)}</select>
                <select className={inputCls} value={b} onChange={(e) => setB(e.target.value)}>{photos.map((p) => <option key={p.id} value={p.id}>After · {formatDay(p.day, { month: "short", day: "numeric", year: "numeric" })} · {p.pose}</option>)}</select>
              </div>
              <div className="relative mx-auto aspect-[3/4] max-w-md overflow-hidden rounded-2xl border border-line bg-black select-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${pb.path}`} alt="After" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/${pa.path}`} alt="Before" className="absolute inset-0 h-full w-full object-cover" />
                </div>
                <div className="absolute inset-y-0 w-0.5 bg-white/80 shadow-[0_0_10px_white]" style={{ left: `${split}%` }} />
                <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] uppercase">Before</span>
                <span className="absolute right-3 top-3 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] uppercase">After</span>
              </div>
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="mx-auto mt-3 block w-full max-w-md accent-violet-500" aria-label="Comparison slider" />
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
            {photos.map((p) => (
              <div key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${p.path}`} alt={`${p.pose} ${p.day}`} className="h-full w-full object-cover" loading="lazy" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-1.5 font-mono text-[9px] uppercase">{formatDay(p.day)} · {p.pose}</div>
                <button onClick={() => run(() => deletePhotoAction(p.id))} className="absolute right-1 top-1 rounded bg-black/60 p-1 text-dim opacity-0 transition hover:text-danger group-hover:opacity-100" aria-label="Borrar foto"><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

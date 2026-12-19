"use client";

import { useState } from "react";
import { ExternalLink, Link2, Loader2, Search, Video, X } from "lucide-react";
import { setExerciseVideoAction } from "@/app/actions/training";
import { useGameAction } from "@/components/system/notifications";
import { Button, inputCls } from "@/components/ui";
import { toEmbed, youtubeSearchUrl } from "@/lib/utils/video";

/**
 * Shows a linked demonstration video if one exists (built-in verified URL or the user's own link).
 * Otherwise offers a YouTube *search* and a field to link a video — no URLs are invented.
 */
export function ExerciseVideo({ exerciseId, name, videoUrl, userVideoUrl, compact }: { exerciseId: string; name: string; videoUrl: string | null; userVideoUrl: string | null; compact?: boolean }) {
  const { run, pending } = useGameAction();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(userVideoUrl ?? "");
  const url = userVideoUrl ?? videoUrl;
  const embed = url ? toEmbed(url) : null;

  return (
    <div>
      {url ? (
        embed ? (
          <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-black">
            <iframe src={embed} title={`Demostración: ${name}`} className="absolute inset-0 h-full w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        ) : (
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 p-4 text-sm hover:border-violet/40">
            <Video size={16} className="text-violet-soft" /> Abrir demostración enlazada <ExternalLink size={13} className="ml-auto text-dim" />
          </a>
        )
      ) : (
        <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong text-center ${compact ? "p-4" : "aspect-video p-6"}`}>
          <Video size={compact ? 20 : 28} className="mb-2 text-dim" />
          <div className="text-sm font-medium">Aún no hay ningún vídeo verificado enlazado</div>
          <p className="mt-1 max-w-xs text-xs text-muted">Busca una demostración de una fuente de confianza y enlázala aquí para verla durante tus entrenamientos.</p>
          <a href={youtubeSearchUrl(name)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs text-muted hover:text-fg">
            <Search size={12} /> Buscar en YouTube
          </a>
        </div>
      )}
      <div className="mt-2 flex items-center gap-2">
        {editing ? (
          <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); run(() => setExerciseVideoAction(exerciseId, value || null), { onSuccess: () => setEditing(false) }); }}>
            <input className={`${inputCls} py-1.5 text-xs`} placeholder="https://www.youtube.com/watch?v=…" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
            <Button size="sm" disabled={pending}>{pending ? <Loader2 size={12} className="animate-spin" /> : "Guardar"}</Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(false)}><X size={14} /></Button>
          </form>
        ) : (
          <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim hover:text-violet-soft">
            <Link2 size={12} /> {userVideoUrl ? "Cambiar mi enlace de vídeo" : "Enlazar un vídeo"}
          </button>
        )}
      </div>
    </div>
  );
}

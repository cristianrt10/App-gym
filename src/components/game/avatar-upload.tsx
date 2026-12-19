"use client";

import { useRef } from "react";
import { Camera, Loader2 } from "lucide-react";
import { uploadAvatar } from "@/app/actions/profile";
import { useGameAction } from "@/components/system/notifications";
import { Avatar } from "./avatar";

export function AvatarUpload({ path, name }: { path: string | null; name: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const { run, pending } = useGameAction();
  return (
    <button type="button" onClick={() => ref.current?.click()} className="group relative" aria-label="Change profile picture">
      <Avatar path={path} name={name} size={96} className="rounded-2xl" />
      <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/60 opacity-0 transition group-hover:opacity-100">
        {pending ? <Loader2 className="animate-spin" /> : <Camera size={20} />}
      </span>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const fd = new FormData();
          fd.set("file", f);
          run(() => uploadAvatar(fd));
          e.target.value = "";
        }} />
    </button>
  );
}

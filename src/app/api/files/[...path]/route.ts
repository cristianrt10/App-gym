import fs from "node:fs/promises";
import path from "node:path";
import { getSessionUserId } from "@/lib/auth/session";
import { uploadRoot } from "@/lib/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Serves private uploads only to their owner. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const userId = await getSessionUserId();
  const segs = (await params).path;
  if (!userId || segs[0] !== userId || segs.length !== 2) return new Response("No encontrado", { status: 404 });
  const root = uploadRoot();
  const full = path.resolve(root, ...segs);
  if (!full.startsWith(root + path.sep)) return new Response("No encontrado", { status: 404 });
  try {
    const data = await fs.readFile(full);
    const ext = full.split(".").pop() ?? "";
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}

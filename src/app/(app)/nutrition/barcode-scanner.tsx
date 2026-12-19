"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ScanBarcode } from "lucide-react";
import { Button, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils/cn";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (opts: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

/**
 * Barcode input: uses the camera with the browser's built-in BarcodeDetector (Chrome on Android)
 * when available, and always offers typing the digits under the barcode.
 */
export function BarcodeScanner({ onCode, pending }: { onCode: (code: string) => void; pending: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia);
  }, []);

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        const Ctor = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
        const detector = new Ctor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = videoRef.current;
        if (!v || stop) return;
        v.srcObject = stream;
        await v.play();
        while (!stop) {
          const codes = await detector.detect(v).catch(() => []);
          if (codes[0]?.rawValue) {
            stop = true;
            setScanning(false);
            onCode(codes[0].rawValue);
            break;
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        setError("No se ha podido abrir la cámara. Permite el acceso a la cámara o escribe el número del código de barras.");
        setScanning(false);
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning, onCode]);

  return (
    <div className="space-y-3">
      {supported && (
        <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-black/40", scanning ? "aspect-video" : "")}>
          {scanning ? (
            <>
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-x-8 top-1/2 h-px -translate-y-1/2 bg-violet shadow-[0_0_12px_#8b5cf6]" />
              <button onClick={() => setScanning(false)} className="absolute right-2 top-2 rounded-full bg-black/70 px-3 py-1 text-xs">Parar</button>
            </>
          ) : (
            <Button variant="secondary" className="w-full" onClick={() => { setError(null); setScanning(true); }}><ScanBarcode size={16} /> Escanear código con la cámara</Button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) onCode(manual.trim()); }}>
        <input className={inputCls} inputMode="numeric" placeholder="Número del código de barras (EAN / UPC)" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, "").slice(0, 14))} />
        <Button type="submit" variant="secondary" disabled={pending || manual.length < 8}>{pending ? <Loader2 size={14} className="animate-spin" /> : "Buscar"}</Button>
      </form>
      {supported === false && <p className="text-[11px] text-dim">Este navegador no permite escanear con la cámara (funciona en Chrome para Android). Escribe los números que hay bajo el código de barras.</p>}
    </div>
  );
}

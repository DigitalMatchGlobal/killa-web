"use client";

import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";

const PDF_URL = "/tv/panel/comercial/medidas.pdf";
const FILE_NAME = "killa-tv-ficha-tecnica-avisos.pdf";

/**
 * Descargar o compartir la hoja de medidas en PDF.
 *
 * "Compartir" usa el menú nativo del teléfono (Web Share API con archivo), que
 * ofrece WhatsApp, mail, etc. con el PDF adjunto. Donde no existe (casi todas
 * las computadoras), descarga el archivo para adjuntarlo a mano.
 */
export function SpecsShare() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(PDF_URL);
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], FILE_NAME, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Killa TV — Ficha técnica de avisos",
          text: "Ficha técnica de avisos — Killa TV",
        });
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = FILE_NAME;
        a.click();
        URL.revokeObjectURL(url);
        setNote("Este navegador no permite compartir archivos; se descargó el PDF.");
      }
    } catch (e) {
      // Cancelar el menú de compartir no es un error.
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("No se pudo generar el PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} disabled={busy} className="btn btn-primary min-h-10 px-4 text-sm disabled:opacity-60">
          {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Share2 size={15} aria-hidden />}
          Compartir
        </button>
        <a href={PDF_URL} download={FILE_NAME} className="btn btn-ghost min-h-10 px-4 text-sm">
          <Download size={15} aria-hidden />
          Descargar PDF
        </a>
      </div>
      {note ? <p className="text-xs text-fg-muted">{note}</p> : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";

/** Botones del reporte (no se imprimen): PDF y resumen para pegar en WhatsApp. */
export function ReportActions({ summary }: { summary: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="no-print flex flex-wrap gap-2">
      <button type="button" onClick={() => window.print()} className="btn btn-primary min-h-10 px-4 text-sm">
        <Printer size={15} aria-hidden />
        Exportar PDF
      </button>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(summary);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }}
        className="btn btn-ghost min-h-10 px-4 text-sm"
      >
        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
        {copied ? "Copiado" : "Copiar resumen"}
      </button>
    </div>
  );
}

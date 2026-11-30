"use client";

import { useEffect, useState } from "react";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

/** Avance de hoy frente al objetivo que puso el administrador. Sin objetivo no se muestra nada. */
export function ObjetivosDelDia({ agente, llamadas, reuniones }: { agente: string; llamadas?: number; reuniones?: number }) {
  const [datos, setDatos] = useState<{ de: string; llamadas: number; reuniones: number } | null>(null);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ llamadas: number; reuniones: number }>("objetivos", { params: { agente } })
      .then((d) => { if (vivo) setDatos({ de: agente, llamadas: d.llamadas || 0, reuniones: d.reuniones || 0 }); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [agente]);

  const barras = datos && datos.de === agente ? [
    { t: "Llamadas de hoy", hecho: llamadas ?? 0, meta: datos.llamadas },
    { t: "Reuniones agendadas hoy", hecho: reuniones ?? 0, meta: datos.reuniones },
  ].filter((b) => b.meta > 0) : [];
  if (!barras.length) return null;

  return (
    <div className="grid gap-3 rounded-xl border bg-card p-3.5 shadow-sm sm:grid-cols-2">
      {barras.map((b) => {
        const cumplido = b.hecho >= b.meta;
        return (
          <div key={b.t}>
            <div className="flex justify-between gap-2 text-sm">
              <span className="font-medium">{b.t}</span>
              <span className={cn("tabular-nums", cumplido ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>{b.hecho} de {b.meta}{cumplido ? " · cumplido" : ""}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={b.t} aria-valuemin={0} aria-valuemax={b.meta} aria-valuenow={Math.min(b.hecho, b.meta)}>
              <div className={cn("h-full rounded-full", cumplido ? "bg-emerald-500" : "bg-primary")} style={{ width: `${Math.min(100, (b.hecho / b.meta) * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

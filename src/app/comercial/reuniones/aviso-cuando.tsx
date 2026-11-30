"use client";

import { useEffect, useState } from "react";
import type { EventoCalendario } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { cuandoEs, type Cuando } from "./formato";

/** La hora actual, que avanza sola cada medio minuto (y al volver a la pestaña) para que los avisos no se queden atrasados. */
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const tic = () => setAhora(Date.now());
    const t = setInterval(tic, 30_000);
    document.addEventListener("visibilitychange", tic);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tic); };
  }, []);
  return ahora;
}

const COLOR: Record<Cuando["tono"], { punto: string; texto: string }> = {
  verde: { punto: "bg-emerald-500", texto: "text-emerald-700 dark:text-emerald-400" },
  gris: { punto: "bg-muted-foreground/40", texto: "text-muted-foreground" },
  rojo: { punto: "bg-red-500", texto: "text-red-600 dark:text-red-400" },
};

/** Un puntito de color y el texto («Dentro de 2 h», «En curso», «Pasó hace 3 días»). */
export function AvisoCuando({ evento, ahora, className }: { evento: Pick<EventoCalendario, "inicio" | "fin" | "estado">; ahora: number; className?: string }) {
  const c = cuandoEs(evento, ahora);
  if (!c) return null;
  return (
    <span data-cuando={c.tono} className={cn("inline-flex items-center gap-1.5 text-xs font-medium", COLOR[c.tono].texto, className)}>
      <span className={cn("size-2 shrink-0 rounded-full", COLOR[c.tono].punto)} />
      {c.texto}
    </span>
  );
}

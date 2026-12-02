"use client";

import { useEffect, useRef, useState } from "react";
import { CloseCircle, Refresh2, SearchNormal1 } from "@/lib/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { usePuedeCorregirCompatibilidad } from "@/hooks/use-es-superadmin";
import { EquivalenciasDialog } from "./equivalencias-dialog";
import type { ResultadoCompatibilidad } from "@/lib/compatibilidad";

/** Búsqueda «¿qué piezas sirven para este equipo?». `resultados` es null mientras no se busca. */
export function useBusquedaCompatibilidad() {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<Map<string, ResultadoCompatibilidad> | null>(null);
  const [sinAnalizar, setSinAnalizar] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  // Solo se aplica la respuesta de la última búsqueda: las anteriores pueden llegar más tarde.
  const turno = useRef(0);

  useEffect(() => {
    const q = texto.trim();
    const mio = ++turno.current;
    setError(null);
    if (q.length < 2) {
      setResultados(null);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/compat-piezas/buscar?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Error desconocido");
        if (turno.current !== mio) return;
        setResultados(new Map((data.resultados as ResultadoCompatibilidad[]).map((r) => [r.referencia, r])));
        setSinAnalizar(data.sinAnalizar as number);
      } catch (e) {
        if (turno.current !== mio) return;
        setResultados(null);
        setError(e instanceof Error ? e.message : "Error desconocido");
      } finally {
        if (turno.current === mio) setBuscando(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [texto, vuelta]);

  return { texto, setTexto, resultados, sinAnalizar, buscando, error, repetir: () => setVuelta((v) => v + 1) };
}

export function BuscadorCompatibilidad({ compat, encontradas }: { compat: ReturnType<typeof useBusquedaCompatibilidad>; encontradas: number }) {
  const puedeCorregir = usePuedeCorregirCompatibilidad();
  const [equivalencias, setEquivalencias] = useState(false);
  return (
    <div className="mb-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="buscarCompatibilidad" className="text-sm font-semibold">
          Buscar por compatibilidad
        </label>
        <div className="relative w-full max-w-sm">
          <SearchNormal1 className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input id="buscarCompatibilidad" className="bg-background pr-8 pl-7" placeholder="Escribe un equipo, p. ej. Dyson V10" value={compat.texto} onChange={(e) => compat.setTexto(e.target.value)} />
          {compat.texto && (
            <button type="button" onClick={() => compat.setTexto("")} title="Quitar la búsqueda" aria-label="Quitar la búsqueda de compatibilidad" className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <CloseCircle className="size-4" />
            </button>
          )}
        </div>
        {compat.buscando && <Refresh2 className="size-4 animate-spin text-muted-foreground" />}
        {puedeCorregir && (
          <Button type="button" size="sm" variant="outline" className="ml-auto h-8" onClick={() => setEquivalencias(true)} title="Modelos que sirven igual, p. ej. V10 = V11 = V16">
            Equivalencias de modelos
          </Button>
        )}
        {!compat.buscando && compat.resultados && (
          <span role="status" className="text-sm text-muted-foreground">
            {encontradas === 1 ? "1 pieza compatible" : `${encontradas} piezas compatibles`}
          </span>
        )}
      </div>
      {compat.error && <p className="mt-1 text-xs text-destructive">{compat.error}</p>}
      <EquivalenciasDialog open={equivalencias} onOpenChange={setEquivalencias} onGuardado={compat.repetir} />
      {compat.resultados && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Salen primero las más fiables. Lo marcado como «sin verificar» hay que comprobarlo. Si falta alguna pieza, márcala en la lista y pulsa «Es compatible con…». No se incluyen por modelo las piezas genéricas (memorias, discos…).
          {compat.sinAnalizar > 0 && ` Quedan ${compat.sinAnalizar} piezas por analizar: la lista puede estar incompleta.`}
        </p>
      )}
    </div>
  );
}

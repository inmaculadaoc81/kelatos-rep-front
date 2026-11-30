"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Add, CloseCircle, InfoCircle, Refresh2, SearchNormal1, TickCircle } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePuedeCorregirCompatibilidad } from "@/hooks/use-es-superadmin";
import { NIVELES, type EquipoCompatible, type FichaCompatibilidad } from "@/lib/compatibilidad";

const AVISO_TIPO: Record<string, string> = {
  generica: "Pieza genérica: su compatibilidad depende de las especificaciones, no de un modelo concreto.",
  componente: "Es un componente electrónico de placa: no se puede dar una lista de equipos.",
  insuficiente: "Con estos datos no se puede saber para qué equipo es. Pon la marca y el modelo en el nombre.",
};

async function pedir(url: string, cuerpo?: unknown): Promise<FichaCompatibilidad> {
  const res = await fetch(url, cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : undefined);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Error desconocido");
  return data as FichaCompatibilidad;
}

/** Lista de equipos compatibles de una pieza. Si todavía no se ha analizado, la analiza al abrirla. */
export function PanelCompatibilidad({ referencia }: { referencia: string }) {
  const [ficha, setFicha] = useState<FichaCompatibilidad | null>(null);
  const [ocupado, setOcupado] = useState<"cargando" | "analizando" | "internet" | "guardando" | null>("cargando");
  const [error, setError] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState("");
  const puedeCorregir = usePuedeCorregirCompatibilidad();
  // Evita mostrar la respuesta de una pieza que ya no es la abierta.
  const actual = useRef(referencia);

  async function hacer(estado: NonNullable<typeof ocupado>, accion: () => Promise<FichaCompatibilidad>) {
    const ref = referencia;
    setOcupado(estado);
    setError(null);
    try {
      const f = await accion();
      if (actual.current === ref) setFicha(f);
      return f;
    } catch (e) {
      if (actual.current === ref) setError(e instanceof Error ? e.message : "Error desconocido");
      return null;
    } finally {
      if (actual.current === ref) setOcupado(null);
    }
  }

  useEffect(() => {
    actual.current = referencia;
    setFicha(null);
    (async () => {
      const f = await hacer("cargando", () => pedir(`/api/compat-piezas/ficha?ref=${encodeURIComponent(referencia)}`));
      if (f?.pendiente && actual.current === referencia) await hacer("analizando", () => pedir("/api/compat-piezas/analizar", { referencia }));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referencia]);

  const corregir = (cuerpo: Record<string, unknown>) => hacer("guardando", () => pedir("/api/compat-piezas/equipos", { referencia, ...cuerpo }));

  async function anadir() {
    const modelo = nuevo.trim();
    if (!modelo) return;
    if (await corregir({ modelo })) {
      setNuevo("");
      toast.success("Equipo añadido como confirmado");
    }
  }

  const confirmados = ficha?.equipos.filter((e) => e.estado === "confirmada") || [];
  const sugeridos = ficha?.equipos.filter((e) => e.estado === "sugerida") || [];
  const trabajando = ocupado !== null;

  const fila = (e: EquipoCompatible) => (
    <li key={e.id} className="flex items-center gap-2 py-1">
      <span className="min-w-0 flex-1 text-sm">
        {e.marca && !e.modelo.toLowerCase().includes(e.marca.toLowerCase()) ? `${e.marca} ` : ""}
        {e.modelo}
        {e.estado === "sugerida" && (
          <span className="ml-1.5 text-[11px] text-muted-foreground">
            seguridad {e.seguridad || "baja"}
            {e.origen === "web" ? " · visto en internet" : ""}
          </span>
        )}
      </span>
      {puedeCorregir && (
        <span className="flex shrink-0 gap-0.5">
          {e.estado === "sugerida" && (
            <Button type="button" size="icon-sm" variant="ghost" className="h-7 w-7 text-emerald-600" title="Confirmar: sí es compatible" aria-label={`Confirmar ${e.modelo}`} disabled={trabajando} onClick={() => corregir({ id: e.id, estado: "confirmada" })}>
              <TickCircle className="size-4" />
            </Button>
          )}
          <Button type="button" size="icon-sm" variant="ghost" className="h-7 w-7 text-destructive" title="Quitar: no es compatible" aria-label={`Quitar ${e.modelo}`} disabled={trabajando} onClick={() => corregir({ id: e.id, estado: "descartada" })}>
            <CloseCircle className="size-4" />
          </Button>
        </span>
      )}
    </li>
  );

  // Las entradas del historial también pueden estar mal (se eligió otra pieza en un presupuesto): se pueden quitar.
  const quitarDelHistorial = (equipo: string) =>
    puedeCorregir && (
      <Button type="button" size="icon-sm" variant="ghost" className="h-7 w-7 shrink-0 text-destructive" title="Quitar: no es compatible" aria-label={`Quitar ${equipo}`} disabled={trabajando} onClick={() => corregir({ modelo: equipo, estado: "descartada" })}>
        <CloseCircle className="size-4" />
      </Button>
    );

  const bloque = (nivel: keyof typeof NIVELES, contenido: React.ReactNode) => (
    <div>
      <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${NIVELES[nivel].clase}`}>{NIVELES[nivel].etiqueta}</span>
      {contenido}
    </div>
  );

  return (
    <div className="space-y-2.5 rounded-md border bg-muted/20 p-3">
      <p className="text-sm font-semibold">Equipos compatibles</p>

      {(ocupado === "cargando" || ocupado === "analizando" || ocupado === "internet") && (
        <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Refresh2 className="size-3.5 animate-spin" />
          {ocupado === "cargando" ? "Cargando…" : ocupado === "internet" ? "Verificando en internet (puede tardar un minuto)…" : "La IA está analizando la pieza…"}
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}

      {ficha && (
        <>
          {confirmados.length > 0 && bloque("confirmada", <ul className="divide-y">{confirmados.map(fila)}</ul>)}
          {ficha.usadas.length > 0 &&
            bloque(
              "usada",
              <ul className="divide-y">
                {ficha.usadas.slice(0, 10).map((u) => (
                  <li key={u.equipo} className="flex items-center gap-2 py-1">
                    <span className="min-w-0 flex-1 text-sm">
                      {u.equipo} <span className="text-[11px] text-muted-foreground">en {u.veces === 1 ? "1 reparación terminada" : `${u.veces} reparaciones terminadas`}</span>
                    </span>
                    {quitarDelHistorial(u.equipo)}
                  </li>
                ))}
              </ul>
            )}
          {ficha.equipoOrigen &&
            bloque(
              "origen",
              <p className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1 text-sm">{ficha.equipoOrigen}</span>
                {quitarDelHistorial(ficha.equipoOrigen)}
              </p>
            )}
          {ficha.usadas.length > 0 && <p className="text-[11px] text-muted-foreground">«Usada en reparación» sale de los presupuestos de reparaciones terminadas. Si algún equipo no corresponde, quítalo.</p>}
          {sugeridos.length > 0 && bloque("ia", <ul className="divide-y">{sugeridos.map(fila)}</ul>)}

          {ficha.analisis && AVISO_TIPO[ficha.analisis.tipo] && <p className="text-xs text-muted-foreground">{AVISO_TIPO[ficha.analisis.tipo]}</p>}
          {ficha.analisis?.nota && (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <InfoCircle className="mt-0.5 size-3.5 shrink-0" /> {ficha.analisis.nota}
            </p>
          )}
          {!trabajando && ficha.analisis && !AVISO_TIPO[ficha.analisis.tipo] && !ficha.equipos.length && !ficha.usadas.length && !ficha.equipoOrigen && (
            <p className="text-xs text-muted-foreground">No hay equipos en la lista.</p>
          )}
          {sugeridos.length > 0 && <p className="text-[11px] text-amber-700 dark:text-amber-300">Lo sugerido por la IA puede estar mal: comprobadlo antes de instalar o vender la pieza.</p>}

          {puedeCorregir && (
            <div className="space-y-2 border-t pt-2">
              <div className="flex gap-1.5">
                <Input
                  value={nuevo}
                  onChange={(e) => setNuevo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      anadir();
                    }
                  }}
                  placeholder="Añadir equipo, p. ej. Dyson V10 Absolute"
                  aria-label="Añadir equipo compatible"
                  maxLength={120}
                  className="h-8 text-sm"
                />
                <Button type="button" size="sm" variant="outline" className="h-8 gap-1" disabled={trabajando || !nuevo.trim()} onClick={anadir}>
                  <Add className="size-3.5" /> Añadir
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={trabajando} onClick={() => hacer("internet", () => pedir("/api/compat-piezas/analizar", { referencia, conWeb: true }))}>
                  <SearchNormal1 className="size-3.5" /> Verificar en internet
                </Button>
                <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 text-xs" disabled={trabajando} onClick={() => hacer("analizando", () => pedir("/api/compat-piezas/analizar", { referencia, forzar: true }))}>
                  <Refresh2 className="size-3.5" /> Repetir análisis
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">Los cambios de esta lista se guardan al momento. El análisis usa los datos ya guardados de la pieza.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function CompatibilidadDialog({ pieza, onOpenChange }: { pieza: { referencia: string; nombre: string } | null; onOpenChange: (abierto: boolean) => void }) {
  return (
    <Dialog open={pieza !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {pieza && (
          <>
            <DialogHeader>
              <DialogTitle>{pieza.nombre}</DialogTitle>
              <DialogDescription>Referencia {pieza.referencia}</DialogDescription>
            </DialogHeader>
            <PanelCompatibilidad referencia={pieza.referencia} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

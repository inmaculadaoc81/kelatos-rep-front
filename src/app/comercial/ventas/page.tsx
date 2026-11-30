"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial, euros, ETIQUETA_FASE_VENTA, fechaHoraCorta, type FaseVenta, type RespuestaVentas, type Venta } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { useComercial } from "../contexto";
import { FichaDialog, SelectorAgente } from "../componentes";

const COLOR: Record<FaseVenta, string> = {
  por_confirmar: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  esperando_cobro: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  por_pagar: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  pagada: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  rechazada: "bg-red-500/10 text-red-700 dark:text-red-400",
};
const TARJETAS: FaseVenta[] = ["por_confirmar", "esperando_cobro", "por_pagar", "pagada"];

type Accion = "confirmar" | "rechazar" | "cobrada" | "comision_pagada" | "reabrir" | "deshacer_cobro" | "deshacer_comision";
const TITULO: Record<Accion, string> = {
  confirmar: "Confirmar venta", rechazar: "Rechazar venta", cobrada: "El cliente ha pagado", comision_pagada: "Comisión pagada al agente",
  reabrir: "Volver a «por confirmar»", deshacer_cobro: "Deshacer el cobro del cliente", deshacer_comision: "Deshacer el pago de la comisión",
};
/** Botones que corresponden a cada fase: primero el paso siguiente, después el de volver atrás. */
const ACCIONES: Record<FaseVenta, { accion: Accion; texto: string; principal?: boolean }[]> = {
  por_confirmar: [{ accion: "confirmar", texto: "Confirmar", principal: true }, { accion: "rechazar", texto: "Rechazar" }],
  esperando_cobro: [{ accion: "cobrada", texto: "El cliente pagó", principal: true }, { accion: "reabrir", texto: "Deshacer" }],
  por_pagar: [{ accion: "comision_pagada", texto: "Comisión pagada", principal: true }, { accion: "deshacer_cobro", texto: "Deshacer" }],
  pagada: [{ accion: "deshacer_comision", texto: "Deshacer" }],
  rechazada: [{ accion: "reabrir", texto: "Recuperar" }],
};
const dia = (v: string) => v.split("-").reverse().join("/");
const hoyMadrid = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" });

export default function VentasPage() {
  const { admin, email } = useComercial();
  const [agente, setAgente] = useState("");
  const [datos, setDatos] = useState<RespuestaVentas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FaseVenta | "">("");
  const [paso, setPaso] = useState<{ venta: Venta; accion: Accion } | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vivo = true;
    apiComercial<RespuestaVentas>("ventas", { params: { agente: admin ? agente : email } })
      .then((d) => { if (vivo) { setDatos(d); setError(null); } })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, [admin, agente, email, recarga]);

  const recargar = useCallback(() => setRecarga((n) => n + 1), []);
  const visibles = (datos?.ventas || []).filter((v) => !filtro || v.fase === filtro);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{admin ? "Ventas y comisión" : "Mis ventas y comisión"}</h1>
          <p className="text-sm text-muted-foreground">Comisión del {datos?.porcentaje ?? 5} % sobre el importe sin IVA. Se paga cuando el cliente ya ha pagado.</p>
        </div>
        <SelectorAgente valor={agente} onCambio={setAgente} />
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TARJETAS.map((f) => {
          const t = datos?.totales[f];
          return (
            <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro((a) => (a === f ? "" : f))} className={cn("rounded-xl border bg-card p-3.5 text-left shadow-sm transition-colors hover:bg-muted/40", filtro === f && "border-primary ring-1 ring-primary")}>
              <div className="text-xs text-muted-foreground">{ETIQUETA_FASE_VENTA[f]}</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{datos ? euros(t?.comision) : <Skeleton className="h-6 w-20" />}</div>
              <div className="text-xs text-muted-foreground">de comisión · {t?.n ?? 0} {(t?.n ?? 0) === 1 ? "venta" : "ventas"}</div>
            </button>
          );
        })}
      </div>

      {!datos ? <Skeleton className="h-40 w-full" /> : visibles.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {datos.ventas.length === 0 ? "Todavía no hay ventas. Se anotan desde la ficha del contacto o al registrar el resultado de una llamada con «Venta cerrada»." : "No hay ventas en ese estado."}
        </div>
      ) : (
        <ul className="space-y-2">
          {visibles.map((v) => (
            <li key={v.id} data-venta={v.empresa} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-3.5 shadow-sm">
              <div className="min-w-48 flex-1">
                <button type="button" className="text-left text-sm font-semibold hover:underline" onClick={() => setFicha(v.contacto_id)}>{v.empresa}</button>
                <div className="text-xs break-words text-muted-foreground">{[v.servicio, admin ? v.agente : null, `anotada el ${fechaHoraCorta(v.creada_en)}`].filter(Boolean).join(" · ")}</div>
                {v.nota && <div className="text-xs break-words text-muted-foreground">Nota: {v.nota}</div>}
                {v.motivo_rechazo && <div className="text-xs text-destructive">Motivo: {v.motivo_rechazo}</div>}
                {(v.cobrada_el || v.comision_pagada_el) && <div className="text-xs text-muted-foreground">{v.cobrada_el ? `Cliente pagó el ${dia(v.cobrada_el)}` : ""}{v.comision_pagada_el ? ` · comisión pagada el ${dia(v.comision_pagada_el)}` : ""}</div>}
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground">Venta sin IVA</div>
                <div className="text-sm tabular-nums">{euros(v.importe_base)}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground">Comisión {v.porcentaje} %</div>
                <div className="text-sm font-semibold tabular-nums">{v.fase === "rechazada" ? "—" : euros(v.comision)}</div>
              </div>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", COLOR[v.fase])}>{ETIQUETA_FASE_VENTA[v.fase]}</span>
              {admin && (
                <div className="flex gap-1.5">
                  {ACCIONES[v.fase].map((a) => <Button key={a.accion} size="sm" variant={a.principal ? "default" : "ghost"} onClick={() => setPaso({ venta: v, accion: a.accion })}>{a.texto}</Button>)}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {paso && <PasoDialog venta={paso.venta} accion={paso.accion} onCerrar={() => setPaso(null)} onHecho={() => { setPaso(null); recargar(); }} />}
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={recargar} />}
    </div>
  );
}

function PasoDialog({ venta, accion, onCerrar, onHecho }: { venta: Venta; accion: Accion; onCerrar: () => void; onHecho: () => void }) {
  const [importe, setImporte] = useState(String(venta.importe_base).replace(".", ","));
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState(hoyMadrid);
  const [guardando, setGuardando] = useState(false);
  const conFecha = accion === "cobrada" || accion === "comision_pagada";

  async function hacer() {
    if (accion === "rechazar" && !motivo.trim()) return toast.error("Escribe el motivo");
    setGuardando(true);
    try {
      await apiComercial(`ventas/${venta.id}/accion`, { metodo: "POST", cuerpo: { accion, importe: accion === "confirmar" ? importe : undefined, motivo: motivo.trim() || undefined, fecha: conFecha ? fecha : undefined } });
      toast.success("Guardado");
      onHecho();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !guardando) onCerrar(); }}>
      <DialogContent className="gap-3 sm:max-w-md">
        <DialogTitle>{TITULO[accion]}</DialogTitle>
        <DialogDescription>{venta.empresa} · {euros(venta.importe_base)} sin IVA · comisión {euros(venta.comision)} para {venta.agente}</DialogDescription>
        {accion === "confirmar" && (
          <div>
            <label htmlFor="pv-importe" className="mb-1 block text-xs text-muted-foreground">Importe real sin IVA (€)</label>
            <Input id="pv-importe" inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value.replace(/[^\d.,]/g, ""))} />
          </div>
        )}
        {accion === "rechazar" && (
          <div>
            <label htmlFor="pv-motivo" className="mb-1 block text-xs text-muted-foreground">Motivo * (lo verá el agente)</label>
            <Input id="pv-motivo" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
        )}
        {conFecha && (
          <div>
            <label htmlFor="pv-fecha" className="mb-1 block text-xs text-muted-foreground">Fecha del pago</label>
            <Input id="pv-fecha" type="date" max={hoyMadrid()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
        )}
        {accion === "comision_pagada" && <p className="text-xs text-muted-foreground">Esto solo lo deja anotado; no hace ningún pago.</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button variant={accion === "rechazar" ? "destructive" : "default"} onClick={hacer} disabled={guardando}>{guardando ? "Guardando…" : TITULO[accion]}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

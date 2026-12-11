"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, InfoCircle, Tag } from "@/lib/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  CATEGORIAS, CONDICIONES_ESTANDAR, DESCUENTO_PAQUETE, MONEDA_POR_DEFECTO, SERVICIOS,
  calcularPaquete, formatearImporte, formatearRango,
  type Categoria, type Moneda, type Servicio,
} from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** Precios por tipo de automatización: consulta rápida en la llamada. Todos los importes salen de src/lib/pricing.ts. */
export default function PreciosPage() {
  const [moneda, setMoneda] = useState<Moneda>(MONEDA_POR_DEFECTO);
  const [categoria, setCategoria] = useState<Categoria | "Todas">("Todas");
  const [abierto, setAbierto] = useState<Servicio | null>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);

  const visibles = SERVICIOS.filter((s) => categoria === "Todas" || s.categoria === categoria);
  const seleccion = useMemo(() => SERVICIOS.filter((s) => elegidos.includes(s.id)), [elegidos]);
  const resumen = useMemo(() => calcularPaquete(seleccion), [seleccion]);
  const dinero = (n: number) => formatearImporte(n, moneda);

  const alternar = (id: string) => setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));

  async function copiarResumen() {
    const lineas = seleccion.map((s) => `- ${s.nombre}: ${s.implementacion ? dinero(s.implementacion.recomendado) : "a cotizar"}`);
    const texto = [
      "Propuesta de automatización",
      ...lineas,
      `Implementación (pago único): ${dinero(resumen.implementacionRecomendado)}`,
      ...(resumen.descuentoAplicado ? [`Descuento por paquete ${DESCUENTO_PAQUETE.porcentaje}%: -${dinero(resumen.descuento)}`] : []),
      `Total implementación: ${dinero(resumen.implementacionRecomendadoFinal)}${moneda === "EUR" ? " (sin IVA)" : ""}`,
      ...(resumen.mantenimientoMaximo > 0 ? [`Mantenimiento opcional: ${formatearRango(resumen.mantenimientoMinimo, resumen.mantenimientoMaximo, moneda)}/mes`] : []),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Resumen copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Precios por tipo de automatización</h1>
          <p className="text-sm text-muted-foreground">
            Consulta cuánto cobrar por cada servicio, qué incluye y cómo se desglosa. Implementación en pago único; mantenimiento mensual opcional.
          </p>
        </div>
        <div className="flex w-fit rounded-md border p-0.5" role="group" aria-label="Moneda">
          {(["USD", "EUR"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={moneda === m} onClick={() => setMoneda(m)} className={cn("rounded px-3 py-1 text-sm", moneda === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {m === "USD" ? "USD (US$)" : "EUR (€)"}
            </button>
          ))}
        </div>
      </div>
      {moneda === "EUR" && <p className="text-xs text-muted-foreground">España: mismos importes en euros, sin IVA.</p>}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por categoría">
        {(["Todas", ...CATEGORIAS] as const).map((c) => (
          <button key={c} type="button" aria-pressed={categoria === c} onClick={() => setCategoria(c)} className={cn("rounded-full border px-3 py-1 text-sm", categoria === c ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {c}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibles.map((s) => {
            const marcado = elegidos.includes(s.id);
            return (
              <li key={s.id} data-servicio={s.id} className={cn("flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3.5 shadow-sm", marcado && "border-primary ring-1 ring-primary")}>
                <div className="flex items-start gap-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Tag className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold break-words">{s.nombre}</h2>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <Badge variant="secondary">{s.categoria}</Badge>
                      {s.complemento && <Badge variant="outline">Añadido</Badge>}
                    </div>
                  </div>
                  {s.implementacion && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                      <Checkbox checked={marcado} onCheckedChange={() => alternar(s.id)} aria-label={`Añadir ${s.nombre} al paquete`} />
                      Paquete
                    </label>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{s.descripcion}</p>
                {s.implementacion ? (
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">{s.implementacion.desde ? "Recomendado (desde)" : s.complemento ? "Recomendado (se suma)" : "Recomendado"}</dt>
                      <dd className="text-lg font-semibold">{dinero(s.implementacion.recomendado)}</dd>
                    </div>
                    <div><dt className="text-xs text-muted-foreground">Rango</dt><dd>{formatearRango(s.implementacion.minimo, s.implementacion.maximo, moneda)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Plazo</dt><dd>{s.plazo ?? "Por confirmar"}</dd></div>
                    <div className="col-span-2"><dt className="text-xs text-muted-foreground">Mantenimiento mensual (opcional)</dt><dd>{s.mantenimiento ? `${formatearRango(s.mantenimiento.minimo, s.mantenimiento.maximo, moneda)}/mes` : "—"}</dd></div>
                  </dl>
                ) : (
                  <div className="rounded-md bg-muted px-3 py-2 text-sm font-medium">A cotizar</div>
                )}
                <Button size="sm" variant="outline" className="mt-auto w-fit gap-1.5" onClick={() => setAbierto(s)} aria-label={`Ver detalle de ${s.nombre}`}>
                  <InfoCircle className="size-3.5" /> Ver detalle
                </Button>
              </li>
            );
          })}
        </ul>

        <aside className="space-y-3 lg:sticky lg:top-20" aria-label="Calculadora de paquete">
          <section className="rounded-xl border bg-card p-3.5 shadow-sm">
            <h2 className="text-sm font-semibold">Calculadora de paquete</h2>
            {seleccion.length === 0 ? (
              <p className="pt-1 text-sm text-muted-foreground">Marca «Paquete» en varios servicios para ver el total. Con {DESCUENTO_PAQUETE.minServicios} o más, {DESCUENTO_PAQUETE.porcentaje}% de descuento en la implementación.</p>
            ) : (
              <div className="space-y-2 pt-2 text-sm" data-calculadora>
                <ul className="space-y-1">
                  {seleccion.map((s) => (
                    <li key={s.id} className="flex justify-between gap-2">
                      <span className="min-w-0 break-words">{s.nombre}</span>
                      <span className="shrink-0">{dinero(s.implementacion!.recomendado)}</span>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1 border-t pt-2">
                  <div className="flex justify-between"><span>Implementación</span><span data-total="subtotal">{dinero(resumen.implementacionRecomendado)}</span></div>
                  {resumen.descuentoAplicado ? (
                    <div className="flex justify-between text-primary"><span>Descuento paquete {DESCUENTO_PAQUETE.porcentaje}%</span><span data-total="descuento">-{dinero(resumen.descuento)}</span></div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {seleccion.length >= 1 ? `Faltan ${DESCUENTO_PAQUETE.minServicios - resumen.servicios} servicio(s) para el ${DESCUENTO_PAQUETE.porcentaje}% de descuento.` : ""}
                    </p>
                  )}
                  <div className="flex justify-between text-base font-semibold"><span>Total implementación</span><span data-total="implementacion">{dinero(resumen.implementacionRecomendadoFinal)}</span></div>
                  <div className="flex justify-between text-xs text-muted-foreground"><span>Con precios mínimos</span><span>{dinero(resumen.implementacionMinimoFinal)}</span></div>
                </div>
                <div className="flex justify-between border-t pt-2"><span>Mantenimiento opcional</span><span data-total="mantenimiento">{resumen.mantenimientoMaximo > 0 ? `${formatearRango(resumen.mantenimientoMinimo, resumen.mantenimientoMaximo, moneda)}/mes` : "—"}</span></div>
                {moneda === "EUR" && <p className="text-xs text-muted-foreground">Importes sin IVA.</p>}
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={copiarResumen}><Copy className="size-3.5" /> Copiar resumen</Button>
                  <Button size="sm" variant="ghost" onClick={() => setElegidos([])}>Vaciar</Button>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-3.5 shadow-sm">
            <h2 className="text-sm font-semibold">Condiciones estándar</h2>
            <ul className="list-disc space-y-1 pt-2 pl-4 text-sm">
              {CONDICIONES_ESTANDAR.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </section>
        </aside>
      </div>

      <Dialog open={!!abierto} onOpenChange={(o) => { if (!o) setAbierto(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {abierto && (
            <>
              <DialogTitle>{abierto.nombre}</DialogTitle>
              <DialogDescription>{abierto.descripcion}</DialogDescription>
              {abierto.implementacion ? (
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm">
                  <div><div className="text-xs text-muted-foreground">Recomendado</div><div className="text-lg font-semibold">{abierto.implementacion.desde ? "Desde " : ""}{dinero(abierto.implementacion.recomendado)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Rango</div><div>{formatearRango(abierto.implementacion.minimo, abierto.implementacion.maximo, moneda)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Plazo</div><div>{abierto.plazo ?? "Por confirmar"}</div></div>
                  <div><div className="text-xs text-muted-foreground">Mantenimiento</div><div>{abierto.mantenimiento ? `${formatearRango(abierto.mantenimiento.minimo, abierto.mantenimiento.maximo, moneda)}/mes` : "—"}</div></div>
                </div>
              ) : (
                <div className="rounded-lg bg-muted p-3 text-sm font-medium">A cotizar</div>
              )}

              {abierto.componentes.length > 0 && (
                <section>
                  <h3 className="pb-1 text-sm font-semibold">Desglose de componentes</h3>
                  <ul className="divide-y rounded-lg border text-sm">
                    {abierto.componentes.map((c) => (
                      <li key={c.nombre} className="flex justify-between gap-3 px-3 py-1.5">
                        <span>{c.nombre}</span>
                        <span className="shrink-0 text-muted-foreground">{c.precio != null ? dinero(c.precio) : "incluido"}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {abierto.incluye.length > 0 && (
                <section>
                  <h3 className="pb-1 text-sm font-semibold">Qué incluye</h3>
                  <ul className="list-disc space-y-0.5 pl-4 text-sm">{abierto.incluye.map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              )}
              {abierto.costesUso.length > 0 && (
                <section>
                  <h3 className="pb-1 text-sm font-semibold">Costes de uso (aparte, sin recargo)</h3>
                  <ul className="list-disc space-y-0.5 pl-4 text-sm">{abierto.costesUso.map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              )}
              {abierto.notas.length > 0 && (
                <section className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <h3 className="pb-1 text-sm font-semibold">Notas para el comercial</h3>
                  <ul className="list-disc space-y-0.5 pl-4 text-sm">{abierto.notas.map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              )}
              {abierto.implementacion && (
                <Button className="w-fit" variant={elegidos.includes(abierto.id) ? "secondary" : "default"} onClick={() => alternar(abierto.id)}>
                  {elegidos.includes(abierto.id) ? "Quitar del paquete" : "Añadir al paquete"}
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

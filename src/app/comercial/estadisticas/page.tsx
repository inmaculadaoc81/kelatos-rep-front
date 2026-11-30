"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial, duracionCorta, ETIQUETA_ESTADO_CONTACTO, ETIQUETA_RESULTADO, fechaHoraCorta, tiempoHablado, type EstadisticasComercial } from "@/lib/comercial";
import { useComercial } from "../contexto";
import { FichaDialog, InsigniaEstado, SelectorAgente } from "../componentes";

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const haceDias = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const porCiento = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)} %` : "—");

function Panel({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <h2 className="text-sm font-semibold">{titulo}</h2>
      {nota && <p className="text-xs text-muted-foreground">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const Vacio = ({ children }: { children: ReactNode }) => <p className="py-4 text-center text-sm text-muted-foreground">{children}</p>;

/** Barras horizontales de una sola serie, con la cifra siempre a la vista. */
function Barras({ filas }: { filas: { etiqueta: string; valor: number }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  const total = filas.reduce((t, f) => t + f.valor, 0);
  return (
    <ul className="space-y-2">
      {filas.map((f) => (
        <li key={f.etiqueta} className="grid grid-cols-[9rem_1fr_5.5rem] items-center gap-2 text-sm" title={`${f.etiqueta}: ${f.valor} (${porCiento(f.valor, total)})`}>
          <span className="truncate text-muted-foreground">{f.etiqueta}</span>
          <span className="h-3">
            <span className="block h-3 rounded-r bg-primary" style={{ width: f.valor ? `max(3px, ${(f.valor / max) * 100}%)` : 0 }} />
          </span>
          <span className="text-right tabular-nums">{f.valor} <span className="text-xs text-muted-foreground">{porCiento(f.valor, total)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** Columnas por día u hora: el total en gris y, dentro, las contestadas en azul. Una sola escala. */
function Columnas({ filas }: { filas: { etiqueta: string; llamadas: number; contestadas: number }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.llamadas));
  return (
    <>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" /> Contestadas</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-muted-foreground/30" /> Sin contestar</span>
      </div>
      <div className="flex items-end gap-1 overflow-x-auto pb-1">
        {filas.map((f) => (
          <div key={f.etiqueta} className="flex min-w-7 max-w-16 flex-1 flex-col items-center gap-1" title={`${f.etiqueta}: ${f.llamadas} llamadas, ${f.contestadas} contestadas`}>
            <span className="text-[11px] tabular-nums">{f.llamadas}</span>
            <div className="flex h-28 w-full max-w-6 flex-col justify-end gap-0.5">
              {f.llamadas > f.contestadas && <div className="w-full rounded-t bg-muted-foreground/30" style={{ height: `${((f.llamadas - f.contestadas) / max) * 100}%` }} />}
              {f.contestadas > 0 && <div className={`w-full bg-primary ${f.contestadas === f.llamadas ? "rounded-t" : ""}`} style={{ height: `${(f.contestadas / max) * 100}%` }} />}
            </div>
            <span className="text-[10px] whitespace-nowrap text-muted-foreground">{f.etiqueta}</span>
          </div>
        ))}
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted-foreground">Ver en tabla</summary>
        <table className="mt-1 w-full">
          <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Cuándo</th><th className="font-medium">Llamadas</th><th className="font-medium">Contestadas</th><th className="font-medium">% contacto</th></tr></thead>
          <tbody>{filas.map((f) => <tr key={f.etiqueta} className="border-t"><td className="py-1">{f.etiqueta}</td><td>{f.llamadas}</td><td>{f.contestadas}</td><td>{porCiento(f.contestadas, f.llamadas)}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  );
}

/** Estadísticas del panel Comercial: cómo acaban las llamadas, qué resultado se anota, en qué estado está la cartera y a qué hora contestan. */
export default function EstadisticasPage() {
  const { admin, email } = useComercial();
  const [agente, setAgente] = useState("");
  const [desde, setDesde] = useState(() => haceDias(6));
  const [hasta, setHasta] = useState(() => iso(new Date()));
  const [datos, setDatos] = useState<EstadisticasComercial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const turno = useRef(0);

  const cargar = useCallback(async () => {
    const mio = ++turno.current;
    setError(null);
    try {
      const d = await apiComercial<EstadisticasComercial>("estadisticas", { params: { agente: admin ? agente : email, desde, hasta } });
      if (turno.current === mio) setDatos(d);
    } catch (e) {
      if (turno.current === mio) { setDatos(null); setError(e instanceof Error ? e.message : "No se pudo cargar"); }
    }
  }, [admin, agente, email, desde, hasta]);

  useEffect(() => {
    const t = setTimeout(() => void cargar(), 200);
    return () => clearTimeout(t);
  }, [cargar]);

  const ll = datos?.llamadas;
  const rango = (a: string, b: string) => { setDesde(a); setHasta(b); };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{admin ? "Estadísticas comerciales" : "Mis estadísticas"}</h1>
        <p className="text-sm text-muted-foreground">Cómo van las llamadas y en qué estado están los contactos.</p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <SelectorAgente valor={agente} onCambio={setAgente} />
        <div><label htmlFor="eDesde" className="mb-1 block text-xs text-muted-foreground">Desde</label><Input id="eDesde" type="date" className="w-40" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
        <div><label htmlFor="eHasta" className="mb-1 block text-xs text-muted-foreground">Hasta</label><Input id="eHasta" type="date" className="w-40" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="sm" onClick={() => rango(haceDias(0), haceDias(0))}>Hoy</Button>
          <Button variant="outline" size="sm" onClick={() => rango(haceDias(6), haceDias(0))}>7 días</Button>
          <Button variant="outline" size="sm" onClick={() => rango(haceDias(29), haceDias(0))}>30 días</Button>
          <Button variant="outline" size="sm" onClick={() => rango("", "")}>Todo</Button>
        </div>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      {!datos && !error && <Skeleton className="h-64 w-full" />}

      {datos && ll && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { t: "Llamadas", v: ll.llamadas, d: `${ll.numeros_distintos} ${ll.numeros_distintos === 1 ? "número distinto" : "números distintos"}` },
              { t: "Contestadas", v: ll.contestadas, d: "" },
              { t: "% de contacto", v: porCiento(ll.contestadas, ll.llamadas), d: "contestadas sobre el total" },
              { t: "Tiempo hablado", v: tiempoHablado(ll.segundos), d: "" },
              { t: "Duración media", v: duracionCorta(ll.media_seg), d: "de las contestadas" },
              { t: "Sin registrar", v: ll.sin_registrar, d: "llamadas a contactos sin resultado" },
            ].map((c) => (
              <div key={c.t} className="rounded-xl border bg-card p-3 shadow-sm">
                <div className="text-xs text-muted-foreground">{c.t}</div>
                <div className="text-xl font-semibold">{c.v}</div>
                {c.d && <div className="text-[11px] text-muted-foreground">{c.d}</div>}
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel titulo="Cómo acabaron las llamadas" nota="Lo detecta el teléfono.">
              {ll.llamadas === 0 ? <Vacio>No hay llamadas en este periodo.</Vacio> : (
                <Barras filas={[
                  { etiqueta: "Contestadas", valor: ll.contestadas },
                  { etiqueta: "No contestaron", valor: ll.no_contestadas },
                  { etiqueta: "Colgadas antes", valor: ll.canceladas },
                  { etiqueta: "Ocupado", valor: ll.ocupado },
                  { etiqueta: "No se pudo llamar", valor: ll.fallidas },
                ]} />
              )}
            </Panel>
            <Panel titulo="Resultados anotados" nota="Lo que se registra después de cada gestión.">
              {datos.resultados.length === 0 ? <Vacio>Todavía no se ha anotado ningún resultado en este periodo.</Vacio> : (
                <Barras filas={Object.entries(ETIQUETA_RESULTADO).map(([v, t]) => ({ etiqueta: t, valor: datos.resultados.find((r) => r.resultado === v)?.n ?? 0 }))} />
              )}
            </Panel>
          </div>

          <Panel titulo="Llamadas por día" nota="Los últimos 62 días con llamadas dentro del periodo.">
            {datos.por_dia.length === 0 ? <Vacio>Sin datos.</Vacio> : <Columnas filas={datos.por_dia.map((d) => ({ etiqueta: `${d.dia.slice(8)}/${d.dia.slice(5, 7)}`, llamadas: d.llamadas, contestadas: d.contestadas }))} />}
          </Panel>
          <Panel titulo="A qué hora contestan" nota="Hora de Madrid. Con pocas llamadas todavía no es una pista fiable.">
            {datos.por_hora.length === 0 ? <Vacio>Sin datos.</Vacio> : <Columnas filas={datos.por_hora.map((h) => ({ etiqueta: `${h.hora} h`, llamadas: h.llamadas, contestadas: h.contestadas }))} />}
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel titulo="Contactos por estado" nota="Situación de hoy en las listas activas (no cambia con el periodo).">
              {datos.cartera.length === 0 ? <Vacio>No hay contactos en listas activas.</Vacio> : (
                <Barras filas={Object.entries(ETIQUETA_ESTADO_CONTACTO).map(([v, t]) => ({ etiqueta: t, valor: datos.cartera.find((r) => r.estado === v)?.n ?? 0 }))} />
              )}
            </Panel>
            <Panel titulo="Seguimientos pendientes" nota="«Volver a llamar», interesados y propuestas con fecha. Los 15 más próximos.">
              {datos.seguimientos.length === 0 ? <Vacio>No hay seguimientos con fecha.</Vacio> : (
                <ul className="space-y-1.5">
                  {datos.seguimientos.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => setFicha(String(s.id))} className="flex w-full flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted/40">
                        <span className="min-w-0 flex-1 truncate font-medium">{s.empresa}</span>
                        <InsigniaEstado estado={s.estado} />
                        <span className={`text-xs tabular-nums ${s.vencida ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{s.vencida ? "Atrasado · " : ""}{fechaHoraCorta(s.proxima_llamada)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Panel titulo="Avance por lista" nota="Situación de hoy.">
            {datos.listas.length === 0 ? <Vacio>No hay listas activas con contactos.</Vacio> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground">{["Lista", "Contactos", "Trabajados", "Interesados", "Reuniones", "Ventas", "Descartados"].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr></thead>
                  <tbody>
                    {datos.listas.map((l) => (
                      <tr key={l.lista} className="border-t tabular-nums">
                        <td className="px-2 py-1.5 font-medium">{l.lista}</td>
                        <td className="px-2 py-1.5">{l.total}</td>
                        <td className="px-2 py-1.5">{l.trabajados} <span className="text-xs text-muted-foreground">{porCiento(l.trabajados, l.total)}</span></td>
                        <td className="px-2 py-1.5">{l.interesados}</td>
                        <td className="px-2 py-1.5">{l.reuniones}</td>
                        <td className="px-2 py-1.5">{l.ventas}</td>
                        <td className="px-2 py-1.5">{l.descartados}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}

      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
    </div>
  );
}

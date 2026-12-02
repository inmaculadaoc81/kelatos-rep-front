"use client";

import { Fragment, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown2, DocumentDownload } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEsSuperadmin } from "@/hooks/use-es-superadmin";
import { apiComercial, duracionCorta, tiempoHablado, ETIQUETA_LLAMADA, ETIQUETA_RESULTADO, type AgenteComercial, type LlamadaHistorial } from "@/lib/comercial";
import { DetalleLlamadaContenido } from "../../../(app)/llamadas/detalle-llamada";
import { cn } from "@/lib/utils";

interface Dia {
  dia: string; primera: string | null; ultima: string | null; llamadas: number; contestadas: number; no_contestadas: number; segundos: number;
  cortas: number; largas: number; sin_resultado: number; sin_ficha: number; interesados: number; reuniones: number; ventas: number; importe: number;
}

const hoyMadrid = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const haceDias = (n: number) => new Date(Date.parse(hoyMadrid() + "T12:00:00Z") - n * 86400000).toISOString().slice(0, 10);
const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "—");
const diaLargo = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

/** Columnas del Excel (completas). En pantalla se juntan Primera y Última en «Horario» para que la tabla quepa sin desplazarse. */
const COLUMNAS = ["Día", "Primera", "Última", "Llamadas", "Contestadas", "Tiempo hablado", "Menos de 15 s", "1 min o más", "Interesados", "Reuniones", "Ventas", "Sin resultado", "Sin ficha"];
const COLUMNAS_PANTALLA = ["Día", "Horario", "Llamadas", "Contestadas", "Hablado", "< 15 s", "≥ 1 min", "Interesados", "Reuniones", "Ventas", "Sin resultado", "Sin ficha"];

/** Lo que hizo un agente cada día. Solo administradores (lo exigen el layout y el proxy); el audio y el texto, solo superadmins. */
export default function ControlDiarioPage() {
  const [agentes, setAgentes] = useState<AgenteComercial[] | null>(null);
  const [agente, setAgente] = useState("");
  const [desde, setDesde] = useState(() => haceDias(13));
  const [hasta, setHasta] = useState(() => hoyMadrid());
  const [respuesta, setRespuesta] = useState<{ clave: string; dias: Dia[]; error: string | null } | null>(null);
  const [abierto, setAbierto] = useState("");
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ agentes: AgenteComercial[] }>("agentes")
      .then((d) => { if (!vivo) return; setAgentes(d.agentes); setAgente((a) => a || d.agentes[0]?.email || ""); })
      .catch(() => { if (vivo) setAgentes([]); });
    return () => { vivo = false; };
  }, []);

  const clave = `${agente}|${desde}|${hasta}`;
  useEffect(() => {
    if (!agente) return;
    let vivo = true;
    const pedir = () => apiComercial<{ dias: Dia[] }>("diario", { params: { agente, desde, hasta } })
      .then((d) => { if (vivo) setRespuesta({ clave: `${agente}|${desde}|${hasta}`, dias: d.dias, error: null }); })
      .catch((e) => { if (vivo) setRespuesta({ clave: `${agente}|${desde}|${hasta}`, dias: [], error: e instanceof Error ? e.message : "No se pudo cargar" }); });
    void pedir();
    const t = setInterval(pedir, 60000); // se actualiza sola cada minuto
    return () => { vivo = false; clearInterval(t); };
  }, [agente, desde, hasta]);

  const cargando = !!agente && respuesta?.clave !== clave;
  const dias = !cargando && respuesta ? respuesta.dias : [];
  const suma = (k: keyof Dia) => dias.reduce((t, d) => t + Number(d[k] || 0), 0);

  async function exportar() {
    setExportando(true);
    try {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const celdas = (v: (string | number)[]) => v.map((x) => (x === "" ? null : { value: x }));
      const datos = [
        COLUMNAS.map((v) => ({ value: v, fontWeight: "bold" as const })),
        ...dias.map((d) => celdas([d.dia, hora(d.primera), hora(d.ultima), d.llamadas, d.contestadas, tiempoHablado(d.segundos), d.cortas, d.largas, d.interesados, d.reuniones, d.ventas, d.sin_resultado, d.sin_ficha])),
      ];
      await writeExcelFile(datos as never, { columns: COLUMNAS.map((_, i) => ({ width: i === 0 ? 12 : 15 })) }).toFile(`control-diario-${agente.split("@")[0]}-${desde}-a-${hasta}.xlsx`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo exportar");
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Control diario</h1>
          <p className="text-sm text-muted-foreground">Qué hizo cada día el agente. Solo lo ven los administradores. Pulsa un día para ver sus llamadas.</p>
        </div>
        <Button variant="outline" className="gap-1.5" disabled={exportando || dias.length === 0} onClick={() => void exportar()}>
          <DocumentDownload className="size-4" /> {exportando ? "Exportando…" : "Descargar Excel"}
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <div>
          <label htmlFor="cdAgente" className="mb-1 block text-xs text-muted-foreground">Agente</label>
          <select id="cdAgente" className="h-9 w-60 rounded-md border bg-background px-2 text-sm" value={agente} onChange={(e) => { setAgente(e.target.value); setAbierto(""); }}>
            {(agentes ?? []).map((a) => <option key={a.email} value={a.email}>{a.nombre || a.email}</option>)}
          </select>
        </div>
        <div><label htmlFor="cdDesde" className="mb-1 block text-xs text-muted-foreground">Desde</label><Input id="cdDesde" type="date" className="w-40" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
        <div><label htmlFor="cdHasta" className="mb-1 block text-xs text-muted-foreground">Hasta</label><Input id="cdHasta" type="date" className="w-40" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
        <Button variant="ghost" size="sm" className="h-9" onClick={() => { setDesde(hoyMadrid()); setHasta(hoyMadrid()); }}>Solo hoy</Button>
      </div>

      {respuesta?.error && !cargando && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{respuesta.error}</div>}
      {agentes !== null && agentes.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No hay agentes dados de alta.</p>}

      {dias.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { t: "Llamadas", v: suma("llamadas"), n: `${suma("contestadas")} contestadas` },
            { t: "Tiempo hablado", v: tiempoHablado(suma("segundos")), n: `${suma("largas")} de 1 min o más` },
            { t: "Sin resultado anotado", v: suma("sin_resultado"), n: suma("sin_resultado") > 0 ? "falta anotarlas" : "todo anotado", aviso: suma("sin_resultado") > 0 },
            { t: "Interesados / reuniones", v: `${suma("interesados")} / ${suma("reuniones")}`, n: `${suma("ventas")} ventas` },
          ].map((k) => (
            <div key={k.t} className="rounded-xl border bg-card px-3.5 py-2.5 shadow-sm">
              <div className="text-xs text-muted-foreground">{k.t}</div>
              <div className={cn("text-2xl font-semibold tabular-nums", k.aviso && "text-amber-700 dark:text-amber-400")}>{k.v}</div>
              <div className="text-xs text-muted-foreground">{k.n}</div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>{COLUMNAS_PANTALLA.map((c, i) => <TableHead key={c} className={cn("whitespace-nowrap px-2 text-xs", i > 0 && "text-right")}>{c}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {cargando && Array.from({ length: 4 }).map((_, i) => <TableRow key={i}>{COLUMNAS_PANTALLA.map((c) => <TableCell key={c}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)}
            {!cargando && agente && dias.length === 0 && <TableRow><TableCell colSpan={COLUMNAS_PANTALLA.length} className="py-10 text-center text-muted-foreground">No hay actividad registrada en esas fechas.</TableCell></TableRow>}
            {dias.map((d) => (
              <Fragment key={d.dia}>
                <TableRow className="cursor-pointer hover:bg-muted/40" onClick={() => setAbierto((a) => (a === d.dia ? "" : d.dia))}>
                  <TableCell className="whitespace-nowrap text-sm font-medium">
                    <button type="button" aria-expanded={abierto === d.dia} className="flex items-center gap-1.5">
                      <ArrowDown2 className={cn("size-3.5 transition-transform", abierto !== d.dia && "-rotate-90")} /> {diaLargo(d.dia)}
                    </button>
                  </TableCell>
                  {[`${hora(d.primera)}–${hora(d.ultima)}`, d.llamadas, d.contestadas, tiempoHablado(d.segundos), d.cortas, d.largas, d.interesados, d.reuniones, d.ventas].map((v, i) => (
                    <TableCell key={i} className="whitespace-nowrap px-2 text-right text-sm tabular-nums">{v}</TableCell>
                  ))}
                  <TableCell className={cn("px-2 text-right text-sm tabular-nums", d.sin_resultado > 0 && "font-semibold text-amber-700 dark:text-amber-400")}>{d.sin_resultado}</TableCell>
                  <TableCell className="px-2 text-right text-sm tabular-nums">{d.sin_ficha}</TableCell>
                </TableRow>
                {abierto === d.dia && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={COLUMNAS_PANTALLA.length} className="bg-muted/20 p-3"><LlamadasDelDia agente={agente} dia={d.dia} /></TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
            {dias.length > 1 && (
              <TableRow className="border-t-2 font-semibold hover:bg-transparent">
                <TableCell className="px-2 text-sm">Total</TableCell><TableCell />
                {[suma("llamadas"), suma("contestadas"), tiempoHablado(suma("segundos")), suma("cortas"), suma("largas"), suma("interesados"), suma("reuniones"), suma("ventas"), suma("sin_resultado"), suma("sin_ficha")].map((v, i) => (
                  <TableCell key={i} className="px-2 text-right text-sm tabular-nums">{v}</TableCell>
                ))}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">Son llamadas y gestiones registradas en el panel; no mide el resto del uso del ordenador. «Contestada» puede ser un buzón de voz. «Sin ficha»: número marcado a mano que no coincide con ningún contacto.</p>
    </div>
  );
}

function LlamadasDelDia({ agente, dia }: { agente: string; dia: string }) {
  const [lista, setLista] = useState<LlamadaHistorial[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [escuchando, setEscuchando] = useState<string>("");
  const superadmin = useEsSuperadmin();

  useEffect(() => {
    let vivo = true;
    (async () => {
      const filas: LlamadaHistorial[] = [];
      let total = 0;
      do {
        const d = await apiComercial<{ total: number; llamadas: LlamadaHistorial[] }>("historial", { params: { agente, desde: dia, hasta: dia, limit: 100, offset: filas.length } });
        total = d.total;
        filas.push(...d.llamadas);
        if (!d.llamadas.length) break;
      } while (filas.length < total && filas.length < 500);
      if (vivo) setLista(filas);
    })().catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, [agente, dia]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!lista) return <Skeleton className="h-16 w-full" />;
  if (!lista.length) return <p className="text-sm text-muted-foreground">Ese día no hay llamadas, solo gestiones anotadas.</p>;
  return (
    <ul className="space-y-1.5 whitespace-normal">
      {lista.map((l) => (
        <li key={l.id} className="rounded-lg border bg-card px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {superadmin && (
              <Button variant={escuchando === String(l.id) ? "default" : "outline"} size="sm" className="h-7 w-32 shrink-0 text-xs" aria-expanded={escuchando === String(l.id)} onClick={() => setEscuchando((x) => (x === String(l.id) ? "" : String(l.id)))}>
                {escuchando === String(l.id) ? "Cerrar" : "Escuchar y leer"}
              </Button>
            )}
            <span className="w-12 shrink-0 font-medium tabular-nums">{hora(l.inicio)}</span>
            <span className="min-w-0 flex-1 basis-56">{l.empresa || <span className="text-muted-foreground">Sin ficha</span>} <span className="text-muted-foreground tabular-nums">· {l.telefono}</span></span>
            <span className="text-muted-foreground">{ETIQUETA_LLAMADA[l.estado] || l.estado}{l.duracion_seg ? ` · ${duracionCorta(l.duracion_seg)}` : ""}</span>
            {l.resultado
              ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{ETIQUETA_RESULTADO[l.resultado] || l.resultado}</span>
              : <span className="text-xs text-amber-700 dark:text-amber-400">Sin resultado</span>}
          </div>
          {l.nota && <p className="mt-1 text-muted-foreground">{l.nota}</p>}
          {superadmin && escuchando === String(l.id) && <div className="mt-2 max-w-3xl border-t pt-2"><DetalleLlamadaContenido id={String(l.id)} /></div>}
        </li>
      ))}
    </ul>
  );
}

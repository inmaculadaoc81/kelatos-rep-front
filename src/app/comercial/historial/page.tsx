"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft2, ArrowRight2, Call, Clock, DocumentDownload, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiComercial, duracionCorta, ETIQUETA_LLAMADA, ETIQUETA_RESULTADO, fechaHoraCorta, type LlamadaHistorial } from "@/lib/comercial";
import { useSoftphone, type ResumenFinLlamada } from "../../(app)/softphone";
import { useComercial } from "../contexto";
import { NuevoContactoDialog } from "../contactos/nuevo-contacto-dialog";
import { FichaDialog, ResultadoDialog, SelectorAgente } from "../componentes";
import { DetalleLlamadaContenido } from "../../(app)/llamadas/detalle-llamada";

const POR_PAGINA = 30;
const MAX_EXPORTAR = 5000;

const CLASE_SELECT = "h-9 rounded-md border bg-background px-2 text-sm";

/** Celda de CSV: entre comillas y sin que Excel la interprete como fórmula. */
const celda = (v: unknown) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};

/** Mis llamadas: todas las del panel (también las colgadas antes de que contestaran). No hay transcripción ni audio: eso es solo de la dirección. */
export default function HistorialPage() {
  const { admin, email } = useComercial();
  const softphone = useSoftphone();
  const [agente, setAgente] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [llamada, setLlamada] = useState("");
  const [resultado, setResultado] = useState("");
  const [buscar, setBuscar] = useState("");
  const [zona, setZona] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{ total: number; llamadas: LlamadaHistorial[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<{ id: string; contacto: string | null } | null>(null);
  const [anotando, setAnotando] = useState<{ id: string; empresa: string; telefono: string; llamadaId: string | null; contestada: boolean } | null>(null);
  const [exportando, setExportando] = useState(false);
  // Número marcado a mano que contestaron: para anotar el resultado primero hay que darlo de alta como contacto.
  const [altaManual, setAltaManual] = useState<{ telefono: string; llamadaId: string; contestada: boolean } | null>(null);
  // Si dos cargas se cruzan, solo vale la última.
  const turno = useRef(0);

  const filtros = useCallback(
    () => ({ agente: admin ? agente : email, desde, hasta, llamada, resultado, q: buscar.trim(), zona }),
    [admin, agente, email, desde, hasta, llamada, resultado, buscar, zona]
  );

  const cargar = useCallback(async (pag: number) => {
    const mio = ++turno.current;
    setCargando(true); setError(null);
    try {
      const d = await apiComercial<{ total: number; llamadas: LlamadaHistorial[] }>("historial", { params: { ...filtros(), limit: POR_PAGINA, offset: (pag - 1) * POR_PAGINA } });
      if (turno.current === mio) setDatos(d);
    } catch (e) {
      if (turno.current === mio) setError(e instanceof Error ? e.message : "No se pudo cargar");
    } finally {
      if (turno.current === mio) setCargando(false);
    }
  }, [filtros]);

  useEffect(() => {
    const t = setTimeout(() => { setPagina(1); void cargar(1); }, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  // Al colgar cualquier llamada (también las marcadas desde la barra de arriba) la lista se actualiza sola.
  const estabaOcupado = useRef(false);
  useEffect(() => {
    if (estabaOcupado.current && !softphone.ocupado) {
      estabaOcupado.current = false;
      const t = setTimeout(() => { setPagina(1); void cargar(1); }, 600);
      return () => clearTimeout(t);
    }
    estabaOcupado.current = softphone.ocupado;
  }, [softphone.ocupado, cargar]);

  function volverALlamar(l: LlamadaHistorial) {
    if (!l.telefono) return;
    if (!l.contacto_id) {
      void softphone.llamar({ telefono: l.telefono, nombre: l.telefono, comercial: true });
      return;
    }
    const id = l.contacto_id;
    const empresa = l.empresa || l.telefono;
    const telefono = l.telefono;
    void softphone.llamar({
      telefono, nombre: empresa, contactoId: Number(id),
      alTerminar: (fin: ResumenFinLlamada) => setAnotando({ id, empresa, telefono, llamadaId: fin.llamadaId, contestada: fin.contestada }),
    });
  }

  async function exportar() {
    setExportando(true);
    try {
      const filas: LlamadaHistorial[] = [];
      let total = 0;
      do {
        const d = await apiComercial<{ total: number; llamadas: LlamadaHistorial[] }>("historial", { params: { ...filtros(), limit: 100, offset: filas.length } });
        total = d.total;
        filas.push(...d.llamadas);
        if (!d.llamadas.length) break;
      } while (filas.length < total && filas.length < MAX_EXPORTAR);
      const lineas = [["Fecha", "Agente", "Empresa", "Contacto", "Teléfono", "Duración (s)", "Llamada", "Resultado", "Nota"]].concat(
        filas.map((l) => [fechaHoraCorta(l.inicio), l.agente, l.empresa || "", l.contacto || "", l.telefono || "", String(l.duracion_seg ?? 0), ETIQUETA_LLAMADA[l.estado] || l.estado, l.resultado ? ETIQUETA_RESULTADO[l.resultado] || l.resultado : "", l.nota || ""])
      );
      const url = URL.createObjectURL(new Blob(["﻿" + lineas.map((f) => f.map(celda).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = "llamadas-comercial.csv"; a.click();
      URL.revokeObjectURL(url);
      if (total > filas.length) toast.warning(`Se han exportado las ${filas.length} más recientes de ${total}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo exportar");
    } finally {
      setExportando(false);
    }
  }

  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const irA = (p: number) => { setPagina(p); void cargar(p); };
  const columnas = admin ? 9 : 8;
  const hayFiltros = !!(desde || hasta || llamada || resultado || buscar || zona);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{admin ? "Llamadas de los agentes" : "Mis llamadas"}</h1>
          <p className="text-sm text-muted-foreground">Todas las llamadas del panel, también las colgadas antes de que contestaran. Pulsa una fila para ver la ficha de la empresa.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => void cargar(pagina)} title="Actualizar" aria-label="Actualizar">
            <Refresh2 className={`size-4 ${cargando ? "animate-spin" : ""}`} />
          </Button>
          {admin && (
            <Button variant="outline" className="gap-1.5" disabled={exportando || total === 0} onClick={exportar}>
              <DocumentDownload className="size-4" /> {exportando ? "Exportando…" : "Exportar"}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <SelectorAgente valor={agente} onCambio={setAgente} />
        <div>
          <label htmlFor="hBuscar" className="mb-1 block text-xs text-muted-foreground">Buscar</label>
          <Input id="hBuscar" className="w-52" placeholder="Empresa o teléfono" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>
        <div>
          <label htmlFor="hZona" className="mb-1 block text-xs text-muted-foreground">Zona</label>
          <select id="hZona" className={CLASE_SELECT} value={zona} onChange={(e) => setZona(e.target.value)}>
            <option value="">Todas</option>
            <option value="latam">LATAM</option>
            <option value="espana">España</option>
            <option value="otros">Otros países</option>
          </select>
        </div>
        <div>
          <label htmlFor="hLlamada" className="mb-1 block text-xs text-muted-foreground">Cómo acabó</label>
          <select id="hLlamada" className={CLASE_SELECT} value={llamada} onChange={(e) => setLlamada(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(ETIQUETA_LLAMADA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="hResultado" className="mb-1 block text-xs text-muted-foreground">Resultado anotado</label>
          <select id="hResultado" className={CLASE_SELECT} value={resultado} onChange={(e) => setResultado(e.target.value)}>
            <option value="">Todos</option>
            <option value="sin_registrar">Sin registrar</option>
            {Object.entries(ETIQUETA_RESULTADO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="hDesde" className="mb-1 block text-xs text-muted-foreground">Desde</label>
          <Input id="hDesde" type="date" className="w-40" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label htmlFor="hHasta" className="mb-1 block text-xs text-muted-foreground">Hasta</label>
          <Input id="hHasta" type="date" className="w-40" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        {hayFiltros && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => { setDesde(""); setHasta(""); setLlamada(""); setResultado(""); setBuscar(""); setZona(""); }}>Quitar filtros</Button>}
        {datos && <span className="ml-auto inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">{total === 1 ? "1 llamada" : `${total.toLocaleString("es-ES")} llamadas`}</span>}
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}

      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">Fecha / hora</TableHead>
              {admin && <TableHead>Agente</TableHead>}
              <TableHead>Empresa</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead className="whitespace-nowrap">Duración</TableHead>
              <TableHead>Cómo acabó</TableHead>
              <TableHead>Resultado</TableHead>
              <TableHead>Nota</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && !datos && Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>{Array.from({ length: columnas }).map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
            ))}
            {datos && datos.llamadas.length === 0 && (
              <TableRow><TableCell colSpan={columnas} className="py-10 text-center text-muted-foreground">{hayFiltros || agente ? "Ninguna llamada coincide con estos filtros." : "Todavía no hay llamadas registradas."}</TableCell></TableRow>
            )}
            {datos?.llamadas.map((l) => (
              <TableRow key={l.id} className={admin || l.contacto_id ? "cursor-pointer hover:bg-muted/40" : ""} onClick={() => { if (admin) setDetalle({ id: l.id, contacto: l.contacto_id || null }); else if (l.contacto_id) setFicha(l.contacto_id); }}>
                <TableCell className="whitespace-nowrap text-sm tabular-nums">{fechaHoraCorta(l.inicio)}</TableCell>
                {admin && <TableCell className="text-sm">{l.agente}</TableCell>}
                <TableCell className="text-sm font-medium">
                  {l.empresa || <span className="font-normal text-muted-foreground">Número marcado a mano</span>}
                  {l.contacto && <div className="text-xs font-normal text-muted-foreground">{l.contacto}</div>}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm tabular-nums">{l.telefono || "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-sm"><span className="inline-flex items-center gap-1"><Clock className="size-3.5 text-muted-foreground" />{duracionCorta(l.duracion_seg)}</span></TableCell>
                <TableCell className="text-sm">{ETIQUETA_LLAMADA[l.estado] || l.estado}</TableCell>
                <TableCell className="text-sm">
                  {l.resultado ? ETIQUETA_RESULTADO[l.resultado] || l.resultado : l.contacto_id ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-amber-700 dark:text-amber-400"
                      onClick={(e) => { e.stopPropagation(); setAnotando({ id: l.contacto_id!, empresa: l.empresa || "", telefono: l.telefono || "", llamadaId: l.id, contestada: l.estado === "contestada" }); }}
                    >
                      Registrar resultado
                    </Button>
                  ) : l.telefono ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-amber-700 dark:text-amber-400"
                      onClick={(e) => { e.stopPropagation(); setAltaManual({ telefono: l.telefono!, llamadaId: l.id, contestada: l.estado === "contestada" }); }}
                    >
                      {l.estado === "contestada" ? "Registrar resultado" : "Añadir empresa"}
                    </Button>
                  ) : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="max-w-xs text-sm text-muted-foreground"><span className="line-clamp-2">{l.nota || "—"}</span></TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={!softphone.disponible || softphone.ocupado || !l.telefono} onClick={(e) => { e.stopPropagation(); volverALlamar(l); }}>
                    <Call className="size-3.5" /> Llamar
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {datos && paginas > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="icon" disabled={pagina <= 1} onClick={() => irA(pagina - 1)} aria-label="Página anterior"><ArrowLeft2 className="size-4" /></Button>
          <span className="text-sm text-muted-foreground">Página {pagina} de {paginas}</span>
          <Button variant="outline" size="icon" disabled={pagina >= paginas} onClick={() => irA(pagina + 1)} aria-label="Página siguiente"><ArrowRight2 className="size-4" /></Button>
        </div>
      )}

      {altaManual && (
        <NuevoContactoDialog
          telefonoInicial={altaManual.telefono}
          onCerrar={() => setAltaManual(null)}
          onCreado={(id, empresa) => { const a = altaManual; setAltaManual(null); setAnotando({ id, empresa, telefono: a.telefono, llamadaId: a.llamadaId, contestada: a.contestada }); void cargar(pagina); }}
        />
      )}
      {detalle && (
        <Dialog open onOpenChange={(o) => { if (!o) setDetalle(null); }}>
          <DialogContent className="max-h-[90vh] gap-4 overflow-y-auto sm:max-w-2xl">
            <DialogTitle className="flex items-center gap-2"><Call className="size-5 text-primary" /> Detalle de la llamada</DialogTitle>
            <DialogDescription className="sr-only">Grabación, resumen y transcripción de la llamada</DialogDescription>
            <DetalleLlamadaContenido key={detalle.id} id={detalle.id} />
            {detalle.contacto && <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => { const c = detalle.contacto!; setDetalle(null); setFicha(c); }}>Ver ficha de la empresa</Button></div>}
          </DialogContent>
        </Dialog>
      )}
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar(pagina)} />}
      {anotando && (
        <ResultadoDialog
          contacto={{ id: anotando.id, empresa: anotando.empresa, telefono: anotando.telefono }}
          llamadaId={anotando.llamadaId}
          contestada={anotando.contestada}
          onCerrar={() => setAnotando(null)}
          onGuardado={() => { setAnotando(null); void cargar(pagina); }}
        />
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Star1, Refresh2, SearchNormal1, Like1, Dislike, Warning2, Message, ArrowLeft2, ArrowRight2, DocumentText } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  ETIQUETA_RESPUESTA, ETIQUETA_VEREDICTO, FilaResena, ReporteResenas, ReporteValoraciones, RespuestaEncuesta, TEXTO_PREGUNTA_ENCUESTA, Valoracion, VeredictoEncuesta,
} from "@/lib/resenas";
import { PestanaProximosEnvios } from "./proximos-envios";
import { PestanaGoogle } from "./google";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const POR_PAGINA = 15;
type Pestana = "respuestas" | "malas" | "proximos" | "formulario" | "google";

const COLOR_RESPUESTA: Record<RespuestaEncuesta, string> = {
  muy_bueno: "bg-green-500/10 text-green-700 dark:text-green-400",
  bueno: "bg-lime-500/10 text-lime-700 dark:text-lime-400",
  malo: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
  muy_malo: "bg-red-500/10 text-red-700 dark:text-red-400",
};

const COLOR_VEREDICTO: Record<VeredictoEncuesta, string> = {
  positiva: "bg-green-500/10 text-green-700 dark:text-green-400",
  negativa: "bg-red-500/10 text-red-700 dark:text-red-400",
  incompleta: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

function fechaHora(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
}

function Respuesta({ valor }: { valor: RespuestaEncuesta | null }) {
  if (!valor) return <span className="text-xs text-muted-foreground">—</span>;
  return <span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", COLOR_RESPUESTA[valor])}>{ETIQUETA_RESPUESTA[valor]}</span>;
}

function Fila({ f }: { f: FilaResena }) {
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm">{fechaHora(f.ultima)}</TableCell>
      <TableCell className="max-w-48 truncate text-sm font-medium" title={f.cliente_nombre || undefined}>{f.cliente_nombre || "—"}</TableCell>
      <TableCell className="whitespace-nowrap text-sm">{f.telefono || "—"}</TableCell>
      <TableCell className="text-sm">{f.servicio || "—"}</TableCell>
      <TableCell className="whitespace-nowrap text-sm">{f.id_registro || "—"}</TableCell>
      <TableCell><Respuesta valor={f.p1} /></TableCell>
      <TableCell><Respuesta valor={f.p2} /></TableCell>
      <TableCell>
        <span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", COLOR_VEREDICTO[f.veredicto])}>{ETIQUETA_VEREDICTO[f.veredicto]}</span>
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm capitalize">{f.destino || "—"}</TableCell>
      <TableCell>
        {f.formulario ? (
          <span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", f.formulario === "respondido" ? "bg-green-500/10 text-green-700 dark:text-green-400" : f.formulario === "enlace_enviado" ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300")}>
            {f.formulario === "respondido" ? "Respondido" : f.formulario === "enlace_enviado" ? "Enlace enviado" : "Caducado"}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  );
}

function TarjetaValoracion({ v, motivos, onCambio }: { v: Valoracion; motivos: Record<string, string>; onCambio: () => void }) {
  const [guardando, setGuardando] = useState(false);
  async function alternar() {
    setGuardando(true);
    try {
      const res = await fetch(`/api/resenas/formularios/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ atendido: !v.atendido }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error || "Error desconocido");
      onCambio();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setGuardando(false);
    }
  }
  return (
    <div className={cn("rounded-lg border bg-card p-3", v.atendido && "opacity-70")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {v.cliente_nombre || "Cliente sin nombre"}
            <span className="ml-2 font-normal text-muted-foreground">{v.telefono || ""}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {fechaHora(v.usado_en)} · {v.servicio || "Servicio sin indicar"}{v.id_registro ? ` · resguardo ${v.id_registro}` : ""} · <span className="select-all">{v.email}</span>{v.email_verificado && <span className="ml-1.5 inline-flex rounded bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-700 dark:text-green-400">verificado con Google</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant={v.atendido ? "outline" : "default"} className="h-7" disabled={guardando} onClick={alternar}>
            {v.atendido ? "Reabrir" : "Marcar atendida"}
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Respuesta valor={v.p1} />
        <Respuesta valor={v.p2} />
        {v.motivos.map((m) => (
          <span key={m} className="rounded-md bg-muted px-2 py-0.5 text-xs">{motivos[m] || m}</span>
        ))}
      </div>
      {v.comentario && <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/40 px-3 py-2 text-sm">{v.comentario}</p>}
      {v.atendido && v.atendido_por && <p className="mt-1.5 text-xs text-muted-foreground">Atendida por {v.atendido_por}{v.atendido_en ? ` · ${fechaHora(v.atendido_en)}` : ""}</p>}
    </div>
  );
}

function PestanaFormulario() {
  const [datos, setDatos] = useState<ReporteValoraciones | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const p = new URLSearchParams({ limit: "50" });
      if (soloPendientes) p.set("atendido", "false");
      if (busquedaAplicada.trim()) p.set("q", busquedaAplicada.trim());
      const res = await fetch(`/api/resenas/formularios?${p.toString()}`, { cache: "no-store" });
      const d = (await res.json()) as ReporteValoraciones & { error?: string };
      if (!d.ok) throw new Error(d.error || "Error desconocido");
      setDatos(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }, [soloPendientes, busquedaAplicada]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const mapaMotivos = Object.fromEntries((datos?.motivos ?? []).map((m) => [m.id, m.etiqueta]));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <SearchNormal1 className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar cliente, correo o comentario…" className="h-8 pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-sm">
          <input type="checkbox" className="size-4" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} /> Solo pendientes
        </label>
        <span className="ml-auto text-xs text-muted-foreground">
          {datos ? `${datos.total} recibida${datos.total === 1 ? "" : "s"} · ${datos.pendientes} pendiente${datos.pendientes === 1 ? "" : "s"} · ${datos.enlacesSinUsar} enlace${datos.enlacesSinUsar === 1 ? "" : "s"} sin usar` : ""}
        </span>
        <Button variant="outline" size="icon" className="size-8" onClick={() => cargar()} title="Actualizar">
          <Refresh2 className={cn("size-4", cargando && "animate-spin")} />
        </Button>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">Error al cargar: {error}</div>}
      {cargando && !datos && <Skeleton className="h-28 w-full" />}

      {datos && datos.filas.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-12 text-center">
          <DocumentText className="size-8 text-amber-500 dark:text-yellow-400" />
          <p className="text-sm font-medium">Todavía no hay valoraciones</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cuando un cliente puntúe mal y complete el formulario que recibe por WhatsApp, aparecerá aquí con su reseña. Cada enlace es de un solo uso y cada correo solo puede enviar una vez.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {datos?.filas.map((v) => <TarjetaValoracion key={v.id} v={v} motivos={mapaMotivos} onCambio={cargar} />)}
      </div>
    </div>
  );
}

export default function ReporteResenasPage() {
  const [datos, setDatos] = useState<ReporteResenas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<Pestana>("respuestas");
  const [preguntaAbierta, setPreguntaAbierta] = useState<1 | 2 | null>(null);
  const [recargaProximos, setRecargaProximos] = useState(0);
  const [veredicto, setVeredicto] = useState<"" | VeredictoEncuesta>("");
  const [servicio, setServicio] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [pagina, setPagina] = useState(1);
  const consulta = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const veredictoEfectivo: "" | VeredictoEncuesta = pestana === "malas" ? "negativa" : veredicto;

  useEffect(() => {
    setPagina(1);
  }, [veredictoEfectivo, servicio, desde, hasta, busquedaAplicada, pestana]);

  const cargar = useCallback(async () => {
    const id = ++consulta.current;
    setCargando(true);
    setError(null);
    try {
      const p = new URLSearchParams({ limit: String(POR_PAGINA), offset: String((pagina - 1) * POR_PAGINA) });
      if (veredictoEfectivo) p.set("veredicto", veredictoEfectivo);
      if (servicio) p.set("servicio", servicio);
      if (desde) p.set("desde", desde);
      if (hasta) p.set("hasta", hasta);
      if (busquedaAplicada.trim()) p.set("q", busquedaAplicada.trim());
      const res = await fetch(`/api/resenas?${p.toString()}`, { cache: "no-store" });
      const data = (await res.json()) as ReporteResenas & { error?: string };
      if (id !== consulta.current) return;
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setDatos(data);
    } catch (e) {
      if (id === consulta.current) setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      if (id === consulta.current) setCargando(false);
    }
  }, [pagina, veredictoEfectivo, servicio, desde, hasta, busquedaAplicada]);

  useEffect(() => {
    if (pestana !== "formulario" && pestana !== "proximos" && pestana !== "google") cargar();
  }, [cargar, pestana]);

  const total = datos?.totalLista ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pctPositivas = datos && datos.total > 0 ? Math.round((datos.positivas / datos.total) * 100) : 0;
  const pctPregunta = (positivas: number, negativas: number) => {
    const respondidas = positivas + negativas;
    return respondidas > 0 ? Math.round((positivas / respondidas) * 100) : 0;
  };
  const hayFiltros = !!(veredicto || servicio || desde || hasta || busquedaAplicada);

  const kpi = (titulo: string, valor: string, sub: string, icono: React.ReactNode, color: string, activo?: boolean, onClick?: () => void) => (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      aria-pressed={activo}
      className={cn("flex items-center gap-2.5 rounded-lg border bg-card p-2.5 text-left transition-colors", onClick ? "hover:bg-muted/40" : "cursor-default", activo && "ring-2 ring-primary/50")}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", color)}>{icono}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-muted-foreground">{titulo}</span>
        <span className="block text-lg leading-tight font-semibold tabular-nums">{cargando && !datos ? "…" : valor}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{sub}</span>
      </span>
    </button>
  );

  return (
    <div className="space-y-3 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Star1 className="size-6 shrink-0 text-amber-500 dark:text-yellow-400" />
          <div>
            <h1 className="text-lg leading-tight font-semibold">Reporte de reseñas</h1>
            <p className="text-sm text-muted-foreground">Lo que responden los clientes en la encuesta de WhatsApp, las reseñas malas y el formulario de satisfacción</p>
          </div>
        </div>
        <Button variant="outline" size="icon" className="size-8" onClick={() => (pestana === "proximos" || pestana === "google" ? setRecargaProximos((n) => n + 1) : cargar())} title="Actualizar" disabled={pestana === "formulario"}>
          <Refresh2 className={cn("size-4", cargando && "animate-spin")} />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {kpi("Encuestas respondidas", String(datos?.total ?? 0), "conversaciones con respuesta", <Message className="size-4" />, "bg-sky-500/10 text-sky-600 dark:text-sky-400", pestana === "respuestas" && !veredicto, () => { setPestana("respuestas"); setVeredicto(""); })}
        {kpi("Positivas", String(datos?.positivas ?? 0), `${pctPositivas}% del total`, <Like1 className="size-4" />, "bg-green-500/10 text-green-600 dark:text-green-400", pestana === "respuestas" && veredicto === "positiva", () => { setPestana("respuestas"); setVeredicto(veredicto === "positiva" ? "" : "positiva"); })}
        {kpi("Reseñas malas", String(datos?.negativas ?? 0), "alguna respuesta mala o muy mala", <Dislike className="size-4" />, "bg-red-500/10 text-red-600 dark:text-red-400", pestana === "malas", () => { setPestana("malas"); setVeredicto(""); })}
        {kpi("Sin terminar", String(datos?.incompletas ?? 0), "falta alguna respuesta", <Warning2 className="size-4" />, "bg-amber-500/10 text-amber-600 dark:text-amber-400", pestana === "respuestas" && veredicto === "incompleta", () => { setPestana("respuestas"); setVeredicto(veredicto === "incompleta" ? "" : "incompleta"); })}
      </div>

      {/* Desglose por pregunta — P1 y P2 son preguntas distintas (atención
          recibida / resultado del servicio), así que además del veredicto
          combinado de arriba interesa ver cuánta gente está conforme con
          CADA una por separado. Solo informativas (no filtran la tabla).
          Petición del usuario, 2026-10-12. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {kpi(
          "Pregunta 1 — " + TEXTO_PREGUNTA_ENCUESTA[1],
          `${pctPregunta(datos?.p1Positivas ?? 0, datos?.p1Negativas ?? 0)}% positiva`,
          `${datos?.p1Positivas ?? 0} buena/muy buena · ${datos?.p1Negativas ?? 0} mala/muy mala`,
          <Like1 className="size-4" />,
          "bg-sky-500/10 text-sky-600 dark:text-sky-400"
        )}
        {kpi(
          "Pregunta 2 — " + TEXTO_PREGUNTA_ENCUESTA[2],
          `${pctPregunta(datos?.p2Positivas ?? 0, datos?.p2Negativas ?? 0)}% positiva`,
          `${datos?.p2Positivas ?? 0} buena/muy buena · ${datos?.p2Negativas ?? 0} mala/muy mala`,
          <Like1 className="size-4" />,
          "bg-violet-500/10 text-violet-600 dark:text-violet-400"
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b" role="tablist">
        {([["respuestas", "Respuestas de la encuesta"], ["malas", `Reseñas malas${datos ? ` (${datos.negativas})` : ""}`], ["proximos", "Próximos envíos"], ["google", "Reseñas en Google"], ["formulario", "Formulario de satisfacción"]] as const).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={pestana === k}
            onClick={() => { setPestana(k); if (k !== "respuestas") setVeredicto(""); }}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm", pestana === k ? "border-amber-500 font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t}
          </button>
        ))}
      </div>

      {pestana !== "formulario" && pestana !== "proximos" && pestana !== "google" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full max-w-xs">
              <SearchNormal1 className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar cliente, teléfono o resguardo…" className="h-8 pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <Select value={servicio || "todos"} onValueChange={(v) => setServicio(!v || v === "todos" ? "" : v)}>
              <SelectTrigger className="h-8 w-52"><SelectValue>{(v: string) => (v === "todos" ? "Todos los servicios" : v)}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los servicios</SelectItem>
                {(datos?.servicios ?? []).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Desde <Input type="date" className="h-8 w-36" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Hasta <Input type="date" className="h-8 w-36" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </label>
            {hayFiltros && (
              <Button variant="ghost" size="sm" className="h-8" onClick={() => { setVeredicto(""); setServicio(""); setDesde(""); setHasta(""); setBusqueda(""); }}>
                Quitar filtros
              </Button>
            )}
          </div>

          {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">Error al cargar: {error}</div>}

          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Servicio</TableHead>
                  <TableHead>Resguardo</TableHead>
                  <TableHead>
                    <button type="button" className="underline-offset-2 hover:underline" title="Ver el texto de la pregunta" onClick={() => setPreguntaAbierta(1)}>
                      Pregunta 1
                    </button>
                  </TableHead>
                  <TableHead>
                    <button type="button" className="underline-offset-2 hover:underline" title="Ver el texto de la pregunta" onClick={() => setPreguntaAbierta(2)}>
                      Pregunta 2
                    </button>
                  </TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Destino</TableHead>
                  <TableHead>Formulario</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cargando &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>{Array.from({ length: 10 }).map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                  ))}
                {!cargando && (datos?.filas.length ?? 0) === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                      {pestana === "malas" && !hayFiltros ? "No hay reseñas malas todavía." : hayFiltros ? "Ninguna encuesta coincide con los filtros" : "Todavía no hay respuestas de la encuesta."}
                    </TableCell>
                  </TableRow>
                )}
                {!cargando && datos?.filas.map((f) => <Fila key={f.conversation_id} f={f} />)}
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-3 py-2">
              <span className="text-xs font-semibold text-muted-foreground">{total.toLocaleString("es-ES")} encuesta{total === 1 ? "" : "s"}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon-sm" disabled={pagina <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}><ArrowLeft2 className="size-3.5" /></Button>
                <span className="px-1 text-xs whitespace-nowrap text-muted-foreground">Página {pagina} de {totalPaginas}</span>
                <Button variant="outline" size="icon-sm" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}><ArrowRight2 className="size-3.5" /></Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Positiva: las dos respuestas son buenas o muy buenas (el cliente recibe el enlace de reseña). Mala reseña: alguna respuesta es mala o muy mala (recibe el formulario de satisfacción).
          </p>
        </>
      )}

      {pestana === "proximos" && <PestanaProximosEnvios recargar={recargaProximos} />}
      {pestana === "google" && <PestanaGoogle recargar={recargaProximos} />}
      {pestana === "formulario" && <PestanaFormulario />}

      <Dialog open={preguntaAbierta !== null} onOpenChange={(o) => !o && setPreguntaAbierta(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Pregunta {preguntaAbierta}</DialogTitle>
          <DialogDescription className="text-base text-foreground">
            {preguntaAbierta ? TEXTO_PREGUNTA_ENCUESTA[preguntaAbierta] : ""}
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </div>
  );
}

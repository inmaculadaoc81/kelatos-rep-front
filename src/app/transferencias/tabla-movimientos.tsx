"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { TickCircle, RotateLeft, ExportSquare, Refresh2, Clock, Money, Category2, SearchNormal1, CloseCircle, Link2, MinusCirlce, Building, Personalcard, DocumentText } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "./stat-card";
import { ConfirmarDialog } from "./confirmar-dialog";
import { ConciliarParDialog } from "./conciliar-par-dialog";
import { NuevaDevolucionDialog } from "./devoluciones/nueva-devolucion-dialog";
import { Trash } from "@/lib/icons";
import { EliminarRegistroDialog } from "@/components/eliminar-registro-dialog";
import { useEsSuperadmin } from "@/hooks/use-es-superadmin";

export interface Movimiento {
  id: number;
  fecha_registro: string;
  monto: string | null;
  moneda: string | null;
  tipo_operacion: string | null;
  fecha_valor: string | null;
  remitente: string | null;
  beneficiario: string | null;
  concepto: string | null;
  codigo_referencia_concepto: string | null;
  referencia: string | null;
  banco: string | null;
  confianza: string | null;
  origen: string | null;
  link_foto: string | null;
  estado: string;
  fecha_conciliacion: string | null;
  conciliado_por: string | null;
  par_conciliado: number | null;
  /** Código de la reparación (resguardo) cuando el comprobante se subió desde la propia reparación. */
  resguardo: string | null;
  /** Grupo de Telegram del que viene; vacío si se subió desde el dashboard. */
  chat_id: string | null;
  /** Devoluciones registradas desde esta transferencia. */
  devoluciones?: { id: number; estado: string; importe: string | number | null }[] | null;
  /** Facturas/tickets de la reparación (resguardo) a la que pertenece el comprobante. */
  facturas?: { tipo: string; numero: string; fecha: string | null }[] | null;
}

function fechaCorta(f: string | null) {
  const m = (f || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : f || "";
}

/** «Devuelta» (pendiente de pagar) o «Devuelta y pagada», según las devoluciones enlazadas; más el botón para registrar una. */
function DevolucionCelda({ m, onDevolver }: { m: Movimiento; onDevolver: (m: Movimiento) => void }) {
  const devs = m.devoluciones || [];
  const completadas = devs.filter((d) => d.estado === "Completada").length;
  return (
    <div className="flex flex-col items-start gap-1">
      {devs.length > 0 && (
        <a
          href="/transferencias/devoluciones"
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${completadas === devs.length ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}
          title={devs.map((d) => `Devolución #${d.id}: ${d.estado}`).join(" · ")}
        >
          {completadas === devs.length ? "Devuelta y pagada" : "Devuelta · pago pendiente"}
        </a>
      )}
      <Button size="sm" variant="outline" className="h-6 px-1.5 text-[11px]" onClick={() => onDevolver(m)} title="Registrar la devolución de esta transferencia">
        Devolver
      </Button>
    </div>
  );
}

/** Sin comprobante: si viene de Telegram es que se registró escribiendo los datos como TEXTO (sin adjuntar imagen ni PDF); se deja anotado para que no parezca que falta. */
function SinComprobante({ m }: { m: Movimiento }) {
  if (!m.chat_id) return <>-</>;
  return (
    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-muted-foreground" title="Registrada desde un mensaje de texto de Telegram: no se adjuntó imagen ni PDF, por eso no hay comprobante que ver.">
      Solo texto
    </span>
  );
}

function fmtMonto(m: string | null, moneda: string | null) {
  if (!m) return "-";
  return `${Number(m).toFixed(2)} ${moneda || "EUR"}`;
}

/** Código de la reparación a la que está asociado el comprobante (para poder emparejarlo con el voucher de la empresa) y por dónde se subió. */
function ResguardoCelda({ m }: { m: Movimiento }) {
  return (
    <div className="space-y-0.5">
      {m.resguardo ? (
        <span className="inline-flex rounded-md bg-sky-500/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-sky-800 dark:text-sky-300" title="Código de la reparación">{m.resguardo}</span>
      ) : (
        <span className="text-xs text-muted-foreground">-</span>
      )}
      <div className="text-[10px] text-muted-foreground">{m.chat_id ? "Subido por Telegram" : "Subido desde el dashboard"}</div>
    </div>
  );
}

/** Puerto fiel de "origenBadge" en renderTabla()/renderFilaConciliada() — mismo pill en Pendientes y Conciliadas. */
function OrigenBadge({ origen }: { origen: string | null }) {
  const esCliente = origen === "Cliente";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        esCliente ? "bg-violet-500/10 text-violet-700 dark:text-violet-400" : "bg-sky-500/10 text-sky-700 dark:text-sky-400"
      }`}
    >
      {esCliente ? <Personalcard className="size-3" /> : <Building className="size-3" />} {origen || "-"}
    </span>
  );
}

/** Puerto fiel de "montoDisplay" en renderTabla() — signo y color según Cliente (-, rojo) / Empresa (+, verde). */
function MontoConSigno({ origen, monto }: { origen: string | null; monto: string | null }) {
  const esCliente = origen === "Cliente";
  const valor = monto ? Number(monto).toFixed(2) : "0.00";
  return (
    <span className={`font-medium ${esCliente ? "text-destructive" : "text-emerald-600"}`}>
      {esCliente ? "-" : "+"}
      {valor} €
    </span>
  );
}

/** Separador de grupo en la tabla de Conciliadas (colSpan=10, mismas 10 columnas de FilaConciliada). */
/** Nº de conciliación de un par: el del ingreso del banco (el de origen «Empresa», el que sube Gisela por Telegram); si no hay, el menor de los dos. */
function BotonEliminar({ m, onEliminar }: { m: Movimiento; onEliminar: (m: Movimiento) => void }) {
  return (
    <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => onEliminar(m)} title={`Eliminar la transferencia #${m.id}`} aria-label={`Eliminar la transferencia #${m.id}`}>
      <Trash className="size-4" />
    </Button>
  );
}

function facturasDelPar(par: Movimiento[]) {
  const vistos = new Set<string>();
  const out: { tipo: string; numero: string; fecha: string | null }[] = [];
  for (const m of par) for (const f of m.facturas || []) if (!vistos.has(f.numero)) { vistos.add(f.numero); out.push(f); }
  return out;
}

function numeroConciliacion(par: Movimiento[]): number {
  const empresa = par.find((m) => m.origen === "Empresa");
  return empresa ? empresa.id : Math.min(...par.map((m) => m.id));
}

function FragmentoGrupo({
  etiqueta,
  icono: Icono,
  claseEtiqueta,
  numero,
  facturas,
  children,
}: {
  etiqueta: string;
  icono: typeof Link2;
  claseEtiqueta: string;
  /** Nº de conciliación del par: es el que se escribe al facturar una venta o un alquiler pagado por transferencia. */
  numero?: number;
  /** Facturas/tickets del resguardo asociado al par (si el comprobante se subió desde la reparación). */
  facturas?: { tipo: string; numero: string; fecha: string | null }[];
  children: React.ReactNode;
}) {
  return (
    <>
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={10} className="bg-muted/30 py-1.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${claseEtiqueta}`}>
            <Icono className="size-3.5" /> {etiqueta}
          </span>
          {numero !== undefined && (
            <span className="ml-2 inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs" title="Escribe este número al facturar una venta o un alquiler pagado por transferencia">
              Nº de conciliación: <strong className="font-mono text-sm">{numero}</strong>
            </span>
          )}
          {facturas && facturas.length > 0 && (
            <span className="ml-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-sky-500/30 bg-sky-500/5 px-2 py-0.5 text-xs" title="Documento de la reparación al que corresponde este pago">
              {facturas.map((f, i) => (
                <span key={i}>
                  {f.tipo}: <strong className="font-mono text-sm">{f.numero}</strong>
                  {f.fecha ? <span className="text-muted-foreground"> · {fechaCorta(f.fecha)}</span> : null}
                </span>
              ))}
            </span>
          )}
        </TableCell>
      </TableRow>
      {children}
    </>
  );
}

/**
 * Puerto fiel de renderFilaConciliada() del original: origen con color según
 * Cliente/Empresa, monto con signo (- Cliente / + Empresa), columna "Par"
 * mostrando la fecha de conciliación (no la del otro lado del par — así se
 * llama en el original pese al nombre, verificado contra index.html), y la
 * columna "Conciliado" con el comprobante mientras que el botón de revertir
 * queda bajo "Foto" — mismo desajuste visual que tiene el original.
 */
function FilaConciliada({ m, enPar, onRevertir, onDevolver, onEliminar }: { m: Movimiento; enPar: boolean; onRevertir: (m: Movimiento) => void; onDevolver: (m: Movimiento) => void; onEliminar?: (m: Movimiento) => void }) {
  return (
    <TableRow>
      <TableCell className={enPar ? "border-l-2 border-l-emerald-500" : ""}>
        <OrigenBadge origen={m.origen} />
      </TableCell>
      <TableCell><ResguardoCelda m={m} /></TableCell>
      <TableCell className="text-xs">{m.fecha_valor || "-"}</TableCell>
      <TableCell><MontoConSigno origen={m.origen} monto={m.monto} /></TableCell>
      <TableCell className="max-w-40 truncate text-sm" title={m.remitente || ""}>{m.remitente || "-"}</TableCell>
      <TableCell className="max-w-48 truncate text-sm" title={m.concepto || ""}>{m.concepto || "-"}</TableCell>
      <TableCell className="text-sm">{m.codigo_referencia_concepto || "-"}</TableCell>
      <TableCell className="text-sm">{m.banco || "-"}</TableCell>
      <TableCell className="text-xs">{m.fecha_conciliacion ? new Date(m.fecha_conciliacion).toLocaleDateString("es-ES") : "-"}</TableCell>
      <TableCell>
        {m.link_foto ? (
          <a
            href={`https://drive.google.com/file/d/${m.link_foto}/view`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex text-primary hover:text-primary/80"
            title="Ver comprobante"
          >
            <DocumentText className="size-4" />
          </a>
        ) : (
          <SinComprobante m={m} />
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" onClick={() => onRevertir(m)} title="Devolver a pendientes">
            <RotateLeft className="size-4" />
          </Button>
          <DevolucionCelda m={m} onDevolver={onDevolver} />
          {onEliminar && <BotonEliminar m={m} onEliminar={onEliminar} />}
        </div>
      </TableCell>
    </TableRow>
  );
}

/** Tabla de movimientos, compartida entre /transferencias (Pendientes) y /transferencias/conciliadas. */
export function TablaMovimientos({ estado, titulo, subtitulo }: { estado: "Pendiente" | "Conciliada"; titulo: string; subtitulo: string }) {
  const [items, setItems] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [contador, setContador] = useState({ pendientes: 0, conciliadas: 0 });
  const [devolviendo, setDevolviendo] = useState<Movimiento | null>(null);
  // Borrar: solo administradores (la API lo vuelve a exigir). Pide motivo, escribir el número y una segunda confirmación.
  const esSuperadmin = useEsSuperadmin();
  const [aEliminar, setAEliminar] = useState<Movimiento | null>(null);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const [resItems, resContador] = await Promise.all([fetch(`/api/transferencias?estado=${estado}`), fetch("/api/transferencias/contador")]);
      const data = await resItems.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setItems(data.items as Movimiento[]);

      const dataContador = await resContador.json();
      if (dataContador.ok) setContador({ pendientes: dataContador.pendientes, conciliadas: dataContador.conciliadas });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
    setSeleccionados([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  function toggleSeleccion(id: number) {
    setSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const [parAConciliar, setParAConciliar] = useState<[Movimiento, Movimiento] | null>(null);

  // Puerto fiel de actualizarSelectionBar(): no hay límite de cuántas filas se
  // pueden marcar, pero "Conciliar par" solo se habilita con exactamente 1
  // Cliente + 1 Empresa entre las seleccionadas.
  const seleccionadosInfo = useMemo(() => {
    const items_ = seleccionados.map((id) => items.find((i) => i.id === id)).filter((m): m is Movimiento => !!m);
    const clientes = items_.filter((m) => m.origen === "Cliente");
    const empresas = items_.filter((m) => m.origen === "Empresa");
    return { clientes, empresas, puedeConciliar: clientes.length === 1 && empresas.length === 1 && items_.length === 2 };
  }, [seleccionados, items]);

  function abrirComparacion() {
    if (!seleccionadosInfo.puedeConciliar) return;
    setParAConciliar([seleccionadosInfo.clientes[0], seleccionadosInfo.empresas[0]]);
  }

  const [aRevertir, setARevertir] = useState<Movimiento | null>(null);
  const [revirtiendo, setRevirtiendo] = useState(false);

  async function confirmarRevertir() {
    if (!aRevertir) return;
    setRevirtiendo(true);
    try {
      const res = await fetch(`/api/transferencias/${aRevertir.id}/revertir`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(`#${aRevertir.id} revertida a Pendiente`);
      setARevertir(null);
      cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setRevirtiendo(false);
    }
  }

  // ── Filtros — puerto fiel de filtrarTabla()/normalizarFecha() del original ──
  const [busqueda, setBusqueda] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [filtroOrigen, setFiltroOrigen] = useState("");
  const [filtroBanco, setFiltroBanco] = useState("");
  const [filtroRemitente, setFiltroRemitente] = useState("");

  function normalizarFecha(str: string | null): string {
    if (!str) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
    const p = str.split("/");
    if (p.length === 3 && p[2].length === 4) return `${p[2]}-${p[1].padStart(2, "0")}-${p[0].padStart(2, "0")}`;
    return str;
  }

  const bancos = useMemo(() => [...new Set(items.map((i) => i.banco).filter((b): b is string => !!b))].sort(), [items]);
  const remitentes = useMemo(() => [...new Set(items.map((i) => i.remitente).filter((r): r is string => !!r))].sort(), [items]);

  const itemsFiltrados = useMemo(() => {
    const filtro = busqueda.toLowerCase().trim();
    return items.filter((m) => {
      const textoOk =
        !filtro ||
        (m.remitente || "").toLowerCase().includes(filtro) ||
        (m.codigo_referencia_concepto || "").toLowerCase().includes(filtro) ||
        (m.concepto || "").toLowerCase().includes(filtro) ||
        (m.resguardo || "").toLowerCase().includes(filtro) ||
        (m.monto || "").toLowerCase().includes(filtro);

      let fechaOk = true;
      if (m.fecha_valor && (fechaDesde || fechaHasta)) {
        const fn = normalizarFecha(m.fecha_valor);
        if (fechaDesde && fn < fechaDesde) fechaOk = false;
        if (fechaHasta && fn > fechaHasta) fechaOk = false;
      }

      const origenOk = !filtroOrigen || m.origen === filtroOrigen;
      const bancoOk = !filtroBanco || m.banco === filtroBanco;
      const remitenteOk = !filtroRemitente || m.remitente === filtroRemitente;

      return textoOk && fechaOk && origenOk && bancoOk && remitenteOk;
    });
  }, [items, busqueda, fechaDesde, fechaHasta, filtroOrigen, filtroBanco, filtroRemitente]);

  const hayFiltrosActivos = !!(busqueda || fechaDesde || fechaHasta || filtroOrigen || filtroBanco || filtroRemitente);

  function limpiarFiltros() {
    setBusqueda(""); setFechaDesde(""); setFechaHasta(""); setFiltroOrigen(""); setFiltroBanco(""); setFiltroRemitente("");
  }

  // El original recalcula el monto de la card sobre las filas FILTRADAS
  // visibles en la tabla, no sobre el total global — solo tiene sentido en
  // Pendientes (en Conciliadas esa card se oculta, igual que allí).
  const montoFiltrado = useMemo(
    () => itemsFiltrados.reduce((acc, m) => acc + (Number(m.monto) || 0), 0),
    [itemsFiltrados]
  );

  const total = contador.pendientes + contador.conciliadas;

  // Puerto fiel de renderTabla()/renderFilaConciliada() del original para
  // Conciliadas: agrupa por par_conciliado con un separador "Par conciliado"
  // (y "Sin par" para las que quedaron sin pareja), en vez de la lista plana
  // que usa Pendientes.
  const gruposConciliados = useMemo(() => {
    if (estado !== "Conciliada") return { pares: [] as Movimiento[][], sinPar: [] as Movimiento[] };
    const pares = new Map<string, Movimiento[]>();
    const sinPar: Movimiento[] = [];
    for (const m of itemsFiltrados) {
      if (m.par_conciliado) {
        const key = [m.id, m.par_conciliado].sort((a, b) => a - b).join("_");
        if (!pares.has(key)) pares.set(key, []);
        pares.get(key)!.push(m);
      } else {
        sinPar.push(m);
      }
    }
    return { pares: [...pares.values()], sinPar };
  }, [estado, itemsFiltrados]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Clock} value={contador.pendientes} label="Pendientes" colorClase="bg-primary/10 text-primary" />
        <StatCard icon={TickCircle} value={contador.conciliadas} label="Conciliadas" colorClase="bg-emerald-500/10 text-emerald-600" />
        {estado === "Pendiente" && (
          <StatCard icon={Money} value={`${montoFiltrado.toFixed(2)} €`} label="Monto pendiente" colorClase="bg-primary/10 text-primary" />
        )}
        <StatCard icon={Category2} value={total} label="Total registros" colorClase="bg-muted text-muted-foreground" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{titulo}</h1>
          <p className="text-sm text-muted-foreground">{subtitulo}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={cargar} disabled={cargando}>
            <Refresh2 className={`size-3.5 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">Error: {error}</div>
      )}

      {items.length > 0 && (
        <div className="space-y-2 rounded-xl border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-48 flex-1">
              <SearchNormal1 className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar remitente, concepto, código, monto..." className="pl-8" />
            </div>
            <div className="flex items-center gap-1.5">
              <Label className="text-xs whitespace-nowrap text-muted-foreground">Desde</Label>
              <Input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="w-auto" />
            </div>
            <div className="flex items-center gap-1.5">
              <Label className="text-xs whitespace-nowrap text-muted-foreground">Hasta</Label>
              <Input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="w-auto" />
            </div>
            {hayFiltrosActivos && (
              <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground" onClick={limpiarFiltros}>
                <CloseCircle className="size-3.5" /> Limpiar
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filtroOrigen || "todos"} onValueChange={(v) => v && setFiltroOrigen(v === "todos" ? "" : v)}>
              <SelectTrigger className="w-auto min-w-32"><SelectValue placeholder="Origen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Origen: Todos</SelectItem>
                <SelectItem value="Cliente">Cliente</SelectItem>
                <SelectItem value="Empresa">Empresa</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroBanco || "todos"} onValueChange={(v) => v && setFiltroBanco(v === "todos" ? "" : v)}>
              <SelectTrigger className="w-auto min-w-32"><SelectValue placeholder="Banco" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Banco: Todos</SelectItem>
                {bancos.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filtroRemitente || "todos"} onValueChange={(v) => v && setFiltroRemitente(v === "todos" ? "" : v)}>
              <SelectTrigger className="w-auto min-w-32"><SelectValue placeholder="Remitente" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Remitente: Todos</SelectItem>
                {remitentes.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs text-muted-foreground">{itemsFiltrados.length} de {items.length}</span>
          </div>
        </div>
      )}

      {estado === "Pendiente" && seleccionados.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5">
          <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
            <TickCircle className="size-4" />
            {seleccionados.length} seleccionado{seleccionados.length !== 1 ? "s" : ""}
            {(seleccionadosInfo.clientes.length > 0 || seleccionadosInfo.empresas.length > 0) && (
              <span className="font-normal text-primary/80">
                (
                {[
                  seleccionadosInfo.clientes.length > 0 ? `${seleccionadosInfo.clientes.length} cliente` : null,
                  seleccionadosInfo.empresas.length > 0 ? `${seleccionadosInfo.empresas.length} empresa` : null,
                ].filter(Boolean).join(", ")}
                )
              </span>
            )}
          </span>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => setSeleccionados([])}>
            <CloseCircle className="size-3.5" /> Limpiar selección
          </Button>
          <Button
            size="sm"
            className="ml-auto gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={!seleccionadosInfo.puedeConciliar}
            title={seleccionadosInfo.puedeConciliar ? "Conciliar las 2 transferencias seleccionadas" : "Selecciona exactamente 1 Cliente + 1 Empresa"}
            onClick={abrirComparacion}
          >
            <Link2 className="size-4" /> Conciliar par
          </Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        {cargando ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : itemsFiltrados.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {items.length === 0
              ? (estado === "Pendiente" ? "No hay transferencias pendientes." : "No hay transferencias conciliadas.")
              : "Ningún registro coincide con los filtros."}
          </p>
        ) : estado === "Pendiente" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>ID</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Resguardo</TableHead>
                <TableHead>Monto</TableHead>
                <TableHead>Remitente</TableHead>
                <TableHead>Beneficiario</TableHead>
                <TableHead>Concepto</TableHead>
                <TableHead>Banco</TableHead>
                <TableHead>Confianza</TableHead>
                <TableHead>Foto</TableHead>
                <TableHead>Devolución</TableHead>
                {esSuperadmin && <TableHead className="w-10"><span className="sr-only">Eliminar</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {itemsFiltrados.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Checkbox checked={seleccionados.includes(m.id)} onCheckedChange={() => toggleSeleccion(m.id)} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">#{m.id}</TableCell>
                  <TableCell className="text-xs">{new Date(m.fecha_registro).toLocaleDateString("es-ES")}</TableCell>
                  <TableCell>
                    <OrigenBadge origen={m.origen} />
                  </TableCell>
                  <TableCell><ResguardoCelda m={m} /></TableCell>
                  <TableCell><MontoConSigno origen={m.origen} monto={m.monto} /></TableCell>
                  <TableCell className="max-w-40 truncate text-sm" title={m.remitente || ""}>{m.remitente || "-"}</TableCell>
                  <TableCell className="max-w-40 truncate text-sm" title={m.beneficiario || ""}>{m.beneficiario || "-"}</TableCell>
                  <TableCell className="max-w-48 truncate text-sm" title={m.concepto || ""}>{m.concepto || "-"}</TableCell>
                  <TableCell className="text-sm">{m.banco || "-"}</TableCell>
                  <TableCell className="text-sm">{m.confianza ? `${Math.round(Number(m.confianza) * 100)}%` : "-"}</TableCell>
                  <TableCell>
                    {m.link_foto ? (
                      <a
                        href={`https://drive.google.com/file/d/${m.link_foto}/view`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        Ver <ExportSquare className="size-3" />
                      </a>
                    ) : (
                      <SinComprobante m={m} />
                    )}
                  </TableCell>
                  <TableCell><DevolucionCelda m={m} onDevolver={setDevolviendo} /></TableCell>
                  {esSuperadmin && <TableCell><BotonEliminar m={m} onEliminar={setAEliminar} /></TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          // Puerto fiel de renderFilaConciliada() del original: agrupada por
          // par (separador "🔗 Par conciliado" + borde verde), sin columnas
          // ID/Beneficiario/Confianza/checkbox (esas no existían en la vista
          // de Conciliadas del original).
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Origen</TableHead>
                <TableHead>Resguardo</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Monto</TableHead>
                <TableHead>Remitente</TableHead>
                <TableHead>Concepto</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Banco</TableHead>
                <TableHead>Par</TableHead>
                <TableHead>Conciliado</TableHead>
                <TableHead>Foto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gruposConciliados.pares.map((grupo, i) => (
                <FragmentoGrupo key={`par-${i}`} etiqueta="Par conciliado" icono={Link2} claseEtiqueta="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" numero={numeroConciliacion(grupo)} facturas={facturasDelPar(grupo)}>
                  {grupo.map((m) => <FilaConciliada key={m.id} m={m} enPar onRevertir={setARevertir} onDevolver={setDevolviendo} onEliminar={esSuperadmin ? setAEliminar : undefined} />)}
                </FragmentoGrupo>
              ))}
              {gruposConciliados.sinPar.length > 0 && (
                <FragmentoGrupo etiqueta="Sin par" icono={MinusCirlce} claseEtiqueta="bg-muted text-muted-foreground">
                  {gruposConciliados.sinPar.map((m) => <FilaConciliada key={m.id} m={m} enPar={false} onRevertir={setARevertir} onDevolver={setDevolviendo} onEliminar={esSuperadmin ? setAEliminar : undefined} />)}
                </FragmentoGrupo>
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {aEliminar && (
        <EliminarRegistroDialog
          tipo="transferencia"
          id={String(aEliminar.id)}
          apiUrl={`/api/transferencias/${aEliminar.id}`}
          open
          onOpenChange={(o) => { if (!o) setAEliminar(null); }}
          onEliminado={() => { setAEliminar(null); setSeleccionados([]); cargar(); }}
        />
      )}

      <NuevaDevolucionDialog
        open={devolviendo !== null}
        onOpenChange={(o) => { if (!o) setDevolviendo(null); }}
        onCreada={() => { setDevolviendo(null); cargar(); }}
        desdeTransferencia={devolviendo ? { id: devolviendo.id, cliente: devolviendo.remitente || "", importe: devolviendo.monto ? String(Math.abs(Number(devolviendo.monto))) : "", concepto: devolviendo.concepto || "" } : null}
      />

      <ConciliarParDialog
        t1={parAConciliar?.[0] || null}
        t2={parAConciliar?.[1] || null}
        onOpenChange={(o) => !o && setParAConciliar(null)}
        onConciliado={() => { setParAConciliar(null); setSeleccionados([]); cargar(); }}
      />

      <ConfirmarDialog
        open={aRevertir !== null}
        onOpenChange={(o) => !o && setARevertir(null)}
        titulo="Revertir conciliación"
        detalles={aRevertir ? [
          { label: "Remitente", value: aRevertir.remitente || "-" },
          { label: "Monto", value: fmtMonto(aRevertir.monto, aRevertir.moneda) },
        ] : []}
        pregunta="¿Devolver esta transferencia a pendientes?"
        textoConfirmar="Revertir"
        onConfirmar={confirmarRevertir}
        confirmando={revirtiendo}
      />
    </div>
  );
}

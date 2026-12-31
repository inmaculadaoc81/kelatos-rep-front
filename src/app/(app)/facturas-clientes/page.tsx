"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Refresh2,
  SearchNormal1,
  DocumentText,
  Receipt,
  Send2,
  Eye,
  Bank,
  ExportSquare,
  Box,
  ArrowLeft2,
  ArrowLeft3,
  ArrowRight2,
  ArrowRight3,
  DocumentDownload,
  Copy,
  CloseCircle,
  Folder2,
  ShoppingCart,
} from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatearFecha } from "@/lib/dias-entrega";
import { fechaMadrid } from "@/lib/reportes";
import { nombreAutor,
  FacturaCliente,
  TipoFactura,
  ETIQUETA_TIPO_FACTURA,
  etiquetaTipo,
  tipoVisible,
  serieFactura,
  montoConIva,
  estadoFacturaDerivado,
  tipoPermiteMarcarCobrada,
  formaPagoLabel,
} from "@/lib/facturas-cliente";
import { BANCOS } from "@/lib/bancos";
import { descargarXlsxFacturasClientes, facturasEnRango } from "@/lib/facturas-clientes-xlsx";
import { ColumnaFiltro } from "./columna-filtro";
import { EditarFormaPagoPopover } from "./editar-forma-pago-popover";
import { DetalleFacturaDialog } from "./detalle-factura-dialog";
import { useEsAdmin } from "@/hooks/use-es-admin";
import { DetalleReparacionDialogLazy as DetalleReparacionDialog } from "../reparaciones/detalle-dialog-lazy";
import { AlquilerDetalleDialog } from "../equipos/alquiler-detalle-dialog";
import { DetalleVentaDialog } from "../ventas/detalle-venta-dialog";
import type { Equipo } from "@/lib/equipos";

function euros(n: number): string {
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

// Misma carpeta que usa el backend para guardar TODOS los PDF generados
// aquí (facturas Serie 1/3 y tickets Serie 4) — FACTURA_CARPETA_DRIVE_ID
// en server.js (KELATOS.CARPETA_FACTURAS en Config.js). Los presupuestos
// usan una carpeta distinta, no esta.
const CARPETA_FACTURAS_DRIVE_URL = "https://drive.google.com/drive/folders/1cSOwHQoE3wWa7rWfftUdoUugtqKgjkZ_";

type ColumnaFiltrable = "resguardo" | "numero" | "serie" | "cliente" | "equipo" | "suReferencia" | "fecha" | "total" | "tipo" | "formaPago" | "generadoPor";
const COLUMNAS_FILTRABLES: ColumnaFiltrable[] = ["resguardo", "numero", "serie", "cliente", "equipo", "suReferencia", "fecha", "total", "tipo", "formaPago", "generadoPor"];

function valorColumna(f: FacturaCliente, columna: ColumnaFiltrable): string {
  switch (columna) {
    case "resguardo":
      return f.resguardo || "—";
    case "numero":
      return f.numero || "—";
    case "serie": {
      const s = serieFactura(f.numero);
      return s || "—";
    }
    case "cliente":
      return f.cliente || "—";
    case "equipo":
      return f.equipo || "—";
    case "suReferencia":
      return f.suReferencia || "—";
    case "fecha":
      return formatearFecha(f.fecha) || "—";
    case "total": {
      const m = montoConIva(f);
      return m ? euros(m) : "—";
    }
    case "tipo":
      return etiquetaTipo(f) || "—";
    case "formaPago":
      return formaPagoLabel(f);
    case "generadoPor":
      return nombreAutor(f.generadoPor);
  }
}

type FiltroFecha = "todas" | "hoy" | "semana" | "mes" | `mes${number}` | `trim${number}`;

/**
 * Reproduce _fcDentroRango() del original, con un ajuste: el original
 * truncaba fechaStr.substring(0,10) porque ahí las fechas ya llegaban
 * pre-formateadas en Europe/Madrid (Utilities.formatDate(...)) — aquí
 * fecha_factura/etc. son timestamptz y llegan como ISO en UTC
 * (p.ej. "2026-08-14T22:21:00.000Z" para una factura generada a las 00:21
 * del día 15 en Madrid). Truncar esa cadena directamente se queda con el
 * día UTC, no el de Madrid: una factura generada justo pasada la
 * medianoche española caía en el filtro "Hoy" del día anterior (bug real
 * reportado: factura de las 00:21 del 15 invisible al filtrar por hoy).
 * fechaMadrid() convierte primero al día calendario correcto.
 */
function dentroDeRango(fecha: string | null, filtro: FiltroFecha, anio?: number): boolean {
  if (!fecha) return filtro === "todas";
  const iso = fechaMadrid(fecha);
  if (!iso) return filtro === "todas";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return filtro === "todas";
  const hoyIso = fechaMadrid(new Date());
  const hoy = hoyIso ? new Date(`${hoyIso}T00:00:00`) : new Date();
  if (!hoyIso) hoy.setHours(0, 0, 0, 0);

  if (filtro === "todas") return true;
  if (filtro === "hoy") return d.getTime() === hoy.getTime();
  if (filtro === "semana") {
    const hace7 = new Date(hoy);
    hace7.setDate(hoy.getDate() - 6);
    return d >= hace7 && d <= hoy;
  }
  if (filtro === "mes") {
    const hace30 = new Date(hoy);
    hace30.setDate(hoy.getDate() - 29);
    return d >= hace30 && d <= hoy;
  }
  const mMatch = /^mes(\d+)$/.exec(filtro);
  if (mMatch) {
    const mesN = parseInt(mMatch[1], 10);
    return d.getFullYear() === (anio ?? hoy.getFullYear()) && d.getMonth() + 1 === mesN;
  }
  const tMatch = /^trim(\d)$/.exec(filtro);
  if (tMatch) {
    const trimN = parseInt(tMatch[1], 10);
    const mesInicio = (trimN - 1) * 3 + 1;
    const mesFin = trimN * 3;
    const mesDoc = d.getMonth() + 1;
    return d.getFullYear() === (anio ?? hoy.getFullYear()) && mesDoc >= mesInicio && mesDoc <= mesFin;
  }
  return true;
}

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const TIPO_BADGE_ESTILO: Partial<Record<TipoFactura, { bg: string; color: string }>> = {
  reparacion: { bg: "#0d6efd", color: "#fff" },
  revision: { bg: "#fd7e14", color: "#fff" },
  mensajeria: { bg: "#0dcaf0", color: "#000" },
  anticipo: { bg: "#6c757d", color: "#fff" },
  rectificativa: { bg: "#dc3545", color: "#fff" },
  recogida: { bg: "#6c757d", color: "#fff" },
  alquiler: { bg: "#198754", color: "#fff" },
  manual: { bg: "#6f42c1", color: "#fff" },
  ticket: { bg: "#20c997", color: "#fff" },
  venta: { bg: "#d63384", color: "#fff" },
};

function TipoBadge({ f }: { f: FacturaCliente }) {
  // El tipo que se enseña es de qué es el documento (Reparación, Venta, Anticipo, Revisión…): un ticket ya se reconoce por su Serie 4.
  const tipoEfectivo = tipoVisible(f);
  const estilo = TIPO_BADGE_ESTILO[tipoEfectivo] ?? { bg: "#e9ecef", color: "#6c757d" };
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" style={{ backgroundColor: estilo.bg, color: estilo.color }}>
      {f.tipo === "recogida" && <Box className="size-3" />}
      {ETIQUETA_TIPO_FACTURA[tipoEfectivo]}
    </span>
  );
}

function SerieBadge({ numero }: { numero: string }) {
  const s = serieFactura(numero);
  if (s === "1") return <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: "#0d6efd" }}>Serie 1</span>;
  if (s === "3") return <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: "#ffc107", color: "#332701" }}>Serie 3</span>;
  if (s === "4") return <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: "#20c997" }}>Serie 4</span>;
  return <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: "#6c757d" }}>—</span>;
}

const ESTADO_ESTILO: Record<string, { bg: string; color: string; dot: string }> = {
  Cobrada: { bg: "rgba(25,135,84,.13)", color: "#146c43", dot: "#198754" },
  Pendiente: { bg: "rgba(108,117,125,.1)", color: "#5a6268", dot: "" },
  Anulada: { bg: "rgba(220,53,69,.11)", color: "#842029", dot: "#dc3545" },
  "Devolución": { bg: "rgba(25,135,84,.13)", color: "#146c43", dot: "#198754" },
  Rectificada: { bg: "rgba(255,193,7,.18)", color: "#664d03", dot: "#ffc107" },
};

function EstadoBadge({ f, onClick }: { f: FacturaCliente; onClick?: () => void }) {
  const derivado = estadoFacturaDerivado(f);
  // «Devolución» es solo para importes negativos (la rectificativa). La factura original, positiva, que ya tiene su rectificativa se muestra «Rectificada»
  // (en la base sigue guardada como «Devolución»: los filtros y los totales no cambian). Petición del equipo, 2026-12-11.
  const estado = derivado === "Devolución" && f.tipo !== "rectificativa" && !(f.total < 0) ? "Rectificada" : derivado;
  const estilo = ESTADO_ESTILO[estado] ?? ESTADO_ESTILO.Pendiente;
  const clicable = !!onClick && estado === "Pendiente";
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", clicable && "cursor-pointer")}
      style={{ backgroundColor: estilo.bg, color: estilo.color }}
      onClick={clicable ? onClick : undefined}
      title={clicable ? "Pendiente — clic para marcar como Cobrada" : estado}
    >
      {estado}
      <span
        className="inline-block size-2 rounded-[2px]"
        style={estado === "Pendiente" ? { border: "1.5px solid #6c757d" } : { backgroundColor: estilo.dot }}
      />
    </span>
  );
}

/** https://drive.google.com/uc?export=download&id=X (el formato que genera
    el backend, forzado a descarga) → formato de previsualización embebible
    de Drive. Si no coincide el patrón esperado, se deja igual — el iframe
    simplemente no cargará nada útil y queda el botón "Descargar" real. */
function urlPreviewDrive(url: string): string {
  const m = /[?&]id=([a-zA-Z0-9_-]+)/.exec(url);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
}

/**
 * El número de factura es un badge clicable que abre la factura en un
 * visor dentro de la misma pantalla (mismo patrón que el visor de fotos/
 * firmas de Formulario Web) — antes era un enlace directo que abría el PDF
 * de Drive en pestaña nueva y, como esa URL fuerza la descarga, terminaba
 * descargándolo sin más contexto. "Descargar" y "Copiar enlace" quedan
 * arriba, en la cabecera del propio visor.
 */
function FacturaBadge({ f, onEnviar }: { f: FacturaCliente; onEnviar?: () => void }) {
  const [abierta, setAbierta] = useState(false);
  const contenido = (
    <>
      <Receipt className="size-3.5" /> {f.numero} {f.url && <ExportSquare className="size-2.5" />}
    </>
  );
  const clase = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white";

  if (!f.url) {
    return (
      <span className={clase} style={{ backgroundColor: "#198754" }}>
        {contenido}
      </span>
    );
  }

  function copiarEnlace() {
    navigator.clipboard.writeText(f.url);
    toast.success("Enlace copiado");
  }

  return (
    <>
      <button type="button" className={cn(clase, "cursor-pointer hover:opacity-90")} style={{ backgroundColor: "#198754" }} onClick={() => setAbierta(true)}>
        {contenido}
      </button>

      <Dialog open={abierta} onOpenChange={setAbierta}>
        <DialogContent className="flex h-[85vh] max-w-4xl flex-col gap-0 p-0 sm:max-w-4xl" showCloseButton={false}>
          <header className="flex items-center gap-2 rounded-t-xl bg-primary px-4 py-3 text-primary-foreground">
            <Receipt className="size-4.5 shrink-0" />
            <DialogTitle className="text-sm font-semibold text-primary-foreground">Factura {f.numero}</DialogTitle>
            <div className="ml-auto flex items-center gap-1.5">
              <Button size="sm" variant="secondary" className="gap-1.5" nativeButton={false} render={<a href={f.url} target="_blank" rel="noopener noreferrer" />}>
                <DocumentDownload className="size-3.5" /> Descargar
              </Button>
              <Button size="sm" variant="secondary" className="gap-1.5" onClick={copiarEnlace}>
                <Copy className="size-3.5" /> Copiar enlace
              </Button>
              {onEnviar && (
                <Button size="sm" className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => { setAbierta(false); onEnviar(); }} title="Enviar esta factura al cliente por correo (se puede corregir el correo)">
                  <Send2 className="size-3.5" /> Enviar por correo
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={() => setAbierta(false)}>
                <CloseCircle className="size-4" />
              </Button>
            </div>
          </header>
          {abierta && (
            <iframe src={urlPreviewDrive(f.url)} title={`Factura ${f.numero}`} className="w-full flex-1 rounded-b-xl" />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ResguardoCell({ f, onVer, onVerVenta }: { f: FacturaCliente; onVer: (resguardo: string) => void; onVerVenta: (ventaId: string) => void }) {
  if (f.esAlquiler) return <span className="font-bold" style={{ color: "#198754" }}>{f.resguardo || "—"}</span>;
  if (f.esManual || f.esTicketManual) return <span className="font-bold" style={{ color: "#6f42c1" }}>{f.resguardo || "—"}</span>;
  // "venta": f.resguardo es en realidad el venta_id (secuencia
  // independiente de reparaciones.resguardo) — abre el pedido, no
  // /api/reparaciones/<resguardo> (bug real reportado 2026-09-11: el
  // número no coincidía con ninguna reparación y se quedaba sin entrar).
  if (f.esVenta) {
    return (
      <button
        type="button"
        className="font-bold underline-offset-2 hover:underline"
        style={{ color: "#d63384" }}
        onClick={() => onVerVenta(f.resguardo)}
      >
        {f.resguardo || "—"}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="font-bold text-primary underline-offset-2 hover:underline"
      onClick={() => onVer(f.resguardo)}
    >
      {f.resguardo || "—"}
    </button>
  );
}

function VerBoton({
  f,
  onVer,
  onVerAlquiler,
  onVerVenta,
  cargandoAlquiler,
}: {
  f: FacturaCliente;
  onVer: (resguardo: string) => void;
  onVerAlquiler: (f: FacturaCliente) => void;
  onVerVenta: (ventaId: string) => void;
  cargandoAlquiler: boolean;
}) {
  if (f.esManual || f.esTicketManual) return <span className="mr-1 inline-block size-7" />;
  if (f.esAlquiler) {
    // Antes llevaba a la vista general de Equipos (sin seleccionar nada) en
    // vez de abrir el detalle de ESTE alquiler — bug real reportado,
    // 2026-08-27. Ahora abre el mismo AlquilerDetalleDialog que ya existe
    // en Equipos de Alquiler (cliente/pago/factura/histórico) en vez del
    // AlquilerModalShell del botón de al lado (ese está orientado a
    // acciones — PDF/Enviar/Devolución/Rectificativo — no a solo consultar).
    return (
      <Button variant="outline" size="icon-sm" className="mr-1" title="Ver alquiler" onClick={() => onVerAlquiler(f)} disabled={cargandoAlquiler}>
        <Bank className="size-3.5" />
      </Button>
    );
  }
  if (f.esVenta) {
    // Antes caía aquí al botón por defecto ("Ver reparación") e intentaba
    // /api/reparaciones/<venta_id> — bug real reportado 2026-09-11: ese
    // número es del pedido, no de una reparación, así que no encontraba
    // nada (o, peor, podía coincidir por casualidad con una reparación
    // real distinta). Abre el mismo DetalleVentaDialog que usa Ventas.
    return (
      <Button variant="outline" size="icon-sm" className="mr-1" title="Ver venta" onClick={() => onVerVenta(f.resguardo)}>
        <ShoppingCart className="size-3.5" />
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      size="icon-sm"
      className="mr-1"
      title="Ver reparación"
      onClick={() => onVer(f.resguardo)}
    >
      <Eye className="size-3.5" />
    </Button>
  );
}

export default function FacturasClientesPage() {
  const confirmar = useConfirm();
  const esAdmin = useEsAdmin();

  const [facturas, setFacturas] = useState<FacturaCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filtroSerie, setFiltroSerie] = useState<"todas" | "1" | "3" | "4" | "alquiler">("todas");
  const [estPend, setEstPend] = useState(true);
  const [estCobr, setEstCobr] = useState(true);
  const [estAnul, setEstAnul] = useState(true);
  const [estDevol, setEstDevol] = useState(true);
  const [filtroBanco, setFiltroBanco] = useState("");
  const [filtroFecha, setFiltroFecha] = useState<FiltroFecha>("todas");
  // Ejercicio (año): por defecto el año en curso. En enero de 2027 la vista arranca sola en 2027 (todo a cero, la numeración también
  // se reinicia); las facturas de 2026 siguen ahí, eligiendo «2026» o «Todos».
  const anioActual = Number((fechaMadrid(new Date()) || "").slice(0, 4)) || new Date().getFullYear();
  const [anio, setAnio] = useState<number | "todos">(anioActual);
  // Rango de fechas libre (YYYY-MM-DD, ambos incluidos, hora de Madrid). Si hay rango, los botones rápidos/meses/trimestres se quitan, y al revés.
  const [rangoDesde, setRangoDesde] = useState("");
  const [rangoHasta, setRangoHasta] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtrosColumna, setFiltrosColumna] = useState<Partial<Record<ColumnaFiltrable, Set<string>>>>({});

  const [pagina, setPagina] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(15);

  // Descarga en Excel (solo administradores): por defecto desde el 1 de octubre hasta hoy.
  const [exportAbierto, setExportAbierto] = useState(false);
  const [exportando, setExportando] = useState(false);
  const hoyIso = fechaMadrid(new Date()) || "";
  const [expDesde, setExpDesde] = useState(() => {
    const hoy = fechaMadrid(new Date()) || "";
    const anio = Number(hoy.slice(0, 4)) || new Date().getFullYear();
    return `${Number(hoy.slice(5, 7)) >= 10 ? anio : anio - 1}-10-01`;
  });
  const [expHasta, setExpHasta] = useState(hoyIso);
  const nDocsExport = useMemo(() => (esAdmin ? facturasEnRango(facturas, expDesde, expHasta).length : 0), [esAdmin, facturas, expDesde, expHasta]);

  async function exportarExcel() {
    if (!esAdmin) return;
    if (!expDesde || !expHasta || expDesde > expHasta) { toast.error("Elige un rango de fechas válido"); return; }
    setExportando(true);
    try {
      const n = await descargarXlsxFacturasClientes(facturas, expDesde, expHasta);
      toast.success(`Excel descargado: ${n} documento${n === 1 ? "" : "s"}`);
      setExportAbierto(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el Excel");
    } finally {
      setExportando(false);
    }
  }

  const [facturaAcciones, setFacturaAcciones] = useState<FacturaCliente | null>(null);
  const [resguardoDetalle, setResguardoDetalle] = useState<string | null>(null);
  const [ventaVerId, setVentaVerId] = useState<string | null>(null);
  const [alquilerEquipoAbierto, setAlquilerEquipoAbierto] = useState<Equipo | null>(null);
  const [cargandoAlquilerEquipo, setCargandoAlquilerEquipo] = useState(false);

  // "Ver alquiler" (VerBoton) — reproduce la misma vista de solo lectura
  // que Equipos de Alquiler (AlquilerDetalleDialog), pero esta pantalla no
  // trae cargado el equipo asociado a cada alquiler_id, así que hay que
  // resolverlo: primero el equipoId real (GET /api/alquileres/:id), luego
  // el Equipo completo con alquilerActivo/historicoAlquileres (GET
  // /api/equipos) — no existe un GET de un solo equipo todavía.
  async function abrirAlquilerEquipo(f: FacturaCliente) {
    setCargandoAlquilerEquipo(true);
    try {
      const resAlq = await fetch(`/api/alquileres/${encodeURIComponent(f.resguardo)}`);
      const dataAlq = await resAlq.json();
      if (!dataAlq.ok || !dataAlq.detalle?.equipoId) throw new Error(dataAlq.error || "No se pudo obtener el alquiler");
      const resEq = await fetch("/api/equipos");
      const dataEq = await resEq.json();
      if (!dataEq.ok) throw new Error(dataEq.error || "No se pudieron cargar los equipos");
      const equipo = (dataEq.equipos as Equipo[]).find((e) => e.id === dataAlq.detalle.equipoId);
      if (!equipo) throw new Error("Equipo no encontrado");
      setAlquilerEquipoAbierto(equipo);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargandoAlquilerEquipo(false);
    }
  }

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/facturas-clientes");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setFacturas(data.facturas as FacturaCliente[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  function actualizar() {
    setBusqueda("");
    setFiltrosColumna({});
    cargar();
  }

  // ── Filtrado (reproduce _fcListaFiltrada) ───────────────────────────────
  const filtroEstadosActivo = !(estPend && estCobr && estAnul && estDevol);

  function aplicarFiltrosBase(lista: FacturaCliente[]): FacturaCliente[] {
    let out = lista;
    if (filtroSerie === "alquiler") {
      out = out.filter((f) => f.esAlquiler);
    } else if (filtroSerie !== "todas") {
      out = out.filter((f) => serieFactura(f.numero) === filtroSerie && f.tipo !== "alquiler" && f.tipo !== "recogida");
    }
    if (filtroEstadosActivo) {
      out = out.filter((f) => {
        const est = (f.estadoFactura || "").trim();
        if (f.tipo === "rectificativa") return est === "Devolución" ? estDevol : estAnul;
        if (est === "Anulada") return estAnul;
        if (est === "Devolución") return estDevol;
        const esCobrada = est === "Cobrada" || (!est && !!(f.formaPago && f.formaPago.trim()));
        return esCobrada ? estCobr : estPend;
      });
    }
    if (anio !== "todos") out = out.filter((f) => (fechaMadrid(f.fecha) || "").slice(0, 4) === String(anio));
    out = out.filter((f) => dentroDeRango(f.fecha, filtroFecha, anio === "todos" ? undefined : anio));
    if (rangoDesde || rangoHasta) {
      out = out.filter((f) => {
        const d = fechaMadrid(f.fecha);
        return !!d && (!rangoDesde || d >= rangoDesde) && (!rangoHasta || d <= rangoHasta);
      });
    }
    if (filtroBanco) out = out.filter((f) => (f.banco || "").trim() === filtroBanco);
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      out = out.filter(
        (f) =>
          f.resguardo.toLowerCase().includes(q) ||
          f.numero.toLowerCase().includes(q) ||
          f.cliente.toLowerCase().includes(q) ||
          f.email.toLowerCase().includes(q) ||
          f.dniCif.toLowerCase().includes(q)
      );
    }
    return out;
  }

  function aplicarFiltrosColumna(lista: FacturaCliente[], excluir?: ColumnaFiltrable): FacturaCliente[] {
    let out = lista;
    for (const col of COLUMNAS_FILTRABLES) {
      if (col === excluir) continue;
      const seleccion = filtrosColumna[col];
      if (!seleccion || !seleccion.size) continue;
      out = out.filter((f) => seleccion.has(valorColumna(f, col)));
    }
    return out;
  }

  const listaBase = useMemo(
    () => aplicarFiltrosBase(facturas),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [facturas, anio, filtroSerie, estPend, estCobr, estAnul, estDevol, filtroFecha, rangoDesde, rangoHasta, filtroBanco, busqueda]
  );

  const listaFiltrada = useMemo(() => {
    const out = aplicarFiltrosColumna(listaBase, undefined);
    // Más recientes primero (fecha y hora); a igual fecha, por número. Antes se ordenaba solo por el número sin la serie, así que
    // los tickets (serie 4: 4-000456 → 4000456) quedaban SIEMPRE por encima de las facturas (serie 1: 1-003032 → 1003032) y parecía
    // que solo salían las de reparaciones (reportado 2026-10-30).
    return [...out].sort((a, b) => {
      const ta = Date.parse(a.fecha || "") || 0;
      const tb = Date.parse(b.fecha || "") || 0;
      if (tb !== ta) return tb - ta;
      const na = parseInt(a.numero.replace(/\D/g, "") || "0", 10);
      const nb = parseInt(b.numero.replace(/\D/g, "") || "0", 10);
      return nb - na;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listaBase, filtrosColumna]);

  const sumaTotal = useMemo(() => listaFiltrada.reduce((acc, f) => acc + montoConIva(f), 0), [listaFiltrada]);

  const totalPaginas = filasPorPagina > 0 ? Math.max(1, Math.ceil(listaFiltrada.length / filasPorPagina)) : 1;
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio = filasPorPagina > 0 ? (paginaSegura - 1) * filasPorPagina : 0;
  const fin = filasPorPagina > 0 ? Math.min(inicio + filasPorPagina, listaFiltrada.length) : listaFiltrada.length;
  const paginaActual = listaFiltrada.slice(inicio, fin);

  function opcionesColumna(col: ColumnaFiltrable): string[] {
    const base = aplicarFiltrosColumna(listaBase, col);
    const vistos = new Set<string>();
    const vals: string[] = [];
    for (const f of base) {
      const v = valorColumna(f, col);
      if (!vistos.has(v)) {
        vistos.add(v);
        vals.push(v);
      }
    }
    vals.sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    return vals;
  }

  function aplicarFiltroColumna(col: ColumnaFiltrable, seleccion: Set<string> | null) {
    setFiltrosColumna((prev) => {
      const siguiente = { ...prev };
      if (seleccion === null) delete siguiente[col];
      else siguiente[col] = seleccion;
      return siguiente;
    });
    setPagina(1);
  }

  async function marcarComoCobrada(f: FacturaCliente) {
    const ok = await confirmar(`¿Confirma que la factura ${f.numero} ha sido cobrada?`);
    if (!ok) return;
    try {
      const res = await fetch("/api/facturas-clientes/marcar-cobrada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resguardo: f.resguardo, tipo: f.tipo }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Factura marcada como Cobrada");
      cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  const filtroFechaEsRapido = /^(todas|hoy|semana|mes)$/.test(filtroFecha);
  // Años que se pueden elegir: los que tienen facturas + el actual (+ el siguiente desde diciembre, para ver el ejercicio nuevo vacío).
  const aniosDisponibles = useMemo(() => {
    const set = new Set<number>([anioActual]);
    if (Number((fechaMadrid(new Date()) || "").slice(5, 7)) === 12) set.add(anioActual + 1);
    for (const f of facturas) {
      const a = Number((fechaMadrid(f.fecha) || "").slice(0, 4));
      if (a >= 2000) set.add(a);
    }
    return [...set].sort((a, b) => a - b);
  }, [facturas, anioActual]);

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Receipt className="size-5 text-primary" />
          <h1 className="text-lg font-semibold">Facturas de Clientes</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" nativeButton={false} render={<Link href={CARPETA_FACTURAS_DRIVE_URL} target="_blank" rel="noreferrer" />}>
            <Folder2 className="size-4" /> Carpeta de Drive
          </Button>
          {esAdmin && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { if (rangoDesde) setExpDesde(rangoDesde); if (rangoHasta) setExpHasta(rangoHasta); setExportAbierto(true); }} disabled={cargando || facturas.length === 0}>
              <DocumentDownload className="size-4" /> Descargar Excel
            </Button>
          )}
          <Button variant="outline" size="sm" className="gap-1.5" onClick={actualizar}>
            <Refresh2 className={cn("size-4", cargando && "animate-spin")} /> Actualizar
          </Button>
        </div>
      </div>

      {esAdmin && (
        <Dialog open={exportAbierto} onOpenChange={setExportAbierto}>
          <DialogContent className="max-w-md">
            <DialogTitle>Descargar facturas en Excel</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Todas las facturas, tickets y rectificativas del rango elegido, con base, IVA, total, forma de pago, banco y estado. Incluye una hoja de resumen con los ingresos cobrados por forma de pago y por mes.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground" htmlFor="exp-desde">Desde</label>
                <Input id="exp-desde" type="date" value={expDesde} max={expHasta || undefined} onChange={(e) => setExpDesde(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground" htmlFor="exp-hasta">Hasta</label>
                <Input id="exp-hasta" type="date" value={expHasta} min={expDesde || undefined} onChange={(e) => setExpHasta(e.target.value)} />
              </div>
            </div>
            <p className="text-sm">{nDocsExport.toLocaleString("es-ES")} documento{nDocsExport === 1 ? "" : "s"} en ese rango.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setExportAbierto(false)}>Cancelar</Button>
              <Button className="gap-1.5" onClick={exportarExcel} disabled={exportando || nDocsExport === 0}>
                <DocumentDownload className="size-4" /> {exportando ? "Generando…" : "Descargar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Error al cargar facturas: {error}
        </div>
      )}

      {/* ── Barra de filtros (antes en un panel lateral) ── */}
      <div className="mb-4 space-y-3 rounded-lg border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative">
            <SearchNormal1 className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, email o DNI / NIE / CIF…"
              className="w-64 pl-7"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPagina(1);
              }}
            />
          </div>

          <div>
            <p className="mb-1 text-[.7rem] font-bold tracking-wider text-muted-foreground uppercase">Series</p>
            <Select
              value={filtroSerie}
              onValueChange={(v) => {
                setFiltroSerie(v as typeof filtroSerie);
                setPagina(1);
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue>
                  {(v: string) => (v === "1" ? "Serie 1 — Cobros" : v === "3" ? "Serie 3 — Rectificativas" : v === "4" ? "Serie 4 — Tickets" : v === "alquiler" ? "Alquiler" : "Todas")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                <SelectItem value="1">Serie 1 — Cobros</SelectItem>
                <SelectItem value="3">Serie 3 — Rectificativas</SelectItem>
                <SelectItem value="4">Serie 4 — Tickets</SelectItem>
                <SelectItem value="alquiler">Alquiler</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <p className="mb-1 text-[.7rem] font-bold tracking-wider text-muted-foreground uppercase">Ref / Banco</p>
            <Select
              value={filtroBanco || "__todos__"}
              onValueChange={(v) => {
                setFiltroBanco(!v || v === "__todos__" ? "" : v);
                setPagina(1);
              }}
            >
              <SelectTrigger className="h-8 w-36 text-xs">
                <SelectValue>{(v: string) => (v === "__todos__" ? "Todos" : v)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__todos__">Todos</SelectItem>
                {BANCOS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <p className="mb-1 text-[.7rem] font-bold tracking-wider text-muted-foreground uppercase">Estados</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["Pendientes", estPend, setEstPend, ESTADO_ESTILO.Pendiente],
                  ["Cobradas", estCobr, setEstCobr, ESTADO_ESTILO.Cobrada],
                  ["Anuladas", estAnul, setEstAnul, ESTADO_ESTILO.Anulada],
                  ["Devoluciones", estDevol, setEstDevol, ESTADO_ESTILO["Devolución"]],
                ] as const
              ).map(([label, valor, setValor, estilo]) => (
                <label key={label} className="flex items-center gap-1.5 text-sm">
                  <Checkbox
                    checked={valor}
                    onCheckedChange={(c) => {
                      setValor(c === true);
                      setPagina(1);
                    }}
                  />
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: estilo.bg, color: estilo.color }}
                  >
                    {label}
                    <span className="inline-block size-2 rounded-[2px]" style={estilo.dot ? { backgroundColor: estilo.dot } : { border: "1.5px solid #6c757d" }} />
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Fecha: rápidos + meses + trimestres, todo en una sola fila (antes
            "Recientes" en el panel lateral + la franja de meses/trimestres
            pegada al lateral de la tabla). */}
        <div className="flex flex-wrap items-center gap-1 border-t pt-3">
          <span className="text-xs font-medium text-muted-foreground">Año:</span>
          {([...aniosDisponibles, "todos"] as (number | "todos")[]).map((a) => (
            <button
              key={String(a)}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                anio === a ? "border-transparent bg-primary text-primary-foreground" : "border-input hover:bg-muted"
              )}
              onClick={() => {
                setAnio(a);
                setPagina(1);
              }}
            >
              {a === "todos" ? "Todos" : a}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {[
            ["todas", "Todas"],
            ["hoy", "Hoy"],
            ["semana", "Última semana"],
            ["mes", "Último mes"],
          ].map(([v, label]) => (
            <button
              key={v}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                filtroFechaEsRapido && filtroFecha === v ? "border-transparent bg-primary text-primary-foreground" : "border-input hover:bg-muted"
              )}
              onClick={() => {
                setFiltroFecha(v as FiltroFecha);
                setRangoDesde("");
                setRangoHasta("");
                setPagina(1);
              }}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {MESES.map((label, i) => (
            <button
              key={label}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                filtroFecha === `mes${i + 1}` ? "border-transparent bg-primary text-primary-foreground" : "border-input hover:bg-muted"
              )}
              onClick={() => {
                setFiltroFecha(`mes${i + 1}`);
                setRangoDesde("");
                setRangoHasta("");
                setPagina(1);
              }}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {[1, 2, 3, 4].map((t) => (
            <button
              key={t}
              type="button"
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                filtroFecha === `trim${t}` ? "border-transparent bg-primary text-primary-foreground" : "border-input hover:bg-muted"
              )}
              onClick={() => {
                setFiltroFecha(`trim${t}`);
                setRangoDesde("");
                setRangoHasta("");
                setPagina(1);
              }}
            >
              {t}T
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          <span className="text-xs font-medium text-muted-foreground">Rango:</span>
          <Input
            type="date"
            aria-label="Desde"
            title="Desde"
            className={cn("h-7 w-36 text-xs", rangoDesde && "border-primary")}
            value={rangoDesde}
            max={rangoHasta || undefined}
            onChange={(e) => {
              setRangoDesde(e.target.value);
              setAnio("todos");
              setFiltroFecha("todas");
              setPagina(1);
            }}
          />
          <span className="text-xs text-muted-foreground">a</span>
          <Input
            type="date"
            aria-label="Hasta"
            title="Hasta"
            className={cn("h-7 w-36 text-xs", rangoHasta && "border-primary")}
            value={rangoHasta}
            min={rangoDesde || undefined}
            onChange={(e) => {
              setRangoHasta(e.target.value);
              setAnio("todos");
              setFiltroFecha("todas");
              setPagina(1);
            }}
          />
          {(rangoDesde || rangoHasta) && (
            <button
              type="button"
              className="rounded-md border border-input px-2 py-1 text-xs font-medium hover:bg-muted"
              onClick={() => {
                setRangoDesde("");
                setRangoHasta("");
                setPagina(1);
              }}
            >
              Quitar rango
            </button>
          )}
        </div>
      </div>

      {/* ── Contenido principal ── */}
      <div className="min-w-0 space-y-3">
            <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-sky-50 dark:bg-sky-950/40">
                      {(
                        [
                          ["resguardo", "Resguardo"],
                          ["numero", "Nº Factura"],
                          ["serie", "Serie"],
                          ["cliente", "Cliente"],
                          ["equipo", "Equipo"],
                          ["suReferencia", "Su Ref."],
                          ["fecha", "Fecha"],
                        ] as [ColumnaFiltrable, string][]
                      ).map(([col, label]) => (
                        <TableHead key={col} className="text-[.78rem] tracking-wide uppercase">
                          <span className="inline-flex items-center">
                            {label}
                            <ColumnaFiltro opciones={opcionesColumna(col)} seleccion={filtrosColumna[col] ?? null} onAplicar={(s) => aplicarFiltroColumna(col, s)} />
                          </span>
                        </TableHead>
                      ))}
                      <TableHead className="text-[.78rem] tracking-wide uppercase">Estado</TableHead>
                      <TableHead className="text-right text-[.78rem] tracking-wide uppercase">
                        <span className="inline-flex items-center">
                          Total
                          <ColumnaFiltro opciones={opcionesColumna("total")} seleccion={filtrosColumna.total ?? null} onAplicar={(s) => aplicarFiltroColumna("total", s)} />
                        </span>
                      </TableHead>
                      <TableHead className="text-[.78rem] tracking-wide uppercase">
                        <span className="inline-flex items-center">
                          Tipo
                          <ColumnaFiltro opciones={opcionesColumna("tipo")} seleccion={filtrosColumna.tipo ?? null} onAplicar={(s) => aplicarFiltroColumna("tipo", s)} />
                        </span>
                      </TableHead>
                      <TableHead className="text-[.78rem] tracking-wide uppercase">
                        <span className="inline-flex items-center">
                          Forma de pago
                          <ColumnaFiltro opciones={opcionesColumna("formaPago")} seleccion={filtrosColumna.formaPago ?? null} onAplicar={(s) => aplicarFiltroColumna("formaPago", s)} />
                        </span>
                      </TableHead>
                      <TableHead className="text-[.78rem] tracking-wide uppercase">
                        <span className="inline-flex items-center">
                          Generada por
                          <ColumnaFiltro opciones={opcionesColumna("generadoPor")} seleccion={filtrosColumna.generadoPor ?? null} onAplicar={(s) => aplicarFiltroColumna("generadoPor", s)} />
                        </span>
                      </TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cargando &&
                      Array.from({ length: 8 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 12 }).map((__, j) => (
                            <TableCell key={j}>
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}

                    {!cargando && paginaActual.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={13} className="py-8 text-center text-muted-foreground">
                          Sin resultados
                        </TableCell>
                      </TableRow>
                    )}

                    {!cargando &&
                      paginaActual.map((f, i) => (
                        <TableRow key={`${f.resguardo}-${f.numero}-${f.tipo}-${i}`}>
                          <TableCell>
                            <ResguardoCell f={f} onVer={setResguardoDetalle} onVerVenta={setVentaVerId} />
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <FacturaBadge f={f} onEnviar={f.historica ? undefined : () => setFacturaAcciones(f)} />
                              {f.historica && (
                                <span
                                  className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                                  title="Este número se generó de verdad, pero quedó sustituido por un ciclo de rectificativa/corregida posterior. El importe solo consta en el PDF."
                                >
                                  Sustituida
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <SerieBadge numero={f.numero} />
                          </TableCell>
                          <TableCell className="max-w-[260px] truncate text-sm">
                            <span className="block truncate" title={f.cliente}>{f.cliente || "—"}</span>
                            {f.email && <span className="block max-w-[260px] truncate text-[11px] text-muted-foreground" title={`Correo de la factura: ${f.email}`}>{f.email}</span>}
                            {f.motivo && (
                              <span className="block max-w-[260px] truncate text-[11px] font-medium text-amber-700 dark:text-amber-400" title={f.motivo}>
                                Motivo: {f.motivo}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="max-w-40 truncate text-sm text-muted-foreground">{f.equipo || "—"}</TableCell>
                          <TableCell className="max-w-32 truncate text-sm text-muted-foreground" title={f.suReferencia || undefined}>{f.suReferencia || "—"}</TableCell>
                          <TableCell className="text-sm whitespace-nowrap">{formatearFecha(f.fecha)}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <EstadoBadge f={f} onClick={tipoPermiteMarcarCobrada(f.tipo) ? () => marcarComoCobrada(f) : undefined} />
                          </TableCell>
                          <TableCell className={cn("text-right text-sm font-semibold tabular-nums", montoConIva(f) < 0 && "text-destructive")}>
                            {montoConIva(f) ? euros(montoConIva(f)) : <span className="font-normal text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell>
                            <TipoBadge f={f} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {esAdmin ? (
                              <EditarFormaPagoPopover
                                f={f}
                                onActualizado={(nuevaFormaPago, nuevoBanco) => {
                                  setFacturas((prev) =>
                                    prev.map((x) =>
                                      x.resguardo === f.resguardo && x.numero === f.numero && x.tipo === f.tipo
                                        ? { ...x, formaPago: nuevaFormaPago, banco: nuevoBanco }
                                        : x
                                    )
                                  );
                                }}
                              />
                            ) : (
                              formaPagoLabel(f)
                            )}
                          </TableCell>
                          <TableCell className="text-sm whitespace-nowrap text-muted-foreground" title={f.generadoPor || "No quedó registrado"}>
                            {nombreAutor(f.generadoPor)}
                          </TableCell>
                          <TableCell className="text-nowrap">
                            <VerBoton f={f} onVer={setResguardoDetalle} onVerAlquiler={abrirAlquilerEquipo} onVerVenta={setVentaVerId} cargandoAlquiler={cargandoAlquilerEquipo} />
                            {!f.historica && (
                              <>
                                <Button variant="outline" size="icon-sm" className="mr-1" title="Enviar por correo (se puede corregir el correo del cliente)" onClick={() => setFacturaAcciones(f)}>
                                  <Send2 className="size-3.5" />
                                </Button>
                                <Button variant="outline" size="icon-sm" title="Detalle de factura" onClick={() => setFacturaAcciones(f)}>
                                  <DocumentText className="size-3.5" />
                                </Button>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-3 py-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {listaFiltrada.length} factura{listaFiltrada.length !== 1 ? "s" : ""} ·{" "}
                  <span className="text-foreground">{euros(sumaTotal)}</span>
                </span>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Filas por página:</span>
                    <Select
                      value={String(filasPorPagina)}
                      onValueChange={(v) => {
                        if (!v) return;
                        setFilasPorPagina(parseInt(v, 10));
                        setPagina(1);
                      }}
                    >
                      <SelectTrigger className="h-7 w-20 text-xs">
                        <SelectValue>{(v: string) => (v === "0" ? "Todas" : v)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {["15", "25", "50", "100", "0"].map((v) => (
                          <SelectItem key={v} value={v}>
                            {v === "0" ? "Todas" : v}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon-sm" disabled={filasPorPagina === 0 || paginaSegura <= 1} onClick={() => setPagina(1)}>
                      <ArrowLeft3 className="size-3.5" />
                    </Button>
                    <Button variant="outline" size="icon-sm" disabled={filasPorPagina === 0 || paginaSegura <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}>
                      <ArrowLeft2 className="size-3.5" />
                    </Button>
                    <span className="px-1 text-xs whitespace-nowrap text-muted-foreground">
                      {listaFiltrada.length === 0
                        ? ""
                        : filasPorPagina === 0 || totalPaginas <= 1
                          ? `Mostrando ${listaFiltrada.length}`
                          : `Página ${paginaSegura} de ${totalPaginas} (${inicio + 1}–${fin})`}
                    </span>
                    <Button variant="outline" size="icon-sm" disabled={filasPorPagina === 0 || paginaSegura >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}>
                      <ArrowRight2 className="size-3.5" />
                    </Button>
                    <Button variant="outline" size="icon-sm" disabled={filasPorPagina === 0 || paginaSegura >= totalPaginas} onClick={() => setPagina(totalPaginas)}>
                      <ArrowRight3 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
      </div>

      <DetalleFacturaDialog factura={facturaAcciones} onOpenChange={(o) => !o && setFacturaAcciones(null)} onCobrada={cargar} />
      <DetalleReparacionDialog resguardo={resguardoDetalle} onOpenChange={(o) => !o && setResguardoDetalle(null)} onActualizado={cargar} />
      <DetalleVentaDialog ventaId={ventaVerId} open={ventaVerId !== null} onOpenChange={(o) => !o && setVentaVerId(null)} onActualizado={cargar} />
      <AlquilerDetalleDialog equipo={alquilerEquipoAbierto} open={!!alquilerEquipoAbierto} onOpenChange={(o) => !o && setAlquilerEquipoAbierto(null)} />
    </div>
  );
}

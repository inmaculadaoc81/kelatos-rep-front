"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ReservarDialog } from "../stock-piezas/reservar-dialog";
import { DetalleReparacionDialogLazy as DetalleReparacionDialog } from "../reparaciones/detalle-dialog-lazy";
import { DetalleVentaDialog } from "../ventas/detalle-venta-dialog";
import { FacturaRecibidaFormDialog } from "../facturas-recibidas/factura-recibida-form-dialog";
import { FacturasEnlazadasDialog } from "../facturas-recibidas/facturas-enlazadas-dialog";
import {
  Refresh2, DocumentDownload, SearchNormal1, Calendar, Link2, Truck, TickCircle, MoneySend, Category, Clock, Warning2, Timer1, CloseCircle, Book1,
  ArrowLeft2, ArrowLeft3, ArrowRight2, ArrowRight3, DocumentUpload,
} from "@/lib/icons";
import { PedidoProveedorDialog } from "./pedido-proveedor-dialog";
import { HistorialPedidoProveedorDialog } from "./historial-pedido-proveedor-dialog";
import { HistorialPiezaDialog } from "./historial-pieza-dialog";
import { BotonJustificante } from "./boton-justificante";
import { CeldaNumeroPedido } from "./celda-numero-pedido";
import { CeldaProveedor } from "./celda-proveedor";
import { FiltroProveedor } from "./filtro-proveedor";
import { useEsSuperadmin, usePuedeSubirPedidoIA } from "@/hooks/use-es-superadmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CompraFila, ESTADOS_PLATAFORMA, ESTILO_BADGE_ESTADO, ESTILO_BADGE_PLATAFORMA, KPIS_COMPRAS_VACIOS, KpisCompras, colorProveedor, esPlataformaSinFactura, precioLegible, urlArchivoDrive, urlCarpetaDrive } from "@/lib/compras";
import type { Proveedor } from "@/app/api/proveedores/route";
import type { Empleado } from "@/app/api/empleados/route";

const FILAS_POR_PAGINA_OPCIONES = ["15", "20", "30", "40", "50", "100"];

type Vista = "" | "Pendiente" | "Pedido" | "En Tránsito" | "Recibido" | "Cancelado" | "con_problema" | "retrasado" | "sin_cliente";

const TARJETAS: { clave: keyof KpisCompras; etiqueta: string; vista: Vista; icono: typeof Truck; color: string }[] = [
  { clave: "total", etiqueta: "Todos", vista: "", icono: Category, color: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  { clave: "pendiente", etiqueta: "Pendiente", vista: "Pendiente", icono: Clock, color: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  { clave: "pedido", etiqueta: "Pedido", vista: "Pedido", icono: MoneySend, color: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  { clave: "en_transito", etiqueta: "En Tránsito", vista: "En Tránsito", icono: Truck, color: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  { clave: "recibido", etiqueta: "Recibido", vista: "Recibido", icono: TickCircle, color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  { clave: "cancelado", etiqueta: "Cancelado", vista: "Cancelado", icono: CloseCircle, color: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400" },
  { clave: "con_problema", etiqueta: "Con problema", vista: "con_problema", icono: Warning2, color: "bg-red-500/10 text-red-700 dark:text-red-400" },
  { clave: "retrasado", etiqueta: "Retrasados", vista: "retrasado", icono: Timer1, color: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  { clave: "sin_cliente", etiqueta: "Sin cliente", vista: "sin_cliente", icono: Warning2, color: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-400" },
];

function fechaCorta(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Nombre legible de quien hizo algo: de «ricardo@kelatos.com» → «Ricardo»; los nombres sin correo se dejan tal cual. */
function quien(valor: string): string {
  const v = (valor || "").trim();
  if (!v) return "";
  if (!v.includes("@")) return v;
  const local = v.split("@")[0].split(/[.\-_]/)[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : v;
}

function fechaHoraCorta(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Siguiente estado sugerido para el botón rápido de la fila (mismo criterio que accion-requerida.tsx). */
function siguienteEstado(estado: string): { estado: string; etiqueta: string; icono: typeof Truck } | null {
  if (estado === "Pedido") return { estado: "En Tránsito", etiqueta: "En tránsito", icono: Truck };
  if (estado === "En Tránsito") return { estado: "Recibido", etiqueta: "Recibido", icono: TickCircle };
  if (estado === "Pendiente") return { estado: "Pedido", etiqueta: "Pedido", icono: MoneySend };
  return null;
}

/** Barra de desplazamiento horizontal ARRIBA de la tabla (con botones), para no tener que bajar hasta el final de una tabla larga para ver las columnas de la derecha. */
function BarraDesplazamientoSuperior({ contenedor }: { contenedor: React.RefObject<HTMLDivElement | null> }) {
  const barra = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [visible, setVisible] = useState(false);
  const bloqueo = useRef(false);

  useEffect(() => {
    const desplazable = contenedor.current?.querySelector<HTMLElement>('[data-slot="table-container"]');
    if (!desplazable) return;
    const medir = () => { setAncho(desplazable.scrollWidth); setVisible(desplazable.scrollWidth > desplazable.clientWidth + 2); };
    const ro = new ResizeObserver(medir);
    ro.observe(desplazable);
    const tabla = desplazable.querySelector("table");
    if (tabla) ro.observe(tabla);
    const alDesplazar = () => {
      if (bloqueo.current) { bloqueo.current = false; return; }
      if (barra.current && barra.current.scrollLeft !== desplazable.scrollLeft) { bloqueo.current = true; barra.current.scrollLeft = desplazable.scrollLeft; }
    };
    desplazable.addEventListener("scroll", alDesplazar);
    return () => { ro.disconnect(); desplazable.removeEventListener("scroll", alDesplazar); };
  }, [contenedor]);

  const tabla = () => contenedor.current?.querySelector<HTMLElement>('[data-slot="table-container"]') ?? null;
  const mover = (dx: number) => tabla()?.scrollBy({ left: dx, behavior: "smooth" });
  const alDesplazarBarra = () => {
    const t = tabla();
    if (!t || !barra.current) return;
    if (bloqueo.current) { bloqueo.current = false; return; }
    if (t.scrollLeft !== barra.current.scrollLeft) { bloqueo.current = true; t.scrollLeft = barra.current.scrollLeft; }
  };

  if (!visible) return null;
  return (
    <div className="sticky top-0 z-20 flex items-center gap-1.5 rounded-lg border bg-card/95 px-2 py-1 shadow-sm backdrop-blur">
      <Button type="button" variant="outline" size="icon" className="size-7 shrink-0" onClick={() => tabla()?.scrollTo({ left: 0, behavior: "smooth" })} title="Ir al inicio de la tabla"><ArrowLeft3 className="size-3.5" /></Button>
      <Button type="button" variant="outline" size="icon" className="size-7 shrink-0" onClick={() => mover(-400)} title="Desplazar a la izquierda"><ArrowLeft2 className="size-3.5" /></Button>
      <div ref={barra} onScroll={alDesplazarBarra} className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden" style={{ height: 14 }}>
        <div style={{ width: ancho, height: 1 }} />
      </div>
      <Button type="button" variant="outline" size="icon" className="size-7 shrink-0" onClick={() => mover(400)} title="Desplazar a la derecha"><ArrowRight2 className="size-3.5" /></Button>
      <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 gap-1 text-xs" onClick={() => tabla()?.scrollTo({ left: tabla()?.scrollWidth ?? 0, behavior: "smooth" })} title="Ir a la columna Acciones (final de la tabla)">
        Acciones <ArrowRight3 className="size-3.5" />
      </Button>
    </div>
  );
}

export default function ComprasPage() {
  const esSuperadmin = useEsSuperadmin();
  const { puede: puedeIA, cargada: sesionCargada } = usePuedeSubirPedidoIA();
  const puedeSubirPedidoIA = sesionCargada && puedeIA;
  const [resguardoDetalle, setResguardoDetalle] = useState<string | null>(null);
  const [ventaDetalleId, setVentaDetalleId] = useState<string | null>(null);
  const [reservaEntrada, setReservaEntrada] = useState<{ referencia: string; nombre?: string } | null>(null);
  const [piezaHistorial, setPiezaHistorial] = useState<CompraFila | null>(null);
  const [carpetaJustificantes, setCarpetaJustificantes] = useState<string | null>(null);
  const [borradorFactura, setBorradorFactura] = useState<CompraFila | null>(null);
  const [facturasDePedido, setFacturasDePedido] = useState<CompraFila | null>(null);
  const [compras, setCompras] = useState<CompraFila[]>([]);
  const [total, setTotal] = useState(0);
  const [kpis, setKpis] = useState<KpisCompras>(KPIS_COMPRAS_VACIOS);
  const [vista, setVista] = useState<Vista>("");
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorIds, setProveedorIds] = useState<string[]>([]);
  // Embudos de cabecera de la tabla: cuántos hay puestos y la señal para quitarlos desde «Quitar filtros».
  const [columnasFiltradas, setColumnasFiltradas] = useState(0);
  const [reinicioFiltros, setReinicioFiltros] = useState(0);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [compradoPor, setCompradoPor] = useState<string>("");
  const [orden, setOrden] = useState<"" | "fechaEstimadaAsc">("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [pagina, setPagina] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(50);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [pedidoProveedorAbierto, setPedidoProveedorAbierto] = useState(false);
  const [historialPedidoProveedorAbierto, setHistorialPedidoProveedorAbierto] = useState(false);
  const consulta = useRef(0);
  const contenedorTabla = useRef<HTMLDivElement>(null);
  const [exportando, setExportando] = useState(false);

  /** Exporta a Excel TODOS los pedidos que cumplen los filtros activos (no solo la página visible). */
  async function exportarExcel() {
    setExportando(true);
    try {
      const res = await fetch(`/api/compras?${parametros(1, 2000).toString()}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error");
      const filas: CompraFila[] = data.compras;
      if (filas.length === 0) { toast.error("No hay pedidos con estos filtros"); return; }
      const fecha = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d; };
      const negrita = (v: string) => ({ value: v, fontWeight: "bold" as const });
      const cab = ["Pedido", "Origen", "Resguardo / Venta", "Cliente", "Equipo", "Proveedor", "Plataforma", "Descripción", "Nº de pedido", "Precio total (€)", "Comprado por", "Creado por", "Fecha pedido", "Fecha estimada", "Fecha recepción", "Estado", "Estado plataforma", "Verificado por", "Fecha verificación", "Recibido por", "Problema", "Enlace"].map(negrita);
      const cel = (v: string | number | Date, extra: Record<string, unknown> = {}) => (v === "" ? null : { value: v, ...extra });
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const datos = [
        cab,
        ...filas.map((c) => [
          cel(c.pedidoId), cel(c.origen === "venta" ? "Venta" : c.origen === "stock" ? "Stock" : "Reparación"), cel(c.resguardo), cel(c.clienteNombre), cel(c.equipoModelo),
          cel(c.proveedorNombre || c.proveedorOtro), cel(c.plataforma), cel(c.descripcion), cel(c.numeroPedido),
          c.costo === null ? null : { value: c.costo, format: "#,##0.00" }, cel(c.compradoPor), cel(c.creadoPor),
          cel(fecha(c.fechaPedido), { format: "dd/mm/yyyy" }), cel(fecha(c.fechaEstimada), { format: "dd/mm/yyyy" }), cel(fecha(c.fechaRecepcion), { format: "dd/mm/yyyy" }),
          cel(c.estado), cel(c.estadoPlataforma), cel(c.estadoPlataformaPor), cel(fecha(c.estadoPlataformaEn), { format: "dd/mm/yyyy hh:mm" }), cel(c.recibidoPor), cel(c.problemaTipo), cel(c.enlace),
        ]),
      ];
      await writeExcelFile(datos as never, { columns: [12, 11, 14, 24, 28, 16, 14, 36, 22, 11, 14, 13, 13, 14, 14, 16, 24, 17, 24, 14, 40].map((width) => ({ width })) }).toFile(`pedidos-compras-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(`Exportados ${filas.length} pedidos`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo exportar");
    } finally {
      setExportando(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    fetch("/api/proveedores")
      .then((r) => r.json())
      .then((d) => { if (d.ok) setProveedores(d.proveedores); })
      .catch(() => {});
    fetch("/api/empleados")
      .then((r) => r.json())
      .then((d) => { if (d.ok) setEmpleados(d.empleados); })
      .catch(() => {});
  }, []);

  const parametros = useCallback(
    (pag: number, porPagina: number) => {
      const p = new URLSearchParams({ pagina: String(pag), porPagina: String(porPagina) });
      if (vista === "con_problema") p.set("estado", "Problema,Pieza Rota,Pieza Defectuosa,Pieza No Válida");
      else if (vista === "retrasado") p.set("retrasado", "true");
      else if (vista === "sin_cliente") p.set("sinCliente", "true");
      else if (vista) p.set("estado", vista);
      if (proveedorIds.length) p.set("proveedorId", proveedorIds.join(","));
      if (compradoPor) p.set("compradoPor", compradoPor);
      if (fechaDesde) p.set("fechaDesde", fechaDesde);
      if (fechaHasta) p.set("fechaHasta", fechaHasta);
      if (orden) p.set("orden", orden);
      if (busquedaAplicada.trim()) p.set("busqueda", busquedaAplicada.trim());
      return p;
    },
    [vista, proveedorIds, compradoPor, fechaDesde, fechaHasta, orden, busquedaAplicada]
  );

  // Cualquier filtro (no la página en sí) vuelve a la página 1 — si no, se
  // podría quedar viendo la página 4 de un filtro que ya no tiene 4 páginas.
  useEffect(() => {
    setPagina(1);
  }, [vista, proveedorIds, compradoPor, fechaDesde, fechaHasta, orden, busquedaAplicada, filasPorPagina]);

  const cargar = useCallback(
    async () => {
      const id = ++consulta.current;
      setCargando(true);
      setError(null);
      try {
        const res = await fetch(`/api/compras?${parametros(pagina, filasPorPagina).toString()}`);
        const data = await res.json();
        if (id !== consulta.current) return;
        if (!data.ok) throw new Error(data.error || "Error desconocido");
        setCompras(data.compras as CompraFila[]);
        setTotal(data.total as number);
        setKpis(data.kpis as KpisCompras);
        setCarpetaJustificantes((data.justificantesCarpeta as string | null) ?? null);
      } catch (e) {
        if (id === consulta.current) setError(e instanceof Error ? e.message : "Error desconocido");
      } finally {
        if (id === consulta.current) setCargando(false);
      }
    },
    [parametros, pagina, filasPorPagina]
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  const totalPaginas = Math.max(1, Math.ceil(total / filasPorPagina));
  const inicio = total === 0 ? 0 : (pagina - 1) * filasPorPagina;
  const fin = Math.min(inicio + filasPorPagina, total);

  async function recibirPedidoStock(c: CompraFila) {
    setEnviando(c.pedidoId);
    try {
      const res = await fetch(`/api/stock-piezas/pedidos/${encodeURIComponent(c.pedidoId.replace(/^STK-/, ""))}/recibido`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      const auto = (data.reservadas || []) as { pedidoRef: string; cliente: string | null; descripcion: string }[];
      toast.success(auto.length ? `Pedido recibido y reservado automáticamente para: ${auto.map((a) => `${a.cliente || a.pedidoRef} (${a.descripcion})`).join(", ")}` : "Pedido recibido: unidades sumadas al stock", auto.length ? { duration: 10000 } : undefined);
      cargar();
      // Aviso: si hay pedidos de clientes en espera de esta pieza, se ofrece reservarla para ellos.
      try {
        const cand = await fetch(`/api/stock-reservas/candidatos?referencia=${encodeURIComponent(c.piezaId)}`).then((r) => r.json());
        if (cand.ok && cand.candidatos?.length > 0) setReservaEntrada({ referencia: c.piezaId, nombre: c.equipoModelo });
      } catch { /* el aviso es opcional */ }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(null);
    }
  }

  async function cambiarEstado(pedidoId: string, nuevoEstado: string) {
    setEnviando(pedidoId);
    try {
      const res = await fetch("/api/pedidos/cambiar-estado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedidos: [pedidoId], estado: nuevoEstado }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(`Pedido actualizado a "${nuevoEstado}"`);
      cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(null);
    }
  }

  // "Estado plataforma" — anotación manual de lo que dice la página de
  // seguimiento del proveedor/mensajería (sin integración automática con
  // ningún proveedor). Petición del usuario, 2026-10-07: dos columnas más
  // en Compras para detectar pedidos marcados "Recibido" internamente sin
  // que la plataforma confirme la entrega. Actualización local (no hace
  // falta recargar toda la tabla por anotar un solo campo).
  const [actualizandoPlataforma, setActualizandoPlataforma] = useState<string | null>(null);
  async function actualizarEstadoPlataforma(pedidoId: string, estadoPlataforma: string) {
    setActualizandoPlataforma(pedidoId);
    try {
      const res = await fetch(`/api/pedidos/${pedidoId}/estado-plataforma`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estadoPlataforma }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setCompras((prev) => prev.map((c) => (c.pedidoId === pedidoId ? { ...c, estadoPlataforma, estadoPlataformaPor: estadoPlataforma ? (data.pedido?.estado_plataforma_por ?? "") : "", estadoPlataformaEn: estadoPlataforma ? new Date().toISOString() : null } : c)));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setActualizandoPlataforma(null);
    }
  }

  const hayFiltros = !!(vista || busqueda || fechaDesde || fechaHasta || proveedorIds.length || compradoPor || orden || columnasFiltradas);

  function quitarFiltros() {
    setVista("");
    setBusqueda("");
    setBusquedaAplicada("");
    setProveedorIds([]);
    setCompradoPor("");
    setOrden("");
    setFechaDesde("");
    setFechaHasta("");
    setReinicioFiltros((n) => n + 1);
  }

  return (
    <div className="space-y-3 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">Compras</h1>
          <p className="text-sm text-muted-foreground">Pedidos de piezas registrados desde Reparaciones — proveedor, enlace de compra y estado de cada uno</p>
        </div>
        <div className="flex items-center gap-2">
          {puedeSubirPedidoIA && (
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setPedidoProveedorAbierto(true)}>
              <DocumentUpload className="size-4" /> Subir pedido con IA
            </Button>
          )}
          {carpetaJustificantes && (
            <Button variant="outline" size="sm" className="h-8 gap-1.5" nativeButton={false} render={<a href={urlCarpetaDrive(carpetaJustificantes)} target="_blank" rel="noopener noreferrer" />} title="Abrir en Drive la carpeta con los justificantes de los pedidos">
              <Link2 className="size-4" /> Justificantes en Drive
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={exportarExcel} disabled={exportando || cargando} title="Descargar en Excel los pedidos que cumplen los filtros actuales">
            <DocumentDownload className="size-4" /> {exportando ? "Exportando…" : "Exportar Excel"}
          </Button>
          <Button variant="outline" size="icon" className="size-8" onClick={() => setHistorialPedidoProveedorAbierto(true)} title="Historial de Subir pedido con IA">
            <Clock className="size-4" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" onClick={() => cargar()} title="Actualizar">
            <Refresh2 className={`size-4 ${cargando ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-9">
        {TARJETAS.map((t) => {
          const activa = vista === t.vista;
          return (
            <button
              key={t.clave}
              type="button"
              aria-pressed={activa}
              onClick={() => setVista(activa ? "" : t.vista)}
              className={`flex items-center gap-2.5 rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 ${activa ? "ring-2 ring-primary/50" : ""}`}
            >
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-md ${t.color}`}>
                <t.icono className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs text-muted-foreground">{t.etiqueta}</span>
                <span className="block text-lg leading-tight font-semibold tabular-nums">{cargando && !compras.length ? "…" : kpis[t.clave].toLocaleString("es-ES")}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm">
          <SearchNormal1 className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar pedido, resguardo, cliente, nº de pedido…" className="h-8 pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <Select value={proveedorIds.length > 1 ? "Varios" : proveedorIds[0] || "Todos"} onValueChange={(v) => { if (v !== "Varios") setProveedorIds(v && v !== "Todos" ? [v] : []); }}>
          <SelectTrigger className="h-8 w-40">
            <SelectValue placeholder="Proveedor">
              {(v: string) => (v === "Varios" ? `Varios (${proveedorIds.length})` : v === "Todos" ? "Todos los proveedores" : proveedores.find((p) => p.proveedorId === v)?.nombre || "Proveedor")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Todos">Todos los proveedores</SelectItem>
            {proveedorIds.length > 1 && <SelectItem value="Varios">Varios ({proveedorIds.length})</SelectItem>}
            {proveedores.map((p) => (
              <SelectItem key={p.proveedorId} value={p.proveedorId}>{p.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={compradoPor || "Todos"} onValueChange={(v) => setCompradoPor(v && v !== "Todos" ? v : "")}>
          <SelectTrigger className="h-8 w-40"><SelectValue placeholder="Comprado por" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Todos">Cualquiera</SelectItem>
            {empleados.map((e) => (
              <SelectItem key={e.empleadoId} value={e.nombre}>{e.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={orden || "recientes"} onValueChange={(v) => setOrden(v === "fechaEstimadaAsc" ? "fechaEstimadaAsc" : "")}>
          <SelectTrigger className="h-8 w-44"><SelectValue placeholder="Orden" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recientes">Pedidos más recientes</SelectItem>
            <SelectItem value="fechaEstimadaAsc">Llegada más próxima</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <Calendar className="size-3.5 text-muted-foreground" />
          <Input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="h-8 w-36" title="Fecha de pedido desde" />
          <span className="text-muted-foreground">-</span>
          <Input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="h-8 w-36" title="Fecha de pedido hasta" />
        </div>
        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={quitarFiltros} disabled={!hayFiltros} title="Quitar la búsqueda, la tarjeta elegida y todos los filtros">
          <CloseCircle className="size-4" /> Quitar filtros
        </Button>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">Error al cargar: {error}</div>}

      <BarraDesplazamientoSuperior contenedor={contenedorTabla} />
      <div ref={contenedorTabla} className="overflow-x-auto rounded-lg border bg-card">
        <Table reinicio={reinicioFiltros} onFiltrosCambio={setColumnasFiltradas}>
          <TableHeader>
            <TableRow>
              <TableHead>Pedido</TableHead>
              <TableHead>Cliente / Equipo</TableHead>
              <TableHead sinFiltro>
                Proveedor
                <FiltroProveedor proveedores={proveedores} seleccion={proveedorIds} onCambio={setProveedorIds} />
              </TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Nº de pedido</TableHead>
              <TableHead>Precio total</TableHead>
              <TableHead>Comprado por</TableHead>
              <TableHead>Creado por</TableHead>
              <TableHead>Fecha pedido</TableHead>
              <TableHead>Fecha estimada</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Estado plataforma</TableHead>
              <TableHead>Recepción</TableHead>
              <TableHead>Enlace</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 14 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))}
            {!cargando && compras.length === 0 && (
              <TableRow>
                <TableCell colSpan={15} className="py-8 text-center text-muted-foreground">
                  Ningún pedido de piezas coincide con los filtros
                </TableCell>
              </TableRow>
            )}
            {!cargando &&
              compras.map((c) => {
                const sig = siguienteEstado(c.estado);
                return (
                  <TableRow
                    key={c.pedidoId}
                    className={c.resguardo || c.origen === "stock" ? "cursor-pointer hover:bg-muted/40" : undefined}
                    onClick={c.origen === "stock" ? () => setPiezaHistorial(c) : c.resguardo ? () => (c.origen === "venta" ? setVentaDetalleId(c.resguardo) : setResguardoDetalle(c.resguardo)) : undefined}
                    title={c.origen === "stock" ? "Ver el historial de compras de esta pieza" : c.resguardo ? (c.origen === "venta" ? `Abrir pedido de venta ${c.resguardo}` : `Abrir resguardo ${c.resguardo}`) : undefined}
                  >
                    <TableCell className="whitespace-nowrap font-mono text-xs">{c.pedidoId}</TableCell>
                    <TableCell className="max-w-48">
                      {c.origen === "stock" ? (
                        <div>
                          <span className="block truncate text-sm font-medium">Stock de tienda</span>
                          <span className="block truncate text-xs text-muted-foreground">{c.equipoModelo}</span>
                        </div>
                      ) : c.resguardo ? (
                        <div>
                          <span className="block truncate text-sm font-medium">{c.clienteNombre || c.resguardo}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {c.origen === "venta" ? "Venta de piezas" : c.resguardo}{c.equipoModelo ? ` · ${c.equipoModelo}` : ""}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {esSuperadmin ? (
                        <CeldaProveedor
                          pedidoId={c.pedidoId}
                          nombre={c.proveedorNombre}
                          proveedores={proveedores}
                          onGuardado={(id, nuevo) => setCompras((prev) => prev.map((x) => (x.pedidoId === c.pedidoId ? { ...x, proveedorId: id, proveedorNombre: nuevo, proveedorOtro: "" } : x)))}
                        >
                          <span className={c.proveedorNombre ? `inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${colorProveedor(c.proveedorNombre)}` : "text-muted-foreground"}>
                            {c.proveedorNombre || "—"}
                          </span>
                          {c.plataforma && <span className="text-[10px] text-muted-foreground">vía {c.plataforma}</span>}
                          {esPlataformaSinFactura(c.plataforma) && <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400">Sin factura</span>}
                        </CeldaProveedor>
                      ) : c.proveedorNombre ? (
                        <span className="inline-flex flex-col items-start gap-0.5">
                          <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${colorProveedor(c.proveedorNombre)}`}>
                            {c.proveedorNombre}
                          </span>
                          {c.plataforma && <span className="text-[10px] text-muted-foreground">vía {c.plataforma}</span>}
                          {esPlataformaSinFactura(c.plataforma) && <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400">Sin factura</span>}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56 truncate text-sm" title={c.descripcion}>{c.descripcion || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {esSuperadmin ? (
                        <CeldaNumeroPedido
                          pedidoId={c.pedidoId}
                          numero={c.numeroPedido || ""}
                          onGuardado={(nuevo) => setCompras((prev) => prev.map((x) => (x.pedidoId === c.pedidoId ? { ...x, numeroPedido: nuevo } : x)))}
                        />
                      ) : (
                        c.numeroPedido || "—"
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums">{precioLegible(c.costo) || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{c.compradoPor || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{c.creadoPor || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fechaCorta(c.fechaPedido)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {fechaCorta(c.fechaEstimada)}
                      {c.retrasado && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-medium text-orange-600 dark:text-orange-400" title="Debería haber llegado y sigue sin recibirse">
                          <Timer1 className="size-3" /> Retrasado
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${ESTILO_BADGE_ESTADO[c.estado] || "border-muted-foreground/30 text-muted-foreground"}`}>
                        {c.estado || "—"}
                      </span>
                      {c.estado === "Recibido" && (
                        <span className="mt-0.5 block whitespace-nowrap text-[10px] text-muted-foreground" title={c.recibidoPor ? `Marcado como recibido por ${c.recibidoPor}` : "Sin registrar quién lo marcó como recibido"}>
                          {c.recibidoPor ? `Recibió ${quien(c.recibidoPor)}` : "Recibió: sin registrar"}
                          {c.fechaRecepcion ? ` · ${fechaHoraCorta(c.fechaRecepcion)}` : ""}
                        </span>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {c.origen !== "reparacion" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <Select
                          value={c.estadoPlataforma || "SinRevisar"}
                          onValueChange={(v) => actualizarEstadoPlataforma(c.pedidoId, v && v !== "SinRevisar" ? v : "")}
                        >
                          <SelectTrigger
                            disabled={actualizandoPlataforma === c.pedidoId}
                            className={`h-7 w-auto gap-1 border px-2 text-xs font-medium ${ESTILO_BADGE_PLATAFORMA[c.estadoPlataforma] || "border-muted-foreground/30 text-muted-foreground"}`}
                          >
                            <SelectValue>{(v: string) => (v === "SinRevisar" ? "Sin revisar" : v)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="SinRevisar">Sin revisar</SelectItem>
                            {ESTADOS_PLATAFORMA.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                      {c.origen === "reparacion" && c.estadoPlataforma && (
                        <span className="mt-0.5 block whitespace-nowrap text-[10px] text-muted-foreground" title={c.estadoPlataformaPor ? `Verificado por ${c.estadoPlataformaPor}` : "Anotado antes de que se guardara quién lo verificó"}>
                          {c.estadoPlataformaPor ? `Verificó ${quien(c.estadoPlataformaPor)}` : "Verificó: sin registrar"}
                          {c.estadoPlataformaEn ? ` · ${fechaHoraCorta(c.estadoPlataformaEn)}` : ""}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.origen !== "reparacion" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : c.estado === "Recibido" ? (
                        c.estadoPlataforma === "Entregado" ? (
                          <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-medium text-emerald-700 dark:text-emerald-400" title="Recepción interna y plataforma coinciden">
                            <TickCircle className="size-3.5" />
                            <TickCircle className="size-3.5" />
                            <span className="ml-0.5">Confirmado</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-destructive" title="Marcado Recibido pero la plataforma no confirma la entrega — revisar">
                            <Warning2 className="size-3.5" /> Sin confirmar en plataforma
                          </span>
                        )
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {c.enlace ? (
                        <Button size="sm" variant="ghost" className="h-7 gap-1" nativeButton={false} render={<a href={c.enlace} target="_blank" rel="noopener noreferrer" />}>
                          <Link2 className="size-3.5" /> Abrir
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        <BotonJustificante justificantes={c.justificantes} />
                        {c.origen === "venta" ? (
                          c.justificantes.length === 0 && <span className="text-muted-foreground">—</span>
                        ) : c.origen === "stock" ? (
                          <>
                            {(c.estado === "En Tránsito" || c.estado === "Pedido") && (
                              <Button size="sm" variant="outline" className="h-7 gap-1" disabled={enviando === c.pedidoId} onClick={() => recibirPedidoStock(c)} title="Marcar recibido: suma las unidades al stock">
                                <TickCircle className="size-3.5" /> Recibido
                              </Button>
                            )}
                            <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => setPiezaHistorial(c)} title="Historial de compras de esta pieza">
                              <Clock className="size-3.5" /> Historial
                            </Button>
                          </>
                        ) : (
                          <>
                            {sig && (
                              <Button size="sm" variant="outline" className="h-7 gap-1" disabled={enviando === c.pedidoId} onClick={() => cambiarEstado(c.pedidoId, sig.estado)}>
                                <sig.icono className="size-3.5" /> {sig.etiqueta}
                              </Button>
                            )}
                            {c.facturasCount > 0 && (
                              <Button size="sm" variant="outline" className="h-7 gap-1 border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400" onClick={() => setFacturasDePedido(c)} title="Ver las facturas del Libro de Compras enlazadas a este pedido">
                                <Book1 className="size-3.5" /> Facturas ({c.facturasCount})
                              </Button>
                            )}
                            {c.estado === "Recibido" && c.proveedorId && c.facturasCount === 0 && !esPlataformaSinFactura(c.plataforma) && (
                              <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => setBorradorFactura(c)} title="Registrar la factura de este pedido en el Libro de Compras">
                                <Book1 className="size-3.5" /> Registrar factura
                              </Button>
                            )}
                            {!sig && c.facturasCount === 0 && !(c.estado === "Recibido" && c.proveedorId && !esPlataformaSinFactura(c.plataforma)) && <span className="text-muted-foreground">—</span>}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-3 py-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {total.toLocaleString("es-ES")} pedido{total !== 1 ? "s" : ""}
          </span>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Filas por página:</span>
              <Select value={String(filasPorPagina)} onValueChange={(v) => { if (v) setFilasPorPagina(parseInt(v, 10)); }}>
                <SelectTrigger className="h-7 w-20 text-xs">
                  <SelectValue>{(v: string) => v}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {FILAS_POR_PAGINA_OPCIONES.map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon-sm" disabled={pagina <= 1} onClick={() => setPagina(1)}>
                <ArrowLeft3 className="size-3.5" />
              </Button>
              <Button variant="outline" size="icon-sm" disabled={pagina <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}>
                <ArrowLeft2 className="size-3.5" />
              </Button>
              <span className="px-1 text-xs whitespace-nowrap text-muted-foreground">
                {total === 0 ? "" : `Página ${pagina} de ${totalPaginas} (${inicio + 1}–${fin})`}
              </span>
              <Button variant="outline" size="icon-sm" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}>
                <ArrowRight2 className="size-3.5" />
              </Button>
              <Button variant="outline" size="icon-sm" disabled={pagina >= totalPaginas} onClick={() => setPagina(totalPaginas)}>
                <ArrowRight3 className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <DetalleReparacionDialog
        resguardo={resguardoDetalle}
        onOpenChange={(open) => !open && setResguardoDetalle(null)}
        onActualizado={cargar}
      />

      <DetalleVentaDialog
        ventaId={ventaDetalleId}
        open={!!ventaDetalleId}
        onOpenChange={(open) => !open && setVentaDetalleId(null)}
        onActualizado={cargar}
      />

      <FacturasEnlazadasDialog
        tipo="pedido"
        id={facturasDePedido?.pedidoId ?? null}
        titulo={`Facturas del pedido ${facturasDePedido?.pedidoId ?? ""}`}
        open={!!facturasDePedido}
        onOpenChange={(o) => !o && setFacturasDePedido(null)}
        onCambio={cargar}
      />

      <FacturaRecibidaFormDialog
        facturaExistente={null}
        open={!!borradorFactura}
        onOpenChange={(o) => !o && setBorradorFactura(null)}
        borrador={borradorFactura ? {
          proveedorId: borradorFactura.proveedorId, pedidoId: borradorFactura.pedidoId,
          baseImponible: borradorFactura.costo ?? 0, importeTotal: borradorFactura.costo ?? 0,
        } : undefined}
        onGuardado={() => { setBorradorFactura(null); cargar(); }}
      />

      <PedidoProveedorDialog
        open={pedidoProveedorAbierto}
        onOpenChange={setPedidoProveedorAbierto}
        onRegistrado={cargar}
      />

      <ReservarDialog referencia={reservaEntrada?.referencia ?? null} nombre={reservaEntrada?.nombre} entrada onOpenChange={(o) => { if (!o) setReservaEntrada(null); }} />
      <HistorialPiezaDialog
        referencia={piezaHistorial?.piezaId ?? null}
        nombre={piezaHistorial?.equipoModelo ?? ""}
        resaltarId={piezaHistorial?.pedidoId.replace(/^STK-/, "")}
        onOpenChange={(open) => !open && setPiezaHistorial(null)}
      />

      <HistorialPedidoProveedorDialog
        open={historialPedidoProveedorAbierto}
        onOpenChange={setHistorialPedidoProveedorAbierto}
      />
    </div>
  );
}

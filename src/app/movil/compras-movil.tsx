"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown2, ArrowLeft2, ArrowRight2, Book1, Clock, CloseCircle, DocumentDownload, DocumentUpload, Filter, Link2, Refresh2, SearchNormal1, TickCircle, Timer1, Warning2,
} from "@/lib/icons";
import { useEsSuperadmin, usePuedeSubirPedidoIA } from "@/hooks/use-es-superadmin";
import { PedidoProveedorDialog } from "@/app/(app)/compras/pedido-proveedor-dialog";
import { HistorialPedidoProveedorDialog } from "@/app/(app)/compras/historial-pedido-proveedor-dialog";
import { HistorialPiezaDialog } from "@/app/(app)/compras/historial-pieza-dialog";
import { BotonJustificante } from "@/app/(app)/compras/boton-justificante";
import { CeldaNumeroPedido } from "@/app/(app)/compras/celda-numero-pedido";
import { CeldaProveedor } from "@/app/(app)/compras/celda-proveedor";
import { ReservarDialog } from "@/app/(app)/stock-piezas/reservar-dialog";
import { DetalleReparacionDialogLazy as DetalleReparacionDialog } from "@/app/(app)/reparaciones/detalle-dialog-lazy";
import { DetalleVentaDialog } from "@/app/(app)/ventas/detalle-venta-dialog";
import { FacturaRecibidaFormDialog } from "@/app/(app)/facturas-recibidas/factura-recibida-form-dialog";
import { FacturasEnlazadasDialog } from "@/app/(app)/facturas-recibidas/facturas-enlazadas-dialog";
import {
  FILAS_POR_PAGINA_OPCIONES, TARJETAS, Vista, exportarComprasExcel, fechaCorta, fechaHoraCorta, parametrosCompras, quien, siguienteEstado,
} from "@/app/(app)/compras/compartido";
import {
  CompraFila, ESTADOS_PLATAFORMA, ESTILO_BADGE_ESTADO, ESTILO_BADGE_PLATAFORMA, KPIS_COMPRAS_VACIOS, KpisCompras, colorProveedor, esPlataformaSinFactura, precioLegible, urlCarpetaDrive,
} from "@/lib/compras";
import type { Proveedor } from "@/app/api/proveedores/route";
import type { Empleado } from "@/app/api/empleados/route";
import { sesionCaducada } from "@/lib/movil-sesion";

const salir = async () => {
  await signOut({ redirect: false });
  window.location.href = "/movil/entrar";
};

// text-base (16 px): con menos, iPhone hace zoom al tocar el campo.
const CAMPO = "h-10 w-full rounded-lg border border-input bg-background px-2 text-base";

const textoRecepcion = (c: CompraFila) =>
  c.origen !== "reparacion" || c.estado !== "Recibido" ? "—" : c.estadoPlataforma === "Entregado" ? "Confirmado" : "Sin confirmar en plataforma";

/** Los mismos filtros que los embudos de las columnas de la tabla: actúan sobre los pedidos de la página que se está viendo. */
const COLUMNAS: { titulo: string; valor: (c: CompraFila) => string }[] = [
  { titulo: "Pedido", valor: (c) => c.pedidoId },
  { titulo: "Cliente / Equipo", valor: (c) => (c.origen === "stock" ? "Stock de tienda" : c.clienteNombre || c.resguardo) },
  { titulo: "Descripción", valor: (c) => c.descripcion },
  { titulo: "Nº de pedido", valor: (c) => c.numeroPedido },
  { titulo: "Precio total", valor: (c) => precioLegible(c.costo) },
  { titulo: "Comprado por", valor: (c) => c.compradoPor },
  { titulo: "Creado por", valor: (c) => c.creadoPor },
  { titulo: "Fecha pedido", valor: (c) => fechaCorta(c.fechaPedido) },
  { titulo: "Fecha estimada", valor: (c) => fechaCorta(c.fechaEstimada) },
  { titulo: "Estado", valor: (c) => c.estado },
  { titulo: "Estado plataforma", valor: (c) => (c.origen !== "reparacion" ? "—" : c.estadoPlataforma || "Sin revisar") },
  { titulo: "Recepción", valor: textoRecepcion },
  { titulo: "Enlace", valor: (c) => (c.enlace ? "Con enlace" : "Sin enlace") },
];
const valorColumna = (col: (typeof COLUMNAS)[number], c: CompraFila) => col.valor(c) || "(vacío)";

/** Desplegable con casillas (proveedor y filtros de columna). Sin nada marcado se ve todo. */
function ListaFiltro({ titulo, opciones, seleccion, onCambio }: {
  titulo: string; opciones: { id: string; nombre: string }[]; seleccion: string[]; onCambio: (ids: string[]) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");
  const visibles = opciones.filter((o) => o.nombre.toLowerCase().includes(busca.trim().toLowerCase()));
  return (
    <div className="rounded-lg border">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="flex min-h-10 w-full items-center justify-between gap-2 px-3 text-left text-sm">
        <span className="min-w-0 truncate">{titulo}{seleccion.length > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{seleccion.length}</span>}</span>
        <ArrowDown2 className={`size-4 shrink-0 ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="space-y-2 border-t p-2">
          {opciones.length > 8 && <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar…" className="h-10 text-base" />}
          <div className="max-h-56 overflow-y-auto">
            {visibles.map((o) => (
              <label key={o.id} className="flex min-h-10 items-center gap-2 px-1 text-sm">
                <Checkbox checked={seleccion.includes(o.id)} onCheckedChange={(v) => onCambio(v === true ? [...seleccion, o.id] : seleccion.filter((x) => x !== o.id))} />
                <span className="min-w-0 break-words">{o.nombre}</span>
              </label>
            ))}
            {visibles.length === 0 && <p className="px-1 py-2 text-xs text-muted-foreground">Sin valores</p>}
          </div>
          {seleccion.length > 0 && <Button variant="ghost" size="sm" onClick={() => onCambio([])}>Quitar filtro</Button>}
        </div>
      )}
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm break-words">{children || "—"}</dd>
    </div>
  );
}

export function ComprasMovil({ nombre }: { nombre: string }) {
  const esSuperadmin = useEsSuperadmin();
  const { puede, cargada } = usePuedeSubirPedidoIA();

  const [compras, setCompras] = useState<CompraFila[]>([]);
  const [total, setTotal] = useState(0);
  const [kpis, setKpis] = useState<KpisCompras>(KPIS_COMPRAS_VACIOS);
  const [carpeta, setCarpeta] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [vista, setVista] = useState<Vista>("");
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [proveedorIds, setProveedorIds] = useState<string[]>([]);
  const [compradoPor, setCompradoPor] = useState("");
  const [orden, setOrden] = useState<"" | "fechaEstimadaAsc">("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [columnas, setColumnas] = useState<Record<string, string[]>>({});
  const [pagina, setPagina] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(50);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);

  const [subir, setSubir] = useState(false);
  const [historialIA, setHistorialIA] = useState(false);
  const [resguardoDetalle, setResguardoDetalle] = useState<string | null>(null);
  const [ventaDetalleId, setVentaDetalleId] = useState<string | null>(null);
  const [piezaHistorial, setPiezaHistorial] = useState<CompraFila | null>(null);
  const [borradorFactura, setBorradorFactura] = useState<CompraFila | null>(null);
  const [facturasDePedido, setFacturasDePedido] = useState<CompraFila | null>(null);
  const [reservaEntrada, setReservaEntrada] = useState<{ referencia: string; nombre?: string } | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const consulta = useRef(0);

  useEffect(() => {
    if (sesionCaducada()) { void salir(); return; }
    fetch("/api/proveedores").then((r) => r.json()).then((d) => { if (d.ok) setProveedores(d.proveedores); }).catch(() => {});
    fetch("/api/empleados").then((r) => r.json()).then((d) => { if (d.ok) setEmpleados(d.empleados); }).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaAplicada(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const parametros = useCallback(
    (pag: number, porPagina: number) => parametrosCompras({ vista, proveedorIds, compradoPor, fechaDesde, fechaHasta, orden, busqueda: busquedaAplicada }, pag, porPagina),
    [vista, proveedorIds, compradoPor, fechaDesde, fechaHasta, orden, busquedaAplicada]
  );

  // Cualquier filtro vuelve a la página 1.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPagina(1);
  }, [vista, proveedorIds, compradoPor, fechaDesde, fechaHasta, orden, busquedaAplicada, filasPorPagina]);

  const cargar = useCallback(async () => {
    const id = ++consulta.current;
    setCargando(true);
    setError("");
    try {
      const data = await fetch(`/api/compras?${parametros(pagina, filasPorPagina).toString()}`).then((r) => r.json());
      if (id !== consulta.current) return;
      if (!data.ok) throw new Error(data.error || "No se pudo cargar");
      setCompras(data.compras);
      setTotal(data.total);
      setKpis(data.kpis);
      setCarpeta(data.justificantesCarpeta ?? null);
    } catch (e) {
      if (id === consulta.current) setError(e instanceof Error ? e.message : "No se pudo cargar");
    } finally {
      if (id === consulta.current) setCargando(false);
    }
  }, [parametros, pagina, filasPorPagina]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function enviar(pedidoId: string, url: string, cuerpo: unknown, alTerminar: (data: Record<string, unknown>) => void) {
    setEnviando(pedidoId);
    try {
      const data = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }).then((r) => r.json());
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      alTerminar(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(null);
    }
  }

  const cambiarEstado = (c: CompraFila, estado: string) => {
    if (!window.confirm(`¿Marcar ${c.pedidoId} como "${estado}"?`)) return; // en el móvil es fácil tocar sin querer
    void enviar(c.pedidoId, "/api/pedidos/cambiar-estado", { pedidos: [c.pedidoId], estado }, () => {
      toast.success(`Pedido actualizado a "${estado}"`);
      void cargar();
    });
  };

  const recibirPedidoStock = (c: CompraFila) => {
    if (!window.confirm(`¿Marcar ${c.pedidoId} como recibido? Suma las unidades al stock.`)) return;
    void enviar(c.pedidoId, `/api/stock-piezas/pedidos/${encodeURIComponent(c.pedidoId.replace(/^STK-/, ""))}/recibido`, null, (data) => {
      const auto = (data.reservadas || []) as { pedidoRef: string; cliente: string | null; descripcion: string }[];
      toast.success(auto.length ? `Pedido recibido y reservado automáticamente para: ${auto.map((a) => `${a.cliente || a.pedidoRef} (${a.descripcion})`).join(", ")}` : "Pedido recibido: unidades sumadas al stock");
      void cargar();
      // Si hay clientes esperando esta pieza, se ofrece reservarla.
      fetch(`/api/stock-reservas/candidatos?referencia=${encodeURIComponent(c.piezaId)}`)
        .then((r) => r.json())
        .then((d) => { if (d.ok && d.candidatos?.length > 0) setReservaEntrada({ referencia: c.piezaId, nombre: c.equipoModelo }); })
        .catch(() => { /* el aviso es opcional */ });
    });
  };

  const actualizarEstadoPlataforma = (c: CompraFila, estadoPlataforma: string) =>
    void enviar(c.pedidoId, `/api/pedidos/${c.pedidoId}/estado-plataforma`, { estadoPlataforma }, (data) => {
      const p = (data.pedido ?? {}) as { estado_plataforma_por?: string; estado_plataforma_en?: string };
      setCompras((prev) => prev.map((x) => (x.pedidoId === c.pedidoId
        ? { ...x, estadoPlataforma, estadoPlataformaPor: estadoPlataforma ? (p.estado_plataforma_por ?? "") : "", estadoPlataformaEn: estadoPlataforma ? (p.estado_plataforma_en ?? null) : null }
        : x)));
    });

  async function exportarExcel() {
    // Doble confirmación: el archivo lleva clientes y precios y se queda guardado en el teléfono.
    if (!window.confirm(`¿Descargar el Excel de compras?${hayFiltros ? " Solo los pedidos de los filtros puestos." : " Todos los pedidos."}`)) return;
    if (!window.confirm("Confirma otra vez: el archivo con clientes y precios se guardará en este teléfono.")) return;
    setExportando(true);
    try {
      const n = await exportarComprasExcel(parametros(1, 2000));
      if (n === 0) toast.error("No hay pedidos con estos filtros");
      else toast.success(`Exportados ${n} pedidos`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo exportar");
    } finally {
      setExportando(false);
    }
  }

  const filtradasPorColumna = Object.values(columnas).filter((v) => v.length > 0).length;
  const visibles = compras.filter((c) => COLUMNAS.every((col) => !columnas[col.titulo]?.length || columnas[col.titulo].includes(valorColumna(col, c))));
  const numFiltros = (proveedorIds.length ? 1 : 0) + (compradoPor ? 1 : 0) + (orden ? 1 : 0) + (fechaDesde || fechaHasta ? 1 : 0) + filtradasPorColumna;
  const hayFiltros = !!(numFiltros || vista || busqueda);
  const totalPaginas = Math.max(1, Math.ceil(total / filasPorPagina));
  const inicio = total === 0 ? 0 : (pagina - 1) * filasPorPagina;

  function quitarFiltros() {
    setVista("");
    setBusqueda("");
    setBusquedaAplicada("");
    setProveedorIds([]);
    setCompradoPor("");
    setOrden("");
    setFechaDesde("");
    setFechaHasta("");
    setColumnas({});
  }

  const irAPagina = (p: number) => { setPagina(p); window.scrollTo({ top: 0 }); };

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-primary px-4 py-3 text-primary-foreground" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <span className="flex rounded-md bg-white p-1"><Image src="/logos/kelatos-icono.png" alt="Kelatos" width={81} height={82} unoptimized className="size-7" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-base font-semibold">Compras</div>
          <div className="truncate text-xs opacity-80">{nombre}</div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void salir()}>Salir</Button>
      </header>

      <main className="mx-auto max-w-lg space-y-3 p-3" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        {cargada && puede && (
          <Button className="h-16 w-full gap-3 text-lg" onClick={() => setSubir(true)}>
            <DocumentUpload className="size-6" /> Subir compra
          </Button>
        )}
        {cargada && !puede && <p className="text-sm text-destructive">Tu cuenta no tiene permiso para subir compras.</p>}

        <div className="grid grid-cols-4 gap-2">
          <Button variant="outline" className="h-12 flex-col gap-0.5 text-[11px]" onClick={() => void exportarExcel()} disabled={exportando || cargando}>
            <DocumentDownload className="size-4" /> {exportando ? "Exportando…" : "Excel"}
          </Button>
          <Button variant="outline" className="h-12 flex-col gap-0.5 text-[11px]" disabled={!carpeta} onClick={() => carpeta && window.open(urlCarpetaDrive(carpeta), "_blank", "noopener,noreferrer")}>
            <Link2 className="size-4" /> Drive
          </Button>
          <Button variant="outline" className="h-12 flex-col gap-0.5 text-[11px]" onClick={() => setHistorialIA(true)}>
            <Clock className="size-4" /> Historial IA
          </Button>
          <Button variant="outline" className="h-12 flex-col gap-0.5 text-[11px]" onClick={() => void cargar()}>
            <Refresh2 className={`size-4 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TARJETAS.map((t) => {
            const activa = vista === t.vista;
            return (
              <button key={t.clave} type="button" aria-pressed={activa} onClick={() => setVista(activa ? "" : t.vista)}
                className={`min-w-0 rounded-lg border bg-card p-2 text-left ${activa ? "ring-2 ring-primary/60" : ""}`}>
                <span className={`inline-flex size-6 items-center justify-center rounded-md ${t.color}`}><t.icono className="size-3.5" /></span>
                <span className="block truncate text-[11px] text-muted-foreground">{t.etiqueta}</span>
                <span className="block text-lg leading-tight font-semibold tabular-nums">{(kpis[t.clave] ?? 0).toLocaleString("es-ES")}</span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <SearchNormal1 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Pedido, resguardo, cliente, nº…" className="h-11 pl-9 text-base" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="h-10 flex-1 gap-1.5" aria-expanded={filtrosAbiertos} onClick={() => setFiltrosAbiertos(!filtrosAbiertos)}>
            <Filter className="size-4" /> Filtros{numFiltros > 0 && ` (${numFiltros})`}
          </Button>
          <Button variant="outline" className="h-10 flex-1 gap-1.5" onClick={quitarFiltros} disabled={!hayFiltros}>
            <CloseCircle className="size-4" /> Quitar filtros
          </Button>
        </div>

        {filtrosAbiertos && (
          <div className="space-y-3 rounded-xl border bg-card p-3">
            <ListaFiltro titulo="Proveedor" opciones={proveedores.map((p) => ({ id: p.proveedorId, nombre: p.nombre }))} seleccion={proveedorIds} onCambio={setProveedorIds} />
            <label className="block text-xs text-muted-foreground">
              Comprado por
              <select className={`${CAMPO} text-foreground`} value={compradoPor} onChange={(e) => setCompradoPor(e.target.value)}>
                <option value="">Cualquiera</option>
                {empleados.map((e) => <option key={e.empleadoId} value={e.nombre}>{e.nombre}</option>)}
              </select>
            </label>
            <label className="block text-xs text-muted-foreground">
              Orden
              <select className={`${CAMPO} text-foreground`} value={orden} onChange={(e) => setOrden(e.target.value === "fechaEstimadaAsc" ? "fechaEstimadaAsc" : "")}>
                <option value="">Pedidos más recientes</option>
                <option value="fechaEstimadaAsc">Llegada más próxima</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0 text-xs text-muted-foreground">
                Pedido desde
                <input type="date" className={`${CAMPO} appearance-none text-foreground`} value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
              </label>
              <label className="min-w-0 text-xs text-muted-foreground">
                Pedido hasta
                <input type="date" className={`${CAMPO} appearance-none text-foreground`} value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} />
              </label>
            </div>
            <p className="pt-1 text-xs font-medium">Por columna (sobre los pedidos de esta página)</p>
            {COLUMNAS.map((col) => (
              <ListaFiltro
                key={col.titulo}
                titulo={col.titulo}
                opciones={[...new Set([...compras.map((c) => valorColumna(col, c)), ...(columnas[col.titulo] ?? [])])]
                  .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
                  .map((v) => ({ id: v, nombre: v }))}
                seleccion={columnas[col.titulo] ?? []}
                onCambio={(ids) => setColumnas((prev) => ({ ...prev, [col.titulo]: ids }))}
              />
            ))}
          </div>
        )}

        {error && <p className="text-sm text-destructive">Error al cargar: {error}</p>}
        <p className="text-xs font-semibold text-muted-foreground">
          {total.toLocaleString("es-ES")} pedido{total !== 1 ? "s" : ""}{filtradasPorColumna > 0 && ` · ${visibles.length} a la vista`}
        </p>

        {cargando ? (
          <Skeleton className="h-48 w-full" />
        ) : visibles.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Ningún pedido de piezas coincide con los filtros</p>
        ) : (
          <ul className="space-y-3">
            {visibles.map((c) => {
              const sig = siguienteEstado(c.estado);
              const proveedor = (
                <>
                  <span className={c.proveedorNombre ? `inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${colorProveedor(c.proveedorNombre)}` : "text-muted-foreground"}>
                    {c.proveedorNombre || c.proveedorOtro || "—"}
                  </span>
                  {c.plataforma && <span className="text-[10px] text-muted-foreground">vía {c.plataforma}</span>}
                  {esPlataformaSinFactura(c.plataforma) && <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400">Sin factura</span>}
                </>
              );
              const abrir = c.origen === "stock" ? () => setPiezaHistorial(c) : !c.resguardo ? null : c.origen === "venta" ? () => setVentaDetalleId(c.resguardo) : () => setResguardoDetalle(c.resguardo);
              return (
                <li key={`${c.origen}-${c.pedidoId}-${c.piezaId}`} className="space-y-2.5 rounded-xl border bg-card p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">{c.pedidoId}</span>
                    <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${ESTILO_BADGE_ESTADO[c.estado] || "border-muted-foreground/30 text-muted-foreground"}`}>{c.estado || "—"}</span>
                  </div>

                  <button type="button" disabled={!abrir} onClick={abrir ?? undefined} className="flex w-full items-center gap-2 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold">{c.origen === "stock" ? "Stock de tienda" : c.clienteNombre || c.resguardo || "Sin cliente"}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[c.origen === "venta" ? "Venta de piezas" : c.origen === "stock" ? "" : c.resguardo, c.equipoModelo].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {abrir && <ArrowRight2 className="size-4 shrink-0 text-muted-foreground" />}
                  </button>

                  {c.descripcion && <p className="text-sm break-words">{c.descripcion}</p>}

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2">
                    <Dato etiqueta="Proveedor">
                      {esSuperadmin ? (
                        <CeldaProveedor pedidoId={c.pedidoId} nombre={c.proveedorNombre} proveedores={proveedores}
                          onGuardado={(id, nuevo) => setCompras((prev) => prev.map((x) => (x.pedidoId === c.pedidoId ? { ...x, proveedorId: id, proveedorNombre: nuevo, proveedorOtro: "" } : x)))}>
                          {proveedor}
                        </CeldaProveedor>
                      ) : (
                        <span className="flex flex-col items-start gap-0.5">{proveedor}</span>
                      )}
                    </Dato>
                    <Dato etiqueta="Precio total">{precioLegible(c.costo)}</Dato>
                    <div className="col-span-2">
                      <Dato etiqueta="Nº de pedido">
                        {esSuperadmin ? (
                          <CeldaNumeroPedido pedidoId={c.pedidoId} numero={c.numeroPedido || ""}
                            onGuardado={(nuevo) => setCompras((prev) => prev.map((x) => (x.pedidoId === c.pedidoId ? { ...x, numeroPedido: nuevo } : x)))} />
                        ) : (
                          <span className="font-mono text-xs break-all">{c.numeroPedido}</span>
                        )}
                      </Dato>
                    </div>
                    <Dato etiqueta="Comprado por">{c.compradoPor}</Dato>
                    <Dato etiqueta="Creado por">{c.creadoPor}</Dato>
                    <Dato etiqueta="Fecha pedido">{fechaCorta(c.fechaPedido)}</Dato>
                    <Dato etiqueta="Fecha estimada">
                      {fechaCorta(c.fechaEstimada)}
                      {c.retrasado && <span className="flex items-center gap-0.5 text-xs font-medium text-orange-600 dark:text-orange-400"><Timer1 className="size-3" /> Retrasado</span>}
                    </Dato>
                    {c.estado === "Recibido" && (
                      <div className="col-span-2">
                        <Dato etiqueta="Recibido por">
                          {(c.recibidoPor ? quien(c.recibidoPor) : "Sin registrar") + (c.fechaRecepcion ? ` · ${fechaHoraCorta(c.fechaRecepcion)}` : "")}
                        </Dato>
                      </div>
                    )}
                    {c.problemaTipo && <div className="col-span-2"><Dato etiqueta="Problema">{c.problemaTipo}{c.codigoDevolucion ? ` · devolución ${c.codigoDevolucion}` : ""}</Dato></div>}
                  </dl>

                  {c.origen === "reparacion" && (
                    <div className="space-y-1 border-t pt-2">
                      <label className="block text-[11px] text-muted-foreground">
                        Estado plataforma
                        <select
                          className={`${CAMPO} ${ESTILO_BADGE_PLATAFORMA[c.estadoPlataforma] || "text-foreground"}`}
                          disabled={enviando === c.pedidoId}
                          value={c.estadoPlataforma || ""}
                          onChange={(e) => actualizarEstadoPlataforma(c, e.target.value)}
                        >
                          <option value="">Sin revisar</option>
                          {ESTADOS_PLATAFORMA.map((e) => <option key={e} value={e}>{e}</option>)}
                        </select>
                      </label>
                      {c.estadoPlataforma && (
                        <p className="text-[11px] text-muted-foreground">
                          {c.estadoPlataformaPor ? `Verificó ${quien(c.estadoPlataformaPor)}` : "Verificó: sin registrar"}
                          {c.estadoPlataformaEn ? ` · ${fechaHoraCorta(c.estadoPlataformaEn)}` : ""}
                        </p>
                      )}
                      {c.estado === "Recibido" && (c.estadoPlataforma === "Entregado" ? (
                        <p className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"><TickCircle className="size-3.5" /> Recepción confirmada</p>
                      ) : (
                        <p className="flex items-center gap-1 text-xs font-medium text-destructive"><Warning2 className="size-3.5" /> Sin confirmar en plataforma</p>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 empty:hidden [&>a]:h-9 [&>button]:h-9">
                    {c.enlace && (
                      <Button size="sm" variant="outline" className="h-9 gap-1" nativeButton={false} render={<a href={c.enlace} target="_blank" rel="noopener noreferrer" />}>
                        <Link2 className="size-3.5" /> Abrir enlace
                      </Button>
                    )}
                    <BotonJustificante justificantes={c.justificantes} />
                    {c.origen === "stock" && (
                      <>
                        {(c.estado === "En Tránsito" || c.estado === "Pedido") && (
                          <Button size="sm" className="h-9 gap-1" disabled={enviando === c.pedidoId} onClick={() => recibirPedidoStock(c)}>
                            <TickCircle className="size-3.5" /> Recibido
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="h-9 gap-1" onClick={() => setPiezaHistorial(c)}>
                          <Clock className="size-3.5" /> Historial
                        </Button>
                      </>
                    )}
                    {c.origen === "reparacion" && (
                      <>
                        {sig && (
                          <Button size="sm" className="h-9 gap-1" disabled={enviando === c.pedidoId} onClick={() => cambiarEstado(c, sig.estado)}>
                            <sig.icono className="size-3.5" /> Marcar {sig.etiqueta.toLowerCase()}
                          </Button>
                        )}
                        {c.facturasCount > 0 && (
                          <Button size="sm" variant="outline" className="h-9 gap-1 border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400" onClick={() => setFacturasDePedido(c)}>
                            <Book1 className="size-3.5" /> Facturas ({c.facturasCount})
                          </Button>
                        )}
                        {c.estado === "Recibido" && c.proveedorId && c.facturasCount === 0 && !esPlataformaSinFactura(c.plataforma) && (
                          <Button size="sm" variant="outline" className="h-9 gap-1" onClick={() => setBorradorFactura(c)}>
                            <Book1 className="size-3.5" /> Registrar factura
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="space-y-2 rounded-xl border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" className="h-10" disabled={pagina <= 1} onClick={() => irAPagina(pagina - 1)} aria-label="Página anterior"><ArrowLeft2 className="size-4" /></Button>
            <span className="text-center text-xs text-muted-foreground">
              {total === 0 ? "Sin resultados" : `Página ${pagina} de ${totalPaginas} (${inicio + 1}–${Math.min(inicio + filasPorPagina, total)})`}
            </span>
            <Button variant="outline" className="h-10" disabled={pagina >= totalPaginas} onClick={() => irAPagina(pagina + 1)} aria-label="Página siguiente"><ArrowRight2 className="size-4" /></Button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" disabled={pagina <= 1} onClick={() => irAPagina(1)}>Primera</Button>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Por página
              <select className="h-9 rounded-lg border border-input bg-background px-2 text-base text-foreground" value={filasPorPagina} onChange={(e) => setFilasPorPagina(parseInt(e.target.value, 10))}>
                {FILAS_POR_PAGINA_OPCIONES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <Button variant="ghost" size="sm" disabled={pagina >= totalPaginas} onClick={() => irAPagina(totalPaginas)}>Última</Button>
          </div>
        </div>
      </main>

      <PedidoProveedorDialog open={subir} onOpenChange={setSubir} onRegistrado={() => void cargar()} />
      <HistorialPedidoProveedorDialog open={historialIA} onOpenChange={setHistorialIA} />
      <DetalleReparacionDialog resguardo={resguardoDetalle} onOpenChange={(o) => !o && setResguardoDetalle(null)} onActualizado={cargar} />
      <DetalleVentaDialog ventaId={ventaDetalleId} open={!!ventaDetalleId} onOpenChange={(o) => !o && setVentaDetalleId(null)} onActualizado={cargar} />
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
        onGuardado={() => { setBorradorFactura(null); void cargar(); }}
      />
      <ReservarDialog referencia={reservaEntrada?.referencia ?? null} nombre={reservaEntrada?.nombre} entrada onOpenChange={(o) => { if (!o) setReservaEntrada(null); }} />
      <HistorialPiezaDialog
        referencia={piezaHistorial?.piezaId ?? null}
        nombre={piezaHistorial?.equipoModelo ?? ""}
        resaltarId={piezaHistorial?.pedidoId.replace(/^STK-/, "")}
        onOpenChange={(o) => !o && setPiezaHistorial(null)}
      />
    </>
  );
}

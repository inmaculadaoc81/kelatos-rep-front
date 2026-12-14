import { Truck, TickCircle, MoneySend, Category, Clock, Warning2, Timer1, CloseCircle } from "@/lib/icons";
import type { CompraFila, KpisCompras } from "@/lib/compras";

// Lo que comparten la página Compras de escritorio y la app móvil (/movil): si cambia aquí, cambia en las dos.

export const FILAS_POR_PAGINA_OPCIONES = ["15", "20", "30", "40", "50", "100"];

export type Vista = "" | "Pendiente" | "Pedido" | "En Tránsito" | "Recibido" | "Cancelado" | "con_problema" | "retrasado" | "sin_cliente";

export const TARJETAS: { clave: keyof KpisCompras; etiqueta: string; vista: Vista; icono: typeof Truck; color: string }[] = [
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

export function fechaCorta(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Nombre legible de quien hizo algo: de «ricardo@kelatos.com» → «Ricardo»; los nombres sin correo se dejan tal cual. */
export function quien(valor: string): string {
  const v = (valor || "").trim();
  if (!v) return "";
  if (!v.includes("@")) return v;
  const local = v.split("@")[0].split(/[.\-_]/)[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : v;
}

export function fechaHoraCorta(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Siguiente estado sugerido para el botón rápido de la fila (mismo criterio que accion-requerida.tsx). */
export function siguienteEstado(estado: string): { estado: string; etiqueta: string; icono: typeof Truck } | null {
  if (estado === "Pedido") return { estado: "En Tránsito", etiqueta: "En tránsito", icono: Truck };
  if (estado === "En Tránsito") return { estado: "Recibido", etiqueta: "Recibido", icono: TickCircle };
  if (estado === "Pendiente") return { estado: "Pedido", etiqueta: "Pedido", icono: MoneySend };
  return null;
}

export type FiltrosCompras = {
  vista: Vista; proveedorIds: string[]; compradoPor: string; fechaDesde: string; fechaHasta: string; orden: "" | "fechaEstimadaAsc"; busqueda: string;
};

/** Parámetros de /api/compras para los filtros elegidos. */
export function parametrosCompras(f: FiltrosCompras, pagina: number, porPagina: number): URLSearchParams {
  const p = new URLSearchParams({ pagina: String(pagina), porPagina: String(porPagina) });
  if (f.vista === "con_problema") p.set("estado", "Problema,Pieza Rota,Pieza Defectuosa,Pieza No Válida");
  else if (f.vista === "retrasado") p.set("retrasado", "true");
  else if (f.vista === "sin_cliente") p.set("sinCliente", "true");
  else if (f.vista) p.set("estado", f.vista);
  if (f.proveedorIds.length) p.set("proveedorId", f.proveedorIds.join(","));
  if (f.compradoPor) p.set("compradoPor", f.compradoPor);
  if (f.fechaDesde) p.set("fechaDesde", f.fechaDesde);
  if (f.fechaHasta) p.set("fechaHasta", f.fechaHasta);
  if (f.orden) p.set("orden", f.orden);
  if (f.busqueda.trim()) p.set("busqueda", f.busqueda.trim());
  return p;
}

/** Descarga en Excel los pedidos que devuelve /api/compras con esos parámetros. Devuelve cuántos ha exportado. */
export async function exportarComprasExcel(params: URLSearchParams): Promise<number> {
  const res = await fetch(`/api/compras?${params.toString()}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Error");
  const filas: CompraFila[] = data.compras;
  if (filas.length === 0) return 0;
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
  return filas.length;
}

import { kelatosApiGet } from "@/lib/kelatos-api";
import { COLUMNAS_REPARACION_FACTURADA, FacturaCliente, expandirFacturas, expandirFacturaHistorica, expandirAlquiler, expandirManuales, expandirTicketsManuales, expandirVenta } from "@/lib/facturas-cliente";

interface RespuestaReparacionesFacturadas {
  ok: boolean;
  total: number;
  resultados: Parameters<typeof expandirFacturas>[0][];
}

interface RespuestaFacturasHistoricas {
  ok: boolean;
  total: number;
  resultados: Parameters<typeof expandirFacturaHistorica>[0][];
}

interface RespuestaTabla<T> {
  ok: boolean;
  rows: T[];
}

interface FilaClienteLookup {
  codigo: string;
  dni_cif: string | null;
  telefono: string | null;
}

/**
 * Reproduce _lookupCodigo(dni, tel) del original — prioridad DNI, teléfono
 * como respaldo. apiObtenerFacturasClientes() lo aplica SIEMPRE a todas las
 * filas (nunca viene ya en el origen), así que aquí se hace igual, en vez
 * de solo cuando codigoCliente está vacío. Exportada para que
 * /api/reporte-facturas pueda aplicarla también a las ventas (que no pasan
 * por obtenerTodasLasFacturas) sin volver a pedir el listado de clientes.
 */
export async function lookupCodigoCliente(): Promise<(dni: string, telefono: string) => string> {
  const { clientes } = await kelatosApiGet<{ ok: boolean; clientes: FilaClienteLookup[] }>("/v1/lecturas/clientes", { limit: 5000 });
  const porDni = new Map<string, string>();
  const porTelefono = new Map<string, string>();
  for (const c of clientes) {
    const dni = (c.dni_cif || "").trim().toLowerCase();
    const tel = (c.telefono || "").trim();
    if (dni) porDni.set(dni, c.codigo);
    if (tel) porTelefono.set(tel, c.codigo);
  }
  return (dni, telefono) => porDni.get((dni || "").trim().toLowerCase()) || porTelefono.get((telefono || "").trim()) || "";
}

/**
 * Reproduce la base común de apiObtenerFacturasClientes() (pasadas 1-11:
 * reparaciones + alquileres + facturas manuales) — desde la migración 075
 * (ciclo completo de Ver/Devolución/Rectificativo para la Factura real de
 * un pedido) también incluye ventas aquí mismo, no solo en "Reporte de
 * Facturas": petición del usuario, 2026-09-03, poder filtrar/identificar
 * desde "Facturas de Clientes" qué facturas vienen de un pedido de piezas
 * (la columna "Tipo" ya es filtrable de forma genérica, así que basta con
 * que la fila "venta" exista aquí para que aparezca como opción).
 */
export async function obtenerTodasLasFacturas(opciones: { soloEfectivo?: boolean } = {}): Promise<FacturaCliente[]> {
  // soloEfectivo (vista "Efectivo"): del volumen grande —las reparaciones
  // facturadas— solo se baja lo que tiene algún documento en efectivo, y se
  // salta el directorio de clientes y las "Su Referencia" (esa vista no
  // muestra código de cliente ni referencia). Las demás fuentes son pequeñas.
  const soloEfectivo = opciones.soloEfectivo === true;
  const [reparaciones, historicas, alquileres, fechasAlquiler, manuales, ticketsManuales, ventas, lookup, suReferencias, autores] = await Promise.all([
    kelatosApiGet<RespuestaReparacionesFacturadas>("/v1/lecturas/reparaciones-facturadas", {
      columnas: COLUMNAS_REPARACION_FACTURADA.join(","),
      soloEfectivo: soloEfectivo || undefined,
    }),
    kelatosApiGet<RespuestaFacturasHistoricas>("/v1/lecturas/reparaciones-facturas-historicas", { soloEfectivo: soloEfectivo || undefined }),
    kelatosApiGet<RespuestaTabla<Parameters<typeof expandirAlquiler>[0]>>("/v1/alquileres", { limit: 1000 }),
    // kelatos_app.alquileres solo guarda fecha_inicio (una por alquiler,
    // no una por documento) — la fecha real de cada factura de alquiler
    // (principal/rectificativa/corregida/...) vive en
    // factura_operaciones.confirmado_en, indexada por numero_factura. Sin
    // esto, expandirAlquiler usaba fecha_inicio para TODO documento del
    // alquiler, acertando solo por casualidad en el generado el mismo día
    // que empieza el alquiler (bug real, 2026-09-01: ALQ-0043, factura
    // 1-004881 y su rectificativa 3-000238, ambas del 1/9, mostradas como
    // 31/8 en la lista).
    kelatosApiGet<{ ok: boolean; fechas: Record<string, string> }>("/v1/lecturas/alquileres-fechas-factura").then((r) => r.fechas),
    kelatosApiGet<RespuestaTabla<Parameters<typeof expandirManuales>[0][number]>>("/v1/facturas_manuales", { limit: 1000 }),
    kelatosApiGet<RespuestaTabla<Parameters<typeof expandirTicketsManuales>[0][number]>>("/v1/tickets_manuales", { limit: 1000 }),
    kelatosApiGet<RespuestaTabla<Parameters<typeof expandirVenta>[0]>>("/v1/ventas", { limit: 1000 }),
    soloEfectivo ? Promise.resolve((() => "") as (dni: string, telefono: string) => string) : lookupCodigoCliente(),
    // "Su Referencia" (PO del cliente, opcional, nunca en el PDF) — cada
    // fila ya tiene su propio numero_factura/numero_ticket único, así que
    // un único mapa global (por numero) basta para las 11 pasadas de
    // arriba sin tocar cada expandir*() individualmente.
    soloEfectivo
      ? Promise.resolve({} as Record<string, string>)
      : kelatosApiGet<{ ok: boolean; referencias: Record<string, string> }>("/v1/lecturas/documentos-su-referencia").then((r) => r.referencias),
    // Quién generó cada documento. Si fallara, la lista sale igual, sin ese dato.
    soloEfectivo
      ? Promise.resolve({} as Record<string, string>)
      : kelatosApiGet<{ ok: boolean; autores: Record<string, string> }>("/v1/lecturas/facturas-autores").then((r) => r.autores).catch(() => ({}) as Record<string, string>),
  ]);

  const facturas = [
    ...reparaciones.resultados.flatMap(expandirFacturas),
    ...historicas.resultados.map(expandirFacturaHistorica).filter((f): f is FacturaCliente => f !== null),
    ...alquileres.rows.flatMap((row) => expandirAlquiler(row, fechasAlquiler)),
    ...expandirManuales(manuales.rows),
    ...expandirTicketsManuales(ticketsManuales.rows),
    ...ventas.rows.flatMap(expandirVenta),
  ];

  return facturas.map((f) => ({ ...f, codigoCliente: lookup(f.dniCif, f.telefono), suReferencia: suReferencias[f.numero] || "", generadoPor: autores[f.numero] || "" }));
}

/**
 * "Facturas de Clientes" (Index.html: apiObtenerFacturasClientes) reúne en
 * una sola lista las facturas de TRES orígenes distintos — reparaciones,
 * alquileres y facturas manuales — con hasta 11 "pasadas" distintas sobre
 * esos orígenes (una reparación puede tener a la vez factura de reparación,
 * de revisión, de mensajería, de anticipo, rectificativas y corregidas; un
 * alquiler puede tener inicial/rectificativa/corregida/recogida/anterior).
 * Este módulo replica esa misma lógica fila a fila a partir de las lecturas
 * SQL ya existentes (GET /v1/lecturas/reparaciones-facturadas,
 * GET /v1/alquileres, GET /v1/facturas_manuales).
 */

import { totalFacturaPrincipalAlquiler, totalRectificativaAlquiler } from "@/lib/alquiler-totales";

export type TipoFactura =
  | "reparacion"
  | "revision"
  | "mensajeria"
  | "anticipo"
  | "rectificativa"
  | "corregida"
  | "alquiler"
  | "recogida"
  | "manual"
  | "venta"
  | "ticket";

export const ETIQUETA_TIPO_FACTURA: Record<TipoFactura, string> = {
  reparacion: "Reparación",
  revision: "Revisión Pagada",
  mensajeria: "Mensajería",
  anticipo: "Anticipo",
  rectificativa: "Rectificativa",
  corregida: "Corregida",
  alquiler: "Alquiler",
  recogida: "Recogida",
  manual: "Manual",
  venta: "Venta",
  ticket: "Ticket",
};

/**
 * Qué es el documento para quien lo lee. Los tickets ya se reconocen por la Serie 4, así que en «Tipo» no se repite «Ticket»: se dice de qué es
 * (Reparación, Venta, Manual…). Revisión, mensajería y anticipo se quedan como estaban, aunque salgan de un ticket.
 */
export function tipoVisible(f: Pick<FacturaCliente, "tipo" | "tipoOriginal" | "esTicketManual" | "esVenta">): TipoFactura {
  const efectivo: TipoFactura =
    f.tipo === "corregida"
      ? f.tipoOriginal === "revision" || f.tipoOriginal === "ticket_revision" ? "revision"
        : f.tipoOriginal === "ticket" || f.tipoOriginal === "venta_ticket" ? "ticket"
        : f.tipoOriginal === "venta" ? "venta"
        : "reparacion"
      : f.tipo;
  if (efectivo !== "ticket") return efectivo;
  if (f.esTicketManual) return "manual";
  if (f.esVenta || f.tipoOriginal === "venta_ticket") return "venta";
  return "reparacion";
}

export function etiquetaTipo(f: Pick<FacturaCliente, "tipo" | "tipoOriginal" | "esTicketManual" | "esVenta">): string {
  return ETIQUETA_TIPO_FACTURA[tipoVisible(f)];
}

export interface FacturaCliente {
  resguardo: string;
  cliente: string;
  telefono: string;
  email: string;
  dniCif: string;
  /** Código del cliente en el directorio de kelatos_app.clientes — se
      rellena aparte (ver lookupCodigoCliente en obtener-facturas.ts), por
      DNI o teléfono, igual que _lookupCodigo() en el original: nunca viene
      ya en la fila de origen (reparación/alquiler/manual/venta). */
  codigoCliente?: string;
  equipo: string;
  /** estado_entrega de la reparación — solo relevante en tipos derivados de
      `reparaciones`; decide si "Ver" debe abrir Activas o Historial. */
  estadoEntrega: string;
  fecha: string | null;
  /** Tal como se guarda en BD: para reparación/revisión/mensajería/
      anticipo/rectificativa/corregida/manual es la base SIN IVA — usar
      `montoConIva()` para el importe real. Alquiler/recogida ya incluyen
      IVA (y fianza/envío en su caso). */
  total: number;
  formaPago: string;
  banco: string;
  /** Solo cuando formaPago === "multiforma" (Nueva Factura Manual) — cada
      forma de pago con su importe y, si es tarjeta, su banco. Ver
      formaPagoLabel() (desglose para Facturas de Clientes) y
      movimientosDeFacturas() en lib/efectivo.ts (solo la parte en efectivo
      cuenta como movimiento de caja, no el total de la factura). */
  formaPagoDesglose?: { forma: string; monto: number; banco: string | null }[] | null;
  /** Crudo, tal como llega de la fila de origen — usar
      `estadoFacturaDerivado()` para el badge (aplica los mismos fallbacks
      que el original). */
  estadoFactura: string;
  numero: string;
  url: string;
  tipo: TipoFactura;
  /** Solo para tipo:'rectificativa'/'corregida' — de qué factura original
      viene (reparación o revisión), para resolver a qué documento
      (numero_factura_rectificativa vs. ..._revision, etc.) corresponde
      realmente esta fila. */
  tipoOriginal?: "reparacion" | "revision" | "ticket" | "ticket_revision" | "venta" | "venta_ticket";
  esAlquiler?: boolean;
  esManual?: boolean;
  /** true = esta fila de tipo "revision" viene del ticket de revisión
      (Marcar revisión pagada → Ticket), no de una factura real — decide si
      el detalle abre con tipoBase "ticket_revision" (ciclo propio, sin
      datos de cliente/envío) en vez de "revision". */
  esTicket?: boolean;
  /** true = viene de kelatos_app.tickets_manuales ("Ticket Manual", sin
      reparación ni venta asociada) — igual que esManual pero para tickets:
      decide que el detalle abra TicketManualModalShell (no
      DetalleFacturaManualConTabs) y que la lista lo trate como standalone
      (sin botón "Ver reparación"). */
  esTicketManual?: boolean;
  /** Motivo escrito al crear una rectificativa o un documento de importe negativo (devolución). */
  motivo?: string;
  /** Ticket manual de importe negativo cuyo motivo dice que el ticket
      original nunca se cobró: anula el documento pero no devuelve dinero, así
      que no mueve caja ni TPV (TICKETMAN-4-000381, 2026-10-27). */
  sinMovimientoCaja?: boolean;
  /** true = viene de kelatos_app.ventas (pedido de piezas) — el
      "resguardo" de estas filas es en realidad el venta_id, de una
      secuencia independiente de la de reparaciones.resguardo. Decide que
      "Ver" abra el detalle del pedido (DetalleVentaDialog) en vez de
      intentar `/api/reparaciones/<resguardo>` con ese número — bug real
      reportado 2026-09-11: para una venta esa llamada no encontraba nada
      (o, peor, podía coincidir por casualidad con una reparación real
      distinta) y el botón "Ver" se quedaba sin poder entrar. */
  esVenta?: boolean;
  /** true = este número fiscal fue real y se generó, pero quedó sustituido
      por un ciclo posterior de rectificativa/corregida (columna de un solo
      slot en reparaciones). Desde la migración 029 el total se conserva en
      factura_operaciones; para ciclos anteriores a esa fecha `total` viene
      en 0 y se muestra "—" (esa cifra ya no existe salvo en el PDF). */
  historica?: boolean;
  /** "Su Referencia" — PO/referencia propia del cliente, texto libre y
      opcional, nunca impreso en el PDF (kelatos_app.documentos_su_referencia,
      migración 069). Se rellena aparte en obtenerTodasLasFacturas() por
      `numero` — cada fila ya tiene un numero_factura/numero_ticket único,
      así que no hace falta tocar cada expandir*() individualmente. */
  suReferencia?: string;
  /** Usuario con el que se generó el documento; vacío si no quedó registrado. Se rellena en obtenerTodasLasFacturas() por `numero`. */
  generadoPor?: string;
}

/** «romer.ramirez@kelatos.com» → «Romer Ramirez». */
export function nombreAutor(usuario: string | undefined): string {
  const antes = (usuario || "").split("@")[0].trim();
  if (!antes) return "—";
  return antes.split(/[._\s]+/).filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function texto(v: unknown): string {
  if (v == null) return "";
  return String(v).trim();
}

function urlValida(url: string): string {
  return /^https?:\/\//i.test(url) ? url : "";
}

// El original acepta cualquier valor que empiece por un dígito o "FAC-", lo
// que en producción ha dejado pasar basura real (el string "ENVIADO"/"BAJA"
// usado como marcador de estado intermedio en vez de un número, incluso una
// marca de tiempo ISO completa). Un número de factura real siempre tiene la
// forma "serie-secuencial" (1-2 dígitos de serie + guion + el correlativo),
// pero el correlativo NO siempre son 6 dígitos — hay facturas reales de 5 y
// hasta 7 (p. ej. "1-00686", "1-0004701") — así que solo se exige un mínimo
// de 4 dígitos, no exactamente 6.
const NUMERO_FACTURA_VALIDO = /^\d{1,2}-\d{4,}$/;

function numeroValido(numero: string): boolean {
  return NUMERO_FACTURA_VALIDO.test(numero);
}

/** Reproduce el intercambio numero/url de filas legacy de alquiler, donde
    a veces "numero_factura" contiene la URL y "url_factura" el número. */
function repararNumeroUrl(numero: string, url: string): { numero: string; url: string } {
  if (/^https?:\/\//i.test(numero) && NUMERO_FACTURA_VALIDO.test(url)) return { numero: url, url: numero };
  return { numero, url };
}

/** Reproduce el intercambio nombre/teléfono de filas legacy de alquiler,
    donde a veces el teléfono quedó guardado en la columna de nombre. */
function repararNombreTelefono(nombre: string, telefono: string): { nombre: string; telefono: string } {
  const pareceTelefono = (s: string) => /^[+\d\s-]{6,}$/.test(s);
  if (pareceTelefono(nombre) && telefono && !pareceTelefono(telefono)) return { nombre: telefono, telefono: nombre };
  return { nombre, telefono };
}

interface ClienteFacturaJson {
  nombre?: string | null;
  dni?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  email?: string | null;
}

/**
 * Poner otro nombre en "Cliente en la factura" al generarla (Buscar
 * cliente, o simplemente editar el campo) no cambia el cliente registrado
 * de la reparación — significa que ESA factura concreta se le cobra a otra
 * persona. cliente_factura(_revision/_mensajeria/_anticipo/_corregida)
 * guarda ese dato por factura desde que se generó (backend), pero esta
 * lista siempre mostraba el cliente registrado de la reparación sin mirar
 * esas columnas — factura tras factura, aunque cada una se hubiera cobrado
 * a alguien distinto. Solo se sobreescribe cuando el JSON trae un nombre no
 * vacío; si no, se conserva el cliente registrado (comportamiento actual).
 */
function aplicarClienteFactura(
  base: { cliente: string; telefono: string; dniCif: string },
  override: ClienteFacturaJson | string | null | undefined
): { cliente: string; telefono: string; dniCif: string } {
  // cliente_factura es jsonb (llega ya parseado como objeto), pero
  // cliente_factura_revision/_mensajeria/_corregida son columnas `text` que
  // guardan el mismo JSON como string — node-postgres no las auto-parsea.
  let o: ClienteFacturaJson | null = null;
  if (override && typeof override === "object") {
    o = override;
  } else if (typeof override === "string" && override.trim()) {
    try {
      const parsed = JSON.parse(override);
      if (parsed && typeof parsed === "object") o = parsed;
    } catch {
      o = null;
    }
  }
  const nombre = texto(o?.nombre);
  if (!nombre) return base;
  return { cliente: nombre, telefono: texto(o?.telefono) || base.telefono, dniCif: texto(o?.dni) || base.dniCif };
}

export function serieFactura(numeroFactura: string): string {
  const m = /^(\d+)-/.exec(numeroFactura || "");
  return m ? m[1] : "";
}

/** true si el total ya incluye IVA (alquiler/recogida ya lo aplican al
    guardar, junto con fianza/envío en su caso) — el resto de tipos guarda
    la base SIN IVA y hay que aplicar el 21% para mostrar el importe real,
    tal como hace _fcRenderPagina() en el original.
    "venta" NO va aquí: total_factura guarda la base imponible (ver
    /api/ventas/nuevo-pedido/route.ts: total_factura: generado.baseImponible,
    y venta-factura-modal-shell.tsx: totalConIva = venta.totalFactura * 1.21)
    — bug real reportado 2026-09-11: la columna Total de esta tabla mostraba
    el importe antes de IVA para las facturas de venta de piezas, aunque el
    PDF de la factura sí llevaba el importe correcto. */
export function esFacturaConIvaIncluido(f: Pick<FacturaCliente, "tipo" | "esAlquiler">): boolean {
  return f.tipo === "alquiler" || f.tipo === "recogida" || !!f.esAlquiler;
}

export function montoConIva(f: FacturaCliente): number {
  if (!f.total) return 0;
  return esFacturaConIvaIncluido(f) ? f.total : f.total * 1.21;
}

/** Reproduce _fcDerEstado(): una rectificativa sin estado explícito se
    considera "Devolución"; el resto cae a Cobrada/Pendiente según si hay
    forma de pago registrada. */
export function estadoFacturaDerivado(f: Pick<FacturaCliente, "tipo" | "estadoFactura" | "formaPago">): string {
  if (f.tipo === "rectificativa") return f.estadoFactura || "Devolución";
  if (f.estadoFactura) return f.estadoFactura;
  return f.formaPago && f.formaPago.trim() ? "Cobrada" : "Pendiente";
}

/** Solo reparación/revisión/alquiler/recogida se pueden marcar "Cobrada" a
    mano desde esta vista — el resto (mensajería/anticipo/rectificativa/
    corregida/manual) no tiene esa acción en el original. */
export function tipoPermiteMarcarCobrada(tipo: TipoFactura): boolean {
  return tipo === "reparacion" || tipo === "revision" || tipo === "alquiler" || tipo === "recogida";
}

const FORMA_PAGO_LABEL: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta bancaria",
  tarjeta_virtual: "Tarjeta virtual",
  transferencia: "Transferencia",
  bizum: "Bizum",
  paypal: "PayPal",
  redsys: "Redsys",
  multiforma: "Multiforma",
};

function eurosFormaPago(n: number): string {
  return (n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

// Compat: algunos flujos de guardado (anticipo-dialog.tsx,
// entregar-con-factura-dialog.tsx, ventas/nuevo-pedido) guardan el banco ya
// combinado en la propia columna forma_pago ("BBVA · tarjeta bancaria" /
// "BBVA · Tarjeta bancaria") en vez de "tarjeta" + banco en columnas
// separadas (patrón que sí sigue factura-reparacion-dialog.tsx/
// ticket-manual-dialog.tsx) — de ahí que el filtro de esta columna mostrara
// el mismo pago dos veces con formato distinto. Se normaliza aquí, a la
// hora de mostrarlo, para que ambos formatos salgan igual sin necesitar
// tocar los datos ya guardados. Petición del usuario, 2026-09-18.
const FORMA_PAGO_COMBINADO_RE = /^(.+?)\s*·\s*tarjeta bancaria$/i;

export function formaPagoLabel(f: Pick<FacturaCliente, "formaPago" | "banco" | "formaPagoDesglose">): string {
  const rawOriginal = (f.formaPago || "").trim();
  const combinado = FORMA_PAGO_COMBINADO_RE.exec(rawOriginal);
  if (combinado) return `Tarjeta bancaria: ${combinado[1].trim()}`;

  const raw = rawOriginal.toLowerCase();
  // Multiforma: el PDF solo imprime "Multiforma", pero aquí (Facturas de
  // Clientes) sí interesa ver el desglose completo — de ahí que se guarde
  // aparte en forma_pago_desglose en vez de solo en el string forma_pago.
  if (raw === "multiforma" && f.formaPagoDesglose?.length) {
    return f.formaPagoDesglose
      .map((d) => `${FORMA_PAGO_LABEL[d.forma] || d.forma}${d.forma === "tarjeta" && d.banco ? ` (${d.banco})` : ""} ${eurosFormaPago(d.monto)}`)
      .join(" + ");
  }

  const label = FORMA_PAGO_LABEL[raw] || f.formaPago || "—";
  const banco = (f.banco || "").trim();
  // Los alquileres guardan el texto "Tarjeta bancaria" (metodo_pago) en vez del código "tarjeta".
  const esTarjeta = raw === "tarjeta" || raw === "tarjeta bancaria";
  return esTarjeta && banco ? `${label}: ${banco}` : label;
}

// ── Reparaciones (pasadas 1-6 del original) ─────────────────────────────

interface FilaReparacionFacturadaSql {
  resguardo: string;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  cliente_email: string | null;
  dni_cif: string | null;
  equipo_modelo: string | null;
  estado_entrega: string | null;

  numero_factura: string | null;
  url_factura: string | null;
  total_factura: string | number | null;
  fecha_factura: string | null;
  forma_pago: string | null;
  forma_pago_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  banco: string | null;
  estado_factura: string | null;
  factura_borrador: boolean | null;
  cliente_factura: ClienteFacturaJson | string | null;

  numero_factura_revision: string | null;
  url_factura_revision: string | null;
  total_factura_revision: string | number | null;
  fecha_factura_revision: string | null;
  forma_pago_revision: string | null;
  forma_pago_revision_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  banco_revision: string | null;
  estado_factura_revision: string | null;
  cliente_factura_revision: ClienteFacturaJson | string | null;

  numero_factura_mensajeria: string | null;
  url_factura_mensajeria: string | null;
  total_factura_mensajeria: string | number | null;
  fecha_factura_mensajeria: string | null;
  cliente_factura_mensajeria: ClienteFacturaJson | string | null;

  numero_ticket_mensajeria: string | null;
  url_ticket_mensajeria: string | null;
  fecha_ticket_mensajeria: string | null;
  total_ticket_mensajeria: string | number | null;
  estado_ticket_mensajeria: string | null;
  forma_pago_ticket_mensajeria: string | null;
  forma_pago_ticket_mensajeria_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  banco_ticket_mensajeria: string | null;

  numero_factura_anticipo: string | null;
  url_factura_anticipo: string | null;
  anticipo_importe: string | number | null;
  estado_factura_anticipo: string | null;
  fecha_factura_anticipo: string | null;
  forma_pago_anticipo: string | null;
  forma_pago_anticipo_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  banco_anticipo: string | null;
  cliente_factura_anticipo: ClienteFacturaJson | string | null;

  numero_ticket_anticipo: string | null;
  url_ticket_anticipo: string | null;
  fecha_ticket_anticipo: string | null;
  total_ticket_anticipo: string | number | null;
  estado_ticket_anticipo: string | null;
  forma_pago_ticket_anticipo: string | null;
  forma_pago_ticket_anticipo_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  banco_ticket_anticipo: string | null;

  numero_factura_rectificativa: string | null;
  url_factura_rectificativa: string | null;
  total_factura_rectificativa: string | number | null;
  fecha_factura_rectificativa: string | null;
  estado_factura_rectificativa: string | null;

  numero_factura_rectificativa_revision: string | null;
  url_factura_rectificativa_revision: string | null;
  total_factura_rectificativa_revision: string | number | null;
  fecha_factura_rectificativa_revision: string | null;

  numero_factura_corregida: string | null;
  url_factura_corregida: string | null;
  total_factura_corregida: string | number | null;
  fecha_factura_corregida: string | null;

  numero_factura_corregida_revision: string | null;
  url_factura_corregida_revision: string | null;
  total_factura_corregida_revision: string | number | null;
  fecha_factura_corregida_revision: string | null;

  cliente_factura_corregida: ClienteFacturaJson | string | null;

  numero_ticket: string | null;
  url_ticket: string | null;
  fecha_ticket: string | null;
  total_ticket: string | number | null;
  estado_ticket: string | null;
  forma_pago_ticket: string | null;
  forma_pago_ticket_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  forma_pago_ticket_revision_desglose?: { forma: string; monto: number; banco: string | null }[] | null;
  banco_ticket: string | null;

  numero_ticket_rectificativa: string | null;
  url_ticket_rectificativa: string | null;
  total_ticket_rectificativa: string | number | null;
  fecha_ticket_rectificativa: string | null;
  motivo_ticket_rectificativa: string | null;
  motivo_rectificativa: string | null;
  motivo_ticket_negativo: string | null;
  motivo_ticket_revision_rectificativa: string | null;
  motivo_ticket_revision_negativo: string | null;

  numero_ticket_corregida: string | null;
  url_ticket_corregida: string | null;
  total_ticket_corregida: string | number | null;
  fecha_ticket_corregida: string | null;
  estado_ticket_corregida: string | null;

  numero_ticket_revision: string | null;
  url_ticket_revision: string | null;
  fecha_ticket_revision: string | null;
  total_ticket_revision: string | number | null;
  estado_ticket_revision: string | null;
  forma_pago_ticket_revision: string | null;
  banco_ticket_revision: string | null;

  numero_ticket_revision_rectificativa: string | null;
  url_ticket_revision_rectificativa: string | null;
  total_ticket_revision_rectificativa: string | number | null;
  fecha_ticket_revision_rectificativa: string | null;

  numero_ticket_revision_corregida: string | null;
  url_ticket_revision_corregida: string | null;
  total_ticket_revision_corregida: string | number | null;
  fecha_ticket_revision_corregida: string | null;
  estado_ticket_revision_corregida: string | null;
}

/** Columnas de reparaciones que usa la lista de facturas — se piden al backend
    (parámetro `columnas`) en vez de bajar las ~150 de la tabla, incluidos JSON
    enormes como lineas_ticket que aquí no se usan (~40 por ciento menos de
    datos por carga). El chequeo de tipos de abajo falla si la interfaz gana un
    campo que no está en esta lista. */
export const COLUMNAS_REPARACION_FACTURADA = [
  "resguardo",
  "cliente_nombre",
  "cliente_telefono",
  "cliente_email",
  "dni_cif",
  "equipo_modelo",
  "estado_entrega",
  "numero_factura",
  "url_factura",
  "total_factura",
  "fecha_factura",
  "forma_pago",
  "forma_pago_desglose",
  "banco",
  "estado_factura",
  "factura_borrador",
  "cliente_factura",
  "numero_factura_revision",
  "url_factura_revision",
  "total_factura_revision",
  "fecha_factura_revision",
  "forma_pago_revision",
  "forma_pago_revision_desglose",
  "banco_revision",
  "estado_factura_revision",
  "cliente_factura_revision",
  "numero_factura_mensajeria",
  "url_factura_mensajeria",
  "total_factura_mensajeria",
  "fecha_factura_mensajeria",
  "cliente_factura_mensajeria",
  "numero_ticket_mensajeria",
  "url_ticket_mensajeria",
  "fecha_ticket_mensajeria",
  "total_ticket_mensajeria",
  "estado_ticket_mensajeria",
  "forma_pago_ticket_mensajeria",
  "forma_pago_ticket_mensajeria_desglose",
  "banco_ticket_mensajeria",
  "numero_factura_anticipo",
  "url_factura_anticipo",
  "anticipo_importe",
  "estado_factura_anticipo",
  "fecha_factura_anticipo",
  "forma_pago_anticipo",
  "forma_pago_anticipo_desglose",
  "banco_anticipo",
  "cliente_factura_anticipo",
  "numero_ticket_anticipo",
  "url_ticket_anticipo",
  "fecha_ticket_anticipo",
  "total_ticket_anticipo",
  "estado_ticket_anticipo",
  "forma_pago_ticket_anticipo",
  "forma_pago_ticket_anticipo_desglose",
  "banco_ticket_anticipo",
  "numero_factura_rectificativa",
  "url_factura_rectificativa",
  "total_factura_rectificativa",
  "fecha_factura_rectificativa",
  "estado_factura_rectificativa",
  "numero_factura_rectificativa_revision",
  "url_factura_rectificativa_revision",
  "total_factura_rectificativa_revision",
  "fecha_factura_rectificativa_revision",
  "numero_factura_corregida",
  "url_factura_corregida",
  "total_factura_corregida",
  "fecha_factura_corregida",
  "numero_factura_corregida_revision",
  "url_factura_corregida_revision",
  "total_factura_corregida_revision",
  "fecha_factura_corregida_revision",
  "cliente_factura_corregida",
  "numero_ticket",
  "url_ticket",
  "fecha_ticket",
  "total_ticket",
  "estado_ticket",
  "forma_pago_ticket",
  "forma_pago_ticket_desglose",
  "forma_pago_ticket_revision_desglose",
  "banco_ticket",
  "numero_ticket_rectificativa",
  "url_ticket_rectificativa",
  "total_ticket_rectificativa",
  "fecha_ticket_rectificativa",
  "motivo_ticket_rectificativa",
  "motivo_rectificativa",
  "motivo_ticket_negativo",
  "motivo_ticket_revision_rectificativa",
  "motivo_ticket_revision_negativo",
  "numero_ticket_corregida",
  "url_ticket_corregida",
  "total_ticket_corregida",
  "fecha_ticket_corregida",
  "estado_ticket_corregida",
  "numero_ticket_revision",
  "url_ticket_revision",
  "fecha_ticket_revision",
  "total_ticket_revision",
  "estado_ticket_revision",
  "forma_pago_ticket_revision",
  "banco_ticket_revision",
  "numero_ticket_revision_rectificativa",
  "url_ticket_revision_rectificativa",
  "total_ticket_revision_rectificativa",
  "fecha_ticket_revision_rectificativa",
  "numero_ticket_revision_corregida",
  "url_ticket_revision_corregida",
  "total_ticket_revision_corregida",
  "fecha_ticket_revision_corregida",
  "estado_ticket_revision_corregida",
] as const satisfies readonly (keyof FilaReparacionFacturadaSql)[];

type _ColumnasFaltantes = Exclude<keyof FilaReparacionFacturadaSql, (typeof COLUMNAS_REPARACION_FACTURADA)[number]>;
const _todasLasColumnasEstan: [_ColumnasFaltantes] extends [never] ? true : never = true;
void _todasLasColumnasEstan;

export function expandirFacturas(row: FilaReparacionFacturadaSql): FacturaCliente[] {
  const base = {
    resguardo: texto(row.resguardo),
    cliente: texto(row.cliente_nombre),
    telefono: texto(row.cliente_telefono),
    email: texto(row.cliente_email),
    dniCif: texto(row.dni_cif),
    equipo: texto(row.equipo_modelo),
    estadoEntrega: texto(row.estado_entrega),
  };
  const facturas: FacturaCliente[] = [];

  // Pasada 1: factura de reparación (con el caso especial "mensajería sin
  // reparación" — mismo número en ambas columnas → se muestra como tipo
  // 'mensajeria' con la URL/total de esa columna).
  const numFact = texto(row.numero_factura);
  if (numFact && numeroValido(numFact) && !row.factura_borrador && row.fecha_factura) {
    let url = urlValida(texto(row.url_factura));
    let total = num(row.total_factura);
    let tipo: TipoFactura = "reparacion";
    const numMens = texto(row.numero_factura_mensajeria);
    if (numMens === numFact) {
      const urlMens = urlValida(texto(row.url_factura_mensajeria));
      const totalMens = num(row.total_factura_mensajeria);
      if (urlMens) url = urlMens;
      if (totalMens) total = totalMens;
      tipo = "mensajeria";
    }
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, tipo === "mensajeria" ? row.cliente_factura_mensajeria : row.cliente_factura),
      numero: numFact,
      url,
      total,
      fecha: row.fecha_factura,
      formaPago: texto(row.forma_pago),
      banco: texto(row.banco),
      formaPagoDesglose: Array.isArray(row.forma_pago_desglose)
        ? row.forma_pago_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: texto(row.estado_factura),
      tipo,
    });
  }

  // Pasada 2: factura de revisión.
  const numRev = texto(row.numero_factura_revision);
  if (numRev && numeroValido(numRev)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_revision),
      numero: numRev,
      url: urlValida(texto(row.url_factura_revision)),
      total: num(row.total_factura_revision),
      fecha: row.fecha_factura_revision,
      formaPago: texto(row.forma_pago_revision),
      banco: texto(row.banco_revision),
      formaPagoDesglose: Array.isArray(row.forma_pago_revision_desglose)
        ? row.forma_pago_revision_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: texto(row.estado_factura_revision),
      tipo: "revision",
    });
  }

  // Pasada 3: mensajería separada (evita duplicar si ya se incluyó en la 1).
  const numMens3 = texto(row.numero_factura_mensajeria);
  if (numMens3 && numeroValido(numMens3) && numMens3 !== numFact) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_mensajeria),
      numero: numMens3,
      url: urlValida(texto(row.url_factura_mensajeria)),
      total: num(row.total_factura_mensajeria),
      // fecha_factura_mensajeria (migración 030): una mensajería SIN
      // factura de reparación (Presupuesto Rechazado/Reciclaje) no tenía
      // ninguna fecha propia — usaba fecha_factura, que aquí siempre es
      // NULL, y la fila quedaba invisible en cualquier filtro por fecha
      // (bug real: factura generada con PDF real, pero "desaparecida").
      fecha: row.fecha_factura_mensajeria || row.fecha_factura || null,
      formaPago: texto(row.forma_pago),
      banco: texto(row.banco),
      estadoFactura: "",
      tipo: "mensajeria",
    });
  }

  // Pasada 3-bis: mensajería por ticket (Serie 4, ticket_venta_seq) — solo
  // si no hay ya una factura real de mensajería (mutuamente excluyentes,
  // igual que el ticket de anticipo/revisión frente a su factura real).
  // Bug real reportado, 2026-08-27: un ticket de "Envío por Mensajería"
  // generado ese día (resguardo 18726, 4-000015) no aparecía en Facturas
  // de Clientes — faltaba tanto aquí como en el WHERE de
  // /v1/lecturas/reparaciones-facturadas (server.js).
  const numMensTicket = texto(row.numero_ticket_mensajeria);
  if (!numMens3 && numMensTicket && numeroValido(numMensTicket)) {
    facturas.push({
      ...base,
      numero: numMensTicket,
      url: urlValida(texto(row.url_ticket_mensajeria)),
      total: num(row.total_ticket_mensajeria),
      fecha: row.fecha_ticket_mensajeria || row.fecha_factura || null,
      formaPago: texto(row.forma_pago_ticket_mensajeria),
      banco: texto(row.banco_ticket_mensajeria),
      formaPagoDesglose: Array.isArray(row.forma_pago_ticket_mensajeria_desglose)
        ? row.forma_pago_ticket_mensajeria_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: estadoDeTicket(row.estado_ticket_mensajeria),
      tipo: "mensajeria",
      esTicket: true,
    });
  }

  // Pasada 4: anticipo (base sin IVA — el frontend aplica ×1.21 igual que
  // el resto de tipos de reparaciones).
  const numAntic = texto(row.numero_factura_anticipo);
  if (numAntic && numeroValido(numAntic)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_anticipo),
      numero: numAntic,
      url: urlValida(texto(row.url_factura_anticipo)),
      total: num(row.anticipo_importe),
      // fecha_factura_anticipo/forma_pago_anticipo: el anticipo casi
      // siempre se cobra ANTES de que exista la factura de reparación
      // (fecha_factura/forma_pago), así que esas dos quedaban vacías y la
      // fila salía sin fecha ni forma de pago (bug real detectado).
      fecha: row.fecha_factura_anticipo || row.fecha_factura || null,
      formaPago: texto(row.forma_pago_anticipo) || texto(row.forma_pago),
      banco: texto(row.banco_anticipo) || texto(row.banco),
      formaPagoDesglose: Array.isArray(row.forma_pago_anticipo_desglose)
        ? row.forma_pago_anticipo_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: texto(row.estado_factura_anticipo),
      tipo: "anticipo",
    });
  }

  // Pasada 4-bis: anticipo por ticket (Serie 1, ticket_venta_seq) — solo
  // si no hay ya una factura real de anticipo (mutuamente excluyentes,
  // igual que el ticket de revisión frente a su factura real). Sin ciclo
  // de Devolución/Rectificativa/Corregida — decisión explícita del
  // usuario: la factura real de anticipo tampoco lo tiene.
  const numAnticTicket = texto(row.numero_ticket_anticipo);
  if (!numAntic && numAnticTicket && numeroValido(numAnticTicket)) {
    facturas.push({
      ...base,
      numero: numAnticTicket,
      url: urlValida(texto(row.url_ticket_anticipo)),
      total: num(row.total_ticket_anticipo) || num(row.anticipo_importe),
      fecha: row.fecha_ticket_anticipo || row.fecha_factura || null,
      formaPago: texto(row.forma_pago_ticket_anticipo),
      banco: texto(row.banco_ticket_anticipo),
      formaPagoDesglose: Array.isArray(row.forma_pago_ticket_anticipo_desglose)
        ? row.forma_pago_ticket_anticipo_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: estadoDeTicket(row.estado_ticket_anticipo),
      tipo: "anticipo",
      esTicket: true,
    });
  }

  // Pasada 5: rectificativas (Serie 3) de reparación y de revisión — ambas
  // colapsan al mismo tipo 'rectificativa' en el original.
  const numRect = texto(row.numero_factura_rectificativa);
  if (numRect && numeroValido(numRect)) {
    let total = num(row.total_factura_rectificativa);
    if (!total) {
      const orig = num(row.total_factura) || num(row.total_factura_mensajeria) || num(row.total_factura_revision);
      if (orig > 0) total = -orig;
    }
    facturas.push({
      ...base,
      // Una rectificativa anula la factura original para el MISMO cliente
      // al que se le cobró (cliente_factura) — no tiene su propio campo de
      // cliente en el backend porque siempre reutiliza ese.
      ...aplicarClienteFactura(base, row.cliente_factura),
      numero: numRect,
      url: urlValida(texto(row.url_factura_rectificativa)),
      total,
      fecha: row.fecha_factura_rectificativa,
      formaPago: texto(row.forma_pago),
      banco: texto(row.banco),
      estadoFactura: texto(row.estado_factura_rectificativa),
      tipo: "rectificativa",
      tipoOriginal: "reparacion",
      motivo: texto(row.motivo_rectificativa),
    });
  }
  const numRectRev = texto(row.numero_factura_rectificativa_revision);
  if (numRectRev && numeroValido(numRectRev)) {
    let total = num(row.total_factura_rectificativa_revision);
    if (!total) {
      const origRev = num(row.total_factura_revision);
      if (origRev > 0) total = -origRev;
    }
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_revision),
      numero: numRectRev,
      url: urlValida(texto(row.url_factura_rectificativa_revision)),
      total,
      fecha: row.fecha_factura_rectificativa_revision,
      formaPago: texto(row.forma_pago_revision),
      banco: texto(row.banco_revision),
      estadoFactura: texto(row.estado_factura_rectificativa),
      tipo: "rectificativa",
      tipoOriginal: "revision",
      motivo: texto(row.motivo_rectificativa),
    });
  }

  // Pasada 6: corregidas (misma serie original, tras la rectificativa) de
  // revisión y de reparación — colapsan al mismo tipo 'corregida', con
  // tipoOriginal para distinguir el badge.
  const numCorrRev = texto(row.numero_factura_corregida_revision);
  if (numCorrRev && numeroValido(numCorrRev)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_corregida),
      numero: numCorrRev,
      url: urlValida(texto(row.url_factura_corregida_revision)),
      total: num(row.total_factura_corregida_revision),
      fecha: row.fecha_factura_corregida_revision,
      formaPago: texto(row.forma_pago_revision),
      banco: texto(row.banco_revision),
      estadoFactura: "",
      tipo: "corregida",
      tipoOriginal: "revision",
    });
  }
  const numCorr = texto(row.numero_factura_corregida);
  if (numCorr && numeroValido(numCorr)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura_corregida),
      numero: numCorr,
      url: urlValida(texto(row.url_factura_corregida)),
      total: num(row.total_factura_corregida),
      fecha: row.fecha_factura_corregida,
      formaPago: texto(row.forma_pago),
      banco: texto(row.banco),
      estadoFactura: "",
      tipo: "corregida",
      tipoOriginal: "reparacion",
    });
  }

  // Pasada 7: "Ticket Rápido" — Serie 4 propia de tickets (numeración
  // propia desde 1000, prefijo "4-" — decisión explícita del usuario,
  // 2026-08-27: separa del todo los tickets de la numeración de facturas
  // reales; antes era "1-"/Serie 1, compartida solo a efectos de
  // filtros/informes). Usa su propia secuencia — ticket_venta_seq, nunca
  // factura_serie1_seq. Se trata como el mismo proceso de facturación
  // desde que existe: sale en Facturas de Clientes/Reporte de Facturas
  // igual que cualquier otro tipo, con el mismo Estado Cobrada/Pendiente
  // que una factura real.
  const numTicket = texto(row.numero_ticket);
  if (numTicket && numeroValido(numTicket)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(base, row.cliente_factura),
      numero: numTicket,
      url: urlValida(texto(row.url_ticket)),
      total: num(row.total_ticket),
      fecha: row.fecha_ticket,
      formaPago: texto(row.forma_pago_ticket),
      banco: texto(row.banco_ticket),
      formaPagoDesglose: Array.isArray(row.forma_pago_ticket_desglose)
        ? row.forma_pago_ticket_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: estadoDeTicket(row.estado_ticket),
      tipo: "ticket",
      motivo: texto(row.motivo_ticket_negativo),
    });
  }

  // Pasada 8: rectificativa de ticket (Serie 3, secuencia propia
  // ticket_rectificativa_seq) — mismo tipo "rectificativa" que ya usan
  // reparación/revisión, distinguido por tipoOriginal: "ticket". Las
  // rectificativas/corregidas de ticket no tienen forma de pago propia en
  // BD: heredan la del ticket original (devolver un ticket pagado en
  // efectivo es devolver efectivo — así la vista Efectivo puede restarlo).
  const numTicketRect = texto(row.numero_ticket_rectificativa);
  if (numTicketRect && numeroValido(numTicketRect)) {
    facturas.push({
      ...base,
      numero: numTicketRect,
      url: urlValida(texto(row.url_ticket_rectificativa)),
      total: num(row.total_ticket_rectificativa),
      fecha: row.fecha_ticket_rectificativa,
      formaPago: texto(row.forma_pago_ticket),
      banco: texto(row.banco_ticket),
      estadoFactura: "Devolución",
      tipo: "rectificativa",
      tipoOriginal: "ticket",
      motivo: texto(row.motivo_ticket_rectificativa),
    });
  }

  // Pasada 9: corregida de ticket (Serie 1 de nuevo, misma ticket_venta_seq
  // que el original — un ticket corregida es, igual que una factura
  // corregida, un documento nuevo e independiente).
  const numTicketCorr = texto(row.numero_ticket_corregida);
  if (numTicketCorr && numeroValido(numTicketCorr)) {
    facturas.push({
      ...base,
      numero: numTicketCorr,
      url: urlValida(texto(row.url_ticket_corregida)),
      total: num(row.total_ticket_corregida),
      fecha: row.fecha_ticket_corregida,
      formaPago: texto(row.forma_pago_ticket),
      banco: texto(row.banco_ticket),
      estadoFactura: estadoDeTicket(row.estado_ticket_corregida),
      tipo: "corregida",
      tipoOriginal: "ticket",
    });
  }

  // Pasada 10: ticket de revisión (Marcar revisión pagada → Ticket) —
  // colapsa al mismo tipo "revision" que la factura real de revisión
  // (mismo badge/filtro "Revisión Pagada"), distinguido por esTicket para
  // que el detalle abra su propio ciclo (columnas propias, migración 054).
  const numTicketRev = texto(row.numero_ticket_revision);
  if (numTicketRev && numeroValido(numTicketRev)) {
    facturas.push({
      ...base,
      numero: numTicketRev,
      url: urlValida(texto(row.url_ticket_revision)),
      total: num(row.total_ticket_revision) || 20,
      fecha: row.fecha_ticket_revision,
      formaPago: texto(row.forma_pago_ticket_revision),
      banco: texto(row.banco_ticket_revision),
      formaPagoDesglose: Array.isArray(row.forma_pago_ticket_revision_desglose)
        ? row.forma_pago_ticket_revision_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: estadoDeTicket(row.estado_ticket_revision),
      tipo: "revision",
      esTicket: true,
      motivo: texto(row.motivo_ticket_revision_negativo),
    });
  }

  // Pasada 11: rectificativa del ticket de revisión (Serie 3, misma
  // ticket_rectificativa_seq compartida) — tipoOriginal "ticket_revision"
  // para distinguirla de la rectificativa de la factura real de revisión.
  const numTicketRevRect = texto(row.numero_ticket_revision_rectificativa);
  if (numTicketRevRect && numeroValido(numTicketRevRect)) {
    facturas.push({
      ...base,
      numero: numTicketRevRect,
      url: urlValida(texto(row.url_ticket_revision_rectificativa)),
      total: num(row.total_ticket_revision_rectificativa),
      fecha: row.fecha_ticket_revision_rectificativa,
      formaPago: texto(row.forma_pago_ticket_revision),
      banco: texto(row.banco_ticket_revision),
      estadoFactura: "Devolución",
      tipo: "rectificativa",
      tipoOriginal: "ticket_revision",
      motivo: texto(row.motivo_ticket_revision_rectificativa),
    });
  }

  // Pasada 12: corregida del ticket de revisión (Serie 1, misma
  // ticket_venta_seq compartida).
  const numTicketRevCorr = texto(row.numero_ticket_revision_corregida);
  if (numTicketRevCorr && numeroValido(numTicketRevCorr)) {
    facturas.push({
      ...base,
      numero: numTicketRevCorr,
      url: urlValida(texto(row.url_ticket_revision_corregida)),
      total: num(row.total_ticket_revision_corregida),
      fecha: row.fecha_ticket_revision_corregida,
      formaPago: texto(row.forma_pago_ticket_revision),
      banco: texto(row.banco_ticket_revision),
      estadoFactura: estadoDeTicket(row.estado_ticket_revision_corregida),
      tipo: "corregida",
      tipoOriginal: "ticket_revision",
    });
  }

  return facturas;
}

// ── Reparaciones: rectificativas/corregidas históricas (sustituidas) ────
// GET /v1/lecturas/reparaciones-facturas-historicas — ciclos intermedios
// de rectificar→corregir que ya no ocupan la columna vigente de
// reparaciones (ver comentario en esa ruta, server.js). El total se
// guarda en factura_operaciones.total_factura desde la migración 029 —
// para ciclos generados ANTES de esa migración, total_factura es NULL y
// se muestra "—" (esa cifra ya no existe en ningún sitio salvo el PDF).

interface FilaFacturaHistoricaSql {
  resguardo: string;
  tipo: "rectificativa" | "rectificativa_revision" | "corregida" | "corregida_revision";
  numero_factura: string;
  url_pdf: string | null;
  confirmado_en: string | null;
  total_factura: string | number | null;
  /** Foto del cliente en el momento de confirmar ESTA rectificativa/
      corregida (migración 035) — null en ciclos sustituidos antes de esa
      migración, o en cualquiera que nunca tuvo cliente distinto al del
      resguardo. Sin esto, un ciclo ya sustituido no tenía forma de saber
      a nombre de quién se emitió de verdad (bug real reportado). */
  cliente_snapshot: ClienteFacturaJson | string | null;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  cliente_email: string | null;
  dni_cif: string | null;
  equipo_modelo: string | null;
  estado_entrega: string | null;
  forma_pago: string | null;
  banco: string | null;
}

export function expandirFacturaHistorica(row: FilaFacturaHistoricaSql): FacturaCliente | null {
  const numero = texto(row.numero_factura);
  if (!numero || !numeroValido(numero)) return null;
  const esCorregida = row.tipo === "corregida" || row.tipo === "corregida_revision";
  const esRevision = row.tipo === "rectificativa_revision" || row.tipo === "corregida_revision";
  const base = { cliente: texto(row.cliente_nombre), telefono: texto(row.cliente_telefono), dniCif: texto(row.dni_cif) };
  const conCliente = aplicarClienteFactura(base, row.cliente_snapshot);
  return {
    resguardo: texto(row.resguardo),
    cliente: conCliente.cliente,
    telefono: conCliente.telefono,
    email: texto(row.cliente_email),
    dniCif: conCliente.dniCif,
    equipo: texto(row.equipo_modelo),
    estadoEntrega: texto(row.estado_entrega),
    fecha: row.confirmado_en,
    total: num(row.total_factura),
    formaPago: texto(row.forma_pago),
    banco: texto(row.banco),
    estadoFactura: esCorregida ? "" : "Devolución",
    numero,
    url: urlValida(texto(row.url_pdf)),
    tipo: esCorregida ? "corregida" : "rectificativa",
    tipoOriginal: esRevision ? "revision" : "reparacion",
    historica: true,
  };
}

// ── Alquileres (pasadas 7-10 del original) ──────────────────────────────

const PRECIO_RECOGIDA_CON_IVA = Math.round(12.4 * 1.21 * 100) / 100;

interface FilaAlquilerSql {
  alquiler_id: string;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  cliente_email: string | null;
  cliente_dni: string | null;
  fecha_inicio: string | null;
  total_previsto: string | number | null;
  total_cobrado: string | number | null;
  fianza_cobrada: string | number | null;
  envio_activado: string | null;
  metodo_pago: string | null;
  banco: string | null;
  /** Forma de pago propia de la devolución (rectificativa) — independiente
      de metodo_pago, que es el de la factura original. null en
      rectificativas generadas antes de esta columna (2026-10-06): se cae
      a metodo_pago como antes, único dato que había entonces. */
  /** Desglose de la factura principal cuando es "Multiforma". */
  forma_pago_desglose?: { forma: string; monto: string | number; banco: string | null }[] | null;
  forma_pago_rectificativa: string | null;
  banco_rectificativa: string | null;
  forma_pago_rectificativa_desglose: { forma: string; monto: number; banco: string | null }[] | null;
  estado_factura: string | null;

  numero_factura: string | null;
  url_factura: string | null;

  numero_factura_rectificativa: string | null;
  url_factura_rectificativa: string | null;
  total_factura_rectificativa: string | number | null;

  /** Foto de la rectificativa vigente justo antes de generar una corregida
      (migración 039) — numero_factura_rectificativa se limpia al confirmar
      la corregida (deja de ser "la corrección activa"), así que sin esto
      esa rectificativa desaparecía por completo del listado en cuanto se
      corregía, aunque siguiera siendo un documento fiscal real y
      confirmado (bug real reportado con PDF real: factura rectificativa
      generada y confirmada, invisible en el listado tras la corregida).
      null en ciclos sustituidos antes de la migración — ese dato ya se
      perdió, no se puede reconstruir retroactivamente. */
  numero_factura_rectificativa_anterior: string | null;
  url_factura_rectificativa_anterior: string | null;
  total_factura_rectificativa_anterior: string | number | null;

  numero_factura_corregida: string | null;
  url_factura_corregida: string | null;
  total_factura_corregida: string | number | null;

  numero_factura_anterior: string | null;
  url_factura_anterior: string | null;
  total_factura_anterior: string | number | null;

  numero_factura_recogida: string | null;
  url_factura_recogida: string | null;
  estado_factura_recogida: string | null;

  numero_factura_inicial: string | null;
  url_factura_inicial: string | null;
  total_factura_inicial: string | number | null;

  cliente_factura: ClienteFacturaJson | string | null;
  /** Foto del cliente vigente cuando la factura "anterior"/"inicial"
      quedó sustituida (migración 036) — numero_factura_anterior/_inicial
      comparten fila con la factura VIGENTE, así que sin esto esas dos
      filas históricas mostraban el cliente de la corrección más reciente
      en vez del que realmente tenían (bug real reportado con PDF real).
      null en ciclos sustituidos antes de la migración — ese dato ya se
      perdió, no se puede reconstruir retroactivamente. */
  cliente_factura_anterior: ClienteFacturaJson | string | null;
  cliente_factura_inicial: ClienteFacturaJson | string | null;
  motivo_rectificativa?: string | null;
}

export function expandirAlquiler(row: FilaAlquilerSql, fechasFactura: Record<string, string> = {}): FacturaCliente[] {
  const { nombre, telefono } = repararNombreTelefono(texto(row.cliente_nombre), texto(row.cliente_telefono));
  const clienteRegistrado = { cliente: nombre, telefono, dniCif: texto(row.cliente_dni) };
  // fecha_inicio es una única fecha por ALQUILER (cuándo empezó), no una
  // fecha de emisión por DOCUMENTO — solo coincide con la fecha real de un
  // documento si se generó el mismo día que empieza el alquiler. La fecha
  // real de cada documento vive en factura_operaciones.confirmado_en
  // (fechasFactura, indexado por numero_factura); fecha_inicio queda solo
  // como último recurso para documentos sin operación registrada (datos
  // legacy anteriores a factura_operaciones).
  const fechaDe = (numero: string) => fechasFactura[numero] || row.fecha_inicio;
  const base = {
    resguardo: texto(row.alquiler_id),
    ...aplicarClienteFactura(clienteRegistrado, row.cliente_factura),
    email: texto(row.cliente_email),
    equipo: "",
    estadoEntrega: "",
    fecha: row.fecha_inicio,
    esAlquiler: true as const,
  };
  const facturas: FacturaCliente[] = [];

  const previsto = num(row.total_previsto);
  const fianza = num(row.fianza_cobrada);
  const envio = texto(row.envio_activado).toUpperCase() === "SI" ? PRECIO_RECOGIDA_CON_IVA : 0;

  // Pasada 7: factura principal del alquiler.
  {
    const { numero, url } = repararNumeroUrl(texto(row.numero_factura), texto(row.url_factura));
    if (numero && numeroValido(numero)) {
      const cobrado = num(row.total_cobrado);
      facturas.push({
        ...base,
        numero,
        fecha: fechaDe(numero),
        url: urlValida(url),
        total: totalFacturaPrincipalAlquiler({ cobrado, previsto, fianzaBase: fianza, envio }),
        formaPago: texto(row.metodo_pago),
        banco: texto(row.banco),
        formaPagoDesglose: Array.isArray(row.forma_pago_desglose)
          ? row.forma_pago_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
          : null,
        estadoFactura: texto(row.estado_factura),
        tipo: "alquiler",
      });
    }
  }

  // Pasada 8: rectificativa de alquiler (ajuste de duración).
  {
    const { numero, url } = repararNumeroUrl(texto(row.numero_factura_rectificativa), texto(row.url_factura_rectificativa));
    if (numero && numeroValido(numero)) {
      const totalRect = num(row.total_factura_rectificativa);
      facturas.push({
        ...base,
        numero,
        fecha: fechaDe(numero),
        url: urlValida(url),
        total: totalRectificativaAlquiler({ guardado: totalRect, previsto, fianzaBase: fianza }),
        formaPago: texto(row.forma_pago_rectificativa) || texto(row.metodo_pago),
        banco: texto(row.banco_rectificativa) || texto(row.banco),
        formaPagoDesglose: Array.isArray(row.forma_pago_rectificativa_desglose)
          ? row.forma_pago_rectificativa_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
          : null,
        estadoFactura: "",
        tipo: "rectificativa",
        motivo: texto(row.motivo_rectificativa),
      });
    }
  }

  // Pasada 8-bis: corregida de alquiler (datos legacy no promovidos aún).
  const numCorr = texto(row.numero_factura_corregida);
  if (numCorr && numeroValido(numCorr)) {
    facturas.push({
      ...base,
      numero: numCorr,
      fecha: fechaDe(numCorr),
      url: urlValida(texto(row.url_factura_corregida)),
      total: num(row.total_factura_corregida),
      formaPago: texto(row.metodo_pago),
      banco: texto(row.banco),
      estadoFactura: texto(row.estado_factura),
      tipo: "alquiler",
    });
  }

  // Pasada 8-ter: factura activa anterior (corregida intermedia).
  const numAnt = texto(row.numero_factura_anterior);
  if (numAnt && numeroValido(numAnt)) {
    facturas.push({
      ...base,
      ...aplicarClienteFactura(clienteRegistrado, row.cliente_factura_anterior),
      numero: numAnt,
      fecha: fechaDe(numAnt),
      url: urlValida(texto(row.url_factura_anterior)),
      total: num(row.total_factura_anterior),
      formaPago: texto(row.metodo_pago),
      banco: texto(row.banco),
      estadoFactura: texto(row.estado_factura),
      tipo: "alquiler",
    });
  }

  // Pasada 8-quater: rectificativa que quedó sustituida por una corregida
  // posterior (migración 039) — sin esto, la rectificativa desaparecía del
  // listado en cuanto se generaba la corregida, pese a seguir siendo un
  // documento fiscal real y confirmado.
  const numRectAnt = texto(row.numero_factura_rectificativa_anterior);
  if (numRectAnt && numeroValido(numRectAnt)) {
    facturas.push({
      ...base,
      numero: numRectAnt,
      fecha: fechaDe(numRectAnt),
      url: urlValida(texto(row.url_factura_rectificativa_anterior)),
      total: totalRectificativaAlquiler({ guardado: num(row.total_factura_rectificativa_anterior), previsto, fianzaBase: fianza }),
      formaPago: texto(row.metodo_pago),
      banco: texto(row.banco),
      estadoFactura: "",
      tipo: "rectificativa",
      motivo: texto(row.motivo_rectificativa),
    });
  }

  // Pasada 9: recogida a domicilio (importe fijo, siempre con IVA).
  const numRec = texto(row.numero_factura_recogida);
  if (numRec && numeroValido(numRec)) {
    facturas.push({
      ...base,
      numero: numRec,
      fecha: fechaDe(numRec),
      url: urlValida(texto(row.url_factura_recogida)),
      total: PRECIO_RECOGIDA_CON_IVA,
      formaPago: texto(row.metodo_pago),
      banco: texto(row.banco),
      estadoFactura: texto(row.estado_factura_recogida),
      tipo: "recogida",
    });
  }

  // Pasada 10: factura inicial (antes del ajuste/devolución).
  {
    const { numero, url } = repararNumeroUrl(texto(row.numero_factura_inicial), texto(row.url_factura_inicial));
    if (numero && numeroValido(numero)) {
      const totalInicial = num(row.total_factura_inicial);
      facturas.push({
        ...base,
        ...aplicarClienteFactura(clienteRegistrado, row.cliente_factura_inicial),
        numero,
        fecha: fechaDe(numero),
        url: urlValida(url),
        total: totalInicial > 0 ? totalInicial : totalFacturaPrincipalAlquiler({ cobrado: 0, previsto, fianzaBase: fianza, envio }),
        formaPago: texto(row.metodo_pago),
        banco: texto(row.banco),
        estadoFactura: "",
        tipo: "alquiler",
      });
    }
  }

  return facturas;
}

// ── Facturas manuales (pasada 11 del original) ──────────────────────────

interface FilaFacturaManualSql {
  id: string;
  numero_factura: string | null;
  fecha_factura: string | null;
  cliente_nombre: string | null;
  cliente_dni: string | null;
  cliente_telefono: string | null;
  cliente_email: string | null;
  forma_pago: string | null;
  forma_pago_desglose: { forma: string; monto: string | number; banco: string | null }[] | null;
  banco: string | null;
  total_factura: string | number | null;
  url_factura: string | null;
  estado_factura: string | null;
  num_factura_rectificativa: string | null;
  url_factura_rectificativa: string | null;
  total_factura_rectificativa: string | number | null;
  fecha_factura_rectificativa: string | null;
  motivo_rectificativa?: string | null;
  numero_factura_corregida: string | null;
  url_factura_corregida: string | null;
  total_factura_corregida: string | number | null;
}

/** Recorre TODAS las filas de golpe (no una por una) porque la corregida
    de una factura manual solo se muestra si esa factura no tiene ya su
    propia fila en la tabla — hace falta el índice completo de IDs para
    saberlo, igual que `_manIdsExistentes` en el original. */
export function expandirManuales(filas: FilaFacturaManualSql[]): FacturaCliente[] {
  const idsExistentes = new Set(filas.map((f) => texto(f.id)).filter(Boolean));
  const facturas: FacturaCliente[] = [];

  for (const row of filas) {
    const numM = texto(row.numero_factura);
    if (!numM) continue;
    const idM = texto(row.id);
    const resguardoM = idM || `MANUAL-${numM}`;
    const totalM = num(row.total_factura);
    const base = {
      cliente: texto(row.cliente_nombre),
      telefono: texto(row.cliente_telefono),
      email: texto(row.cliente_email),
      dniCif: texto(row.cliente_dni),
      equipo: "",
      estadoEntrega: "",
      esManual: true as const,
    };

    facturas.push({
      ...base,
      resguardo: resguardoM,
      numero: numM,
      url: urlValida(texto(row.url_factura)),
      total: totalM,
      fecha: row.fecha_factura,
      formaPago: texto(row.forma_pago),
      banco: texto(row.banco),
      formaPagoDesglose: Array.isArray(row.forma_pago_desglose)
        ? row.forma_pago_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
        : null,
      estadoFactura: texto(row.estado_factura),
      tipo: "manual",
      motivo: totalM < 0 ? texto(row.motivo_rectificativa) : undefined,
    });

    const numRectM = texto(row.num_factura_rectificativa);
    if (numRectM) {
      facturas.push({
        ...base,
        resguardo: resguardoM,
        numero: numRectM,
        url: urlValida(texto(row.url_factura_rectificativa)),
        total: num(row.total_factura_rectificativa),
        fecha: row.fecha_factura_rectificativa,
        formaPago: texto(row.forma_pago),
        banco: texto(row.banco),
        formaPagoDesglose: Array.isArray(row.forma_pago_desglose)
          ? row.forma_pago_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
          : null,
        estadoFactura: "Devolución",
        tipo: "rectificativa",
        motivo: texto(row.motivo_rectificativa),
      });
    }

    const numCorrM = texto(row.numero_factura_corregida);
    // Desde 2027 el id de una manual lleva el año («MANUAL-2027-1-000005») porque el número se repite entre años: se reconocen ambas formas.
    const corrYaTieneFila = idsExistentes.has(`MANUAL-${numCorrM}`) || [...idsExistentes].some((id) => /^MANUAL-20\d\d-/.test(id) && id.endsWith(`-${numCorrM}`));
    if (numCorrM && !corrYaTieneFila) {
      facturas.push({
        ...base,
        resguardo: `MANUAL-${numCorrM}`,
        numero: numCorrM,
        url: urlValida(texto(row.url_factura_corregida)),
        total: num(row.total_factura_corregida) || totalM,
        fecha: row.fecha_factura,
        formaPago: texto(row.forma_pago),
        banco: texto(row.banco),
        formaPagoDesglose: Array.isArray(row.forma_pago_desglose)
          ? row.forma_pago_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco }))
          : null,
        estadoFactura: "Emitida",
        tipo: "manual",
      });
    }
  }

  return facturas;
}

// ── Tickets manuales (kelatos_app.tickets_manuales, migración 055) ─────
// "Ticket Manual" persistido, sin reparación ni venta asociada — mismo
// tratamiento standalone que facturas manuales, pero un ticket NO crea una
// fila nueva al corregirse (a diferencia de expandirManuales): reutiliza
// las mismas columnas de un solo slot que ya usan reparación/revisión/
// venta (rectificativa/corregida se sobrescriben en cada ciclo, mismo
// documento — id = TICKETMAN-<numero original>).

interface FilaTicketManualSql {
  id: string;
  numero_ticket: string | null;
  fecha_ticket: string | null;
  fecha_creacion: string | null;
  total_ticket: string | number | null;
  url_ticket: string | null;
  estado_ticket: string | null;
  forma_pago_ticket: string | null;
  banco_ticket: string | null;
  numero_ticket_rectificativa: string | null;
  url_ticket_rectificativa: string | null;
  total_ticket_rectificativa: string | number | null;
  fecha_ticket_rectificativa: string | null;
  numero_ticket_corregida: string | null;
  url_ticket_corregida: string | null;
  total_ticket_corregida: string | number | null;
  fecha_ticket_corregida: string | null;
  estado_ticket_corregida: string | null;
  cliente_nombre: string | null;
  cliente_email: string | null;
  motivo_ticket_negativo?: string | null;
  motivo_ticket_rectificativa?: string | null;
}

/** Estado guardado de un ticket → estado que se muestra. «Devolución» (ticket de importe negativo) se respeta: antes todo lo que no era «Pendiente» se enseñaba como «Cobrada». */
function estadoDeTicket(v: unknown): string {
  const e = String(v ?? "").trim();
  if (e === "Pendiente") return "Pendiente";
  if (/^devoluci[oó]n$/i.test(e)) return "Devolución";
  return "Cobrada";
}

/** Documento de importe negativo que no lleva número de rectificativa: una
    factura manual o un ticket manual negativo. Es una devolución, no un cobro. */
export function esDevolucionNegativa(f: Pick<FacturaCliente, "tipo" | "total" | "esTicketManual">): boolean {
  return f.total < 0 && (f.tipo === "manual" || (f.tipo === "ticket" && !!f.esTicketManual));
}

export function expandirTicketsManuales(filas: FilaTicketManualSql[]): FacturaCliente[] {
  const facturas: FacturaCliente[] = [];

  for (const row of filas) {
    const numT = texto(row.numero_ticket);
    if (!numT) continue;
    const idT = texto(row.id);
    const totalT = num(row.total_ticket);
    // Cliente — un Ticket Manual solo pide el email (migración 059), sin
    // campo de nombre propio (petición del usuario: "solo el mail solo el
    // campo correo"), así que la columna "Cliente" del listado quedaba
    // siempre vacía. Se muestra el nombre si existe (viene de "Buscar
    // cliente"), y si no, el email — así nunca queda en blanco y se sabe
    // a quién se le envió, aunque no se identificara por nombre. Petición
    // del usuario, 2026-08-27: "que salga el correo para que no quede
    // vacio... pero si eligieron un cliente que salga el nombre".
    const clienteEmailT = texto(row.cliente_email);
    const clienteNombreT = texto(row.cliente_nombre) || clienteEmailT;
    const base = {
      resguardo: idT,
      cliente: clienteNombreT, telefono: "", email: clienteEmailT, dniCif: "",
      equipo: "", estadoEntrega: "",
      esTicketManual: true as const,
    };

    facturas.push({
      ...base,
      numero: numT,
      url: urlValida(texto(row.url_ticket)),
      total: totalT,
      fecha: row.fecha_ticket || row.fecha_creacion,
      formaPago: texto(row.forma_pago_ticket),
      banco: texto(row.banco_ticket),
      estadoFactura: estadoDeTicket(row.estado_ticket),
      tipo: "ticket",
      motivo: texto(row.motivo_ticket_negativo),
      sinMovimientoCaja: totalT < 0 && /no se cobr/i.test(texto(row.motivo_ticket_negativo)) ? true : undefined,
    });

    const numRectT = texto(row.numero_ticket_rectificativa);
    if (numRectT) {
      facturas.push({
        ...base,
        numero: numRectT,
        url: urlValida(texto(row.url_ticket_rectificativa)),
        total: num(row.total_ticket_rectificativa),
        fecha: row.fecha_ticket_rectificativa,
        formaPago: texto(row.forma_pago_ticket),
        banco: texto(row.banco_ticket),
        estadoFactura: "Devolución",
        tipo: "rectificativa",
        tipoOriginal: "ticket",
        motivo: texto(row.motivo_ticket_rectificativa),
      });
    }

    const numCorrT = texto(row.numero_ticket_corregida);
    if (numCorrT) {
      facturas.push({
        ...base,
        numero: numCorrT,
        url: urlValida(texto(row.url_ticket_corregida)),
        total: num(row.total_ticket_corregida) || totalT,
        fecha: row.fecha_ticket_corregida,
        formaPago: texto(row.forma_pago_ticket),
        banco: texto(row.banco_ticket),
        estadoFactura: estadoDeTicket(row.estado_ticket_corregida),
        tipo: "corregida",
        tipoOriginal: "ticket",
      });
    }
  }

  return facturas;
}

// ── Ventas (pasada única + rectificativa/corregida — igual patrón que
// facturas manuales) — hasta la migración 075 esta lista nunca incluía
// ventas (el original tampoco lo hacía; solo "Reporte de Facturas" las
// mostraba, en modo solo lectura, con url/formaPago siempre vacíos porque
// esas columnas ni existían todavía). Ahora que la Factura real de un
// pedido sí guarda su URL/ciclo completo (ver venta-factura-modal-shell.tsx),
// se refleja aquí igual que cualquier otro origen — petición del usuario,
// 2026-09-03: poder filtrar/identificar facturas de pedidos de venta desde
// esta misma lista.

interface FilaVentaSql {
  venta_id: string;
  numero_factura: string | null;
  url_factura: string | null;
  fecha_factura: string | null;
  total_factura: string | number | null;
  estado_factura: string | null;
  forma_pago_factura: string | null;
  forma_pago_factura_desglose?: { forma: string; monto: string | number; banco: string | null }[] | null;
  forma_pago_ticket_desglose?: { forma: string; monto: string | number; banco: string | null }[] | null;
  banco_factura: string | null;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  cliente_email: string | null;
  cliente_factura: ClienteFacturaJson | string | null;
  numero_factura_rectificativa: string | null;
  url_factura_rectificativa: string | null;
  total_factura_rectificativa: string | number | null;
  fecha_factura_rectificativa: string | null;
  motivo_factura_rectificativa?: string | null;
  numero_factura_corregida: string | null;
  url_factura_corregida: string | null;
  total_factura_corregida: string | number | null;
  fecha_factura_corregida: string | null;
  estado_factura_corregida: string | null;

  // Ticket de venta (Serie 4, no fiscal) — alternativa excluyente a la
  // Factura real de arriba (Nuevo Pedido de Piezas: Factura o Ticket, nunca
  // ambos). Bug real reportado, 2026-09-03: un ticket generado por error
  // (venta_id 55, 4-000046) no aparecía en ningún listado porque esta
  // función nunca leyó numero_ticket — solo numero_factura.
  numero_ticket: string | null;
  url_ticket: string | null;
  fecha_ticket: string | null;
  total_ticket: string | number | null;
  estado_ticket: string | null;
  forma_pago_ticket: string | null;
  banco_ticket: string | null;

  numero_ticket_rectificativa: string | null;
  url_ticket_rectificativa: string | null;
  total_ticket_rectificativa: string | number | null;
  fecha_ticket_rectificativa: string | null;
  motivo_ticket_rectificativa?: string | null;
  motivo_ticket_negativo?: string | null;

  numero_ticket_corregida: string | null;
  url_ticket_corregida: string | null;
  total_ticket_corregida: string | number | null;
  fecha_ticket_corregida: string | null;
  estado_ticket_corregida: string | null;
}

export function expandirVenta(row: FilaVentaSql): FacturaCliente[] {
  const clienteRegistrado = { cliente: texto(row.cliente_nombre), telefono: texto(row.cliente_telefono), dniCif: "" };
  const base = {
    resguardo: texto(row.venta_id),
    ...aplicarClienteFactura(clienteRegistrado, row.cliente_factura),
    email: texto(row.cliente_email),
    equipo: "",
    estadoEntrega: "",
    esVenta: true as const,
  };
  const facturas: FacturaCliente[] = [];

  const numV = texto(row.numero_factura);
  if (numV && numeroValido(numV)) {
    facturas.push({
      ...base,
      numero: numV,
      url: urlValida(texto(row.url_factura)),
      total: num(row.total_factura),
      fecha: row.fecha_factura,
      formaPago: texto(row.forma_pago_factura),
      banco: texto(row.banco_factura),
      formaPagoDesglose: Array.isArray(row.forma_pago_factura_desglose) ? row.forma_pago_factura_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco })) : null,
      estadoFactura: texto(row.estado_factura),
      tipo: "venta",
    });

    const numRect = texto(row.numero_factura_rectificativa);
    if (numRect && numeroValido(numRect)) {
      facturas.push({
        ...base,
        numero: numRect,
        url: urlValida(texto(row.url_factura_rectificativa)),
        total: num(row.total_factura_rectificativa),
        fecha: row.fecha_factura_rectificativa,
        formaPago: texto(row.forma_pago_factura),
        banco: texto(row.banco_factura),
        estadoFactura: "Devolución",
        tipo: "rectificativa",
        tipoOriginal: "venta",
        motivo: texto(row.motivo_factura_rectificativa),
      });
    }

    const numCorr = texto(row.numero_factura_corregida);
    if (numCorr && numeroValido(numCorr)) {
      facturas.push({
        ...base,
        numero: numCorr,
        url: urlValida(texto(row.url_factura_corregida)),
        total: num(row.total_factura_corregida),
        fecha: row.fecha_factura_corregida,
        formaPago: texto(row.forma_pago_factura),
        banco: texto(row.banco_factura),
        estadoFactura: row.estado_factura_corregida || "",
        tipo: "corregida",
        tipoOriginal: "venta",
      });
    }
  }

  const numT = texto(row.numero_ticket);
  if (numT && numeroValido(numT)) {
    facturas.push({
      ...base,
      numero: numT,
      url: urlValida(texto(row.url_ticket)),
      total: num(row.total_ticket),
      fecha: row.fecha_ticket,
      formaPago: texto(row.forma_pago_ticket),
      banco: texto(row.banco_ticket),
      formaPagoDesglose: Array.isArray(row.forma_pago_ticket_desglose) ? row.forma_pago_ticket_desglose.map((d) => ({ forma: d.forma, monto: num(d.monto), banco: d.banco })) : null,
      estadoFactura: estadoDeTicket(row.estado_ticket),
      tipo: "ticket",
      motivo: texto(row.motivo_ticket_negativo),
    });

    const numTRect = texto(row.numero_ticket_rectificativa);
    if (numTRect && numeroValido(numTRect)) {
      facturas.push({
        ...base,
        numero: numTRect,
        url: urlValida(texto(row.url_ticket_rectificativa)),
        total: num(row.total_ticket_rectificativa),
        fecha: row.fecha_ticket_rectificativa,
        formaPago: texto(row.forma_pago_ticket),
        banco: texto(row.banco_ticket),
        estadoFactura: "Devolución",
        tipo: "rectificativa",
        tipoOriginal: "venta_ticket",
        motivo: texto(row.motivo_ticket_rectificativa),
      });
    }

    const numTCorr = texto(row.numero_ticket_corregida);
    if (numTCorr && numeroValido(numTCorr)) {
      facturas.push({
        ...base,
        numero: numTCorr,
        url: urlValida(texto(row.url_ticket_corregida)),
        total: num(row.total_ticket_corregida),
        fecha: row.fecha_ticket_corregida,
        formaPago: texto(row.forma_pago_ticket),
        banco: texto(row.banco_ticket),
        estadoFactura: estadoDeTicket(row.estado_ticket_corregida),
        tipo: "corregida",
        tipoOriginal: "venta_ticket",
      });
    }
  }

  return facturas;
}

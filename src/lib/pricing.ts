/**
 * TARIFAS DE AUTOMATIZACIONES — único sitio donde se cambian los precios.
 *
 * La vista /comercial/precios lee todo de aquí; no hay importes escritos en el componente.
 * - Importes en USD, implementación en pago único, mantenimiento al mes.
 * - En EUR (España) se usan los MISMOS importes, sin IVA: solo cambia el símbolo.
 * - Para cambiar un precio: edita `implementacion` / `mantenimiento` del servicio (y, si tiene desglose, el `precio` de sus `componentes`).
 * - Para añadir un servicio: copia uno del mismo bloque, dale un `id` nuevo y único.
 * - Este archivo no importa nada a propósito, para poder probarlo suelto.
 */

export type Categoria = "Chatbots" | "Voz" | "CRM/ARM" | "Operaciones" | "Marketing";
export const CATEGORIAS: Categoria[] = ["Chatbots", "Voz", "CRM/ARM", "Operaciones", "Marketing"];

export type Moneda = "USD" | "EUR";
export const MONEDA_POR_DEFECTO: Moneda = "USD";

export type Componente = {
  nombre: string;
  /** Si el servicio se desglosa, lo que vale esta parte (en USD). Sin precio = va incluido en el total. */
  precio?: number;
};

export type Servicio = {
  id: string;
  nombre: string;
  categoria: Categoria;
  descripcion: string;
  /** null = a cotizar: se enseña pero no entra en la calculadora. */
  implementacion: {
    minimo: number;
    recomendado: number;
    maximo: number;
    /** true = el importe es «desde» (el precio real depende del caso). */
    desde?: boolean;
  } | null;
  /** Al mes, opcional para el cliente. null = este servicio no tiene mantenimiento. */
  mantenimiento: { minimo: number; maximo: number } | null;
  /** Texto libre; null = todavía sin plazo fijado. */
  plazo: string | null;
  /** Es un añadido que se vende encima de otro servicio (se suma, no va solo). */
  complemento?: boolean;
  componentes: Componente[];
  /** Qué incluye, para leerlo al cliente o ponerlo en el PDF del presupuesto. */
  incluye: string[];
  /** Costes de uso que paga el cliente aparte. */
  costesUso: string[];
  /** Notas internas para el comercial. */
  notas: string[];
};

/** Descuento automático por paquete: se aplica sobre la IMPLEMENTACIÓN, no sobre el mantenimiento. */
export const DESCUENTO_PAQUETE = { minServicios: 3, porcentaje: 15 };

/** Condiciones estándar: bloque fijo de la vista. */
export const CONDICIONES_ESTANDAR: string[] = [
  "Asesoramiento posterior a la implementación: GRATIS (incluido).",
  "30 días de ajustes tras el lanzamiento.",
  "Pago 50% al aprobar y 50% al lanzamiento. Mantenimiento opcional, sin permanencia.",
  "Costes de uso aparte, sin recargo: IA 10–30/mes; mensajes de WhatsApp iniciados por la empresa según la tarifa de Meta; minutos de voz.",
  "Paquete de 3 servicios o más: 15% de descuento en la implementación.",
  "Validez de los presupuestos: 15 días.",
];

// Notas que se repiten en varios servicios.
const NOTA_ROI = "Argumento de ROI: «con 1 o 2 ventas extra al mes se paga solo».";
const NOTA_LATAM = "En Latinoamérica es mejor ofrecer pagos en 3 cuotas (40/30/30) que hacer descuento.";
const NOTA_MIN_WHATSAPP = "Precio mínimo de WhatsApp: no bajar de 1.000.";

export const SERVICIOS: Servicio[] = [
  // ───────────── CHATBOTS ─────────────
  {
    id: "chatbot-whatsapp",
    nombre: "Chatbot WhatsApp con IA + panel de leads",
    categoria: "Chatbots",
    descripcion: "Asistente de IA en WhatsApp que atiende, califica y pasa al vendedor, con panel para ver los leads.",
    implementacion: { minimo: 1000, recomendado: 1200, maximo: 1300 },
    mantenimiento: { minimo: 100, maximo: 120 },
    plazo: "14–18 días",
    componentes: [
      { nombre: "Asistente de IA entrenado con los datos del cliente" },
      { nombre: "Embudo de 5 pasos" },
      { nombre: "Panel de leads con prioridad alta/media/baja" },
      { nombre: "Lista diaria de llamadas y estadísticas" },
    ],
    incluye: [
      "Asistente entrenado con los datos del cliente.",
      "Embudo de 5 pasos: respuesta inmediata, valor antes del precio, calificación, paso a vendedor y seguimiento automático.",
      "Panel con prioridad alta/media/baja.",
      "Lista diaria de llamadas y estadísticas.",
    ],
    costesUso: ["IA: 10–30/mes.", "Mensajes de WhatsApp iniciados por la empresa: según la tarifa de Meta."],
    notas: [NOTA_MIN_WHATSAPP, NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "chatbot-instagram",
    nombre: "Chatbot Instagram (solo)",
    categoria: "Chatbots",
    descripcion: "Asistente de IA en los mensajes directos de Instagram, con panel y medición por anuncio.",
    implementacion: { minimo: 1100, recomendado: 1100, maximo: 1100 },
    mantenimiento: { minimo: 100, maximo: 100 },
    plazo: null,
    componentes: [
      { nombre: "Respuesta a mensajes directos (DMs)" },
      { nombre: "Comentario → DM" },
      { nombre: "Clasificación de leads" },
      { nombre: "Panel" },
      { nombre: "Medición por anuncio" },
    ],
    incluye: ["Mensajes directos (DMs).", "Comentario → DM.", "Clasificación.", "Panel.", "Medición por anuncio."],
    costesUso: ["IA: 10–30/mes."],
    notas: [
      "Instagram limita los mensajes pasados unos días, así que el seguimiento largo lo hace el equipo.",
      NOTA_LATAM,
      NOTA_ROI,
    ],
  },
  {
    id: "instagram-anadido",
    nombre: "Instagram como añadido a WhatsApp",
    categoria: "Chatbots",
    descripcion: "Suma el canal de Instagram a un chatbot de WhatsApp ya contratado.",
    implementacion: { minimo: 400, recomendado: 400, maximo: 500 },
    mantenimiento: null,
    plazo: null,
    complemento: true,
    componentes: [{ nombre: "Canal de Instagram sobre el mismo asistente y panel" }],
    incluye: ["Instagram conectado al mismo asistente y al mismo panel que WhatsApp."],
    costesUso: [],
    notas: [
      "Solo se vende junto a un chatbot de WhatsApp.",
      "Si el cliente quiere ambos canales desde el principio, ofrecer el paquete WhatsApp + Instagram (1.600).",
      "Instagram limita los mensajes pasados unos días, así que el seguimiento largo lo hace el equipo.",
      NOTA_ROI,
    ],
  },
  {
    id: "paquete-whatsapp-instagram",
    nombre: "Paquete WhatsApp + Instagram",
    categoria: "Chatbots",
    descripcion: "Chatbot de WhatsApp con IA y panel de leads, más el canal de Instagram.",
    implementacion: { minimo: 1600, recomendado: 1600, maximo: 1600 },
    mantenimiento: null,
    plazo: null,
    componentes: [
      { nombre: "Chatbot WhatsApp con IA + panel de leads", precio: 1200 },
      { nombre: "Instagram como añadido", precio: 400 },
    ],
    incluye: ["Todo lo del chatbot de WhatsApp.", "Instagram conectado al mismo asistente y panel."],
    costesUso: ["IA: 10–30/mes.", "Mensajes de WhatsApp iniciados por la empresa: según la tarifa de Meta."],
    notas: [
      NOTA_MIN_WHATSAPP,
      "No sumarlo en la calculadora a «Chatbot WhatsApp» ni a «Instagram como añadido»: ya los lleva dentro.",
      "Mantenimiento: confirmar con administración (no hay importe fijado para este paquete).",
      NOTA_LATAM,
      NOTA_ROI,
    ],
  },
  {
    id: "chatbot-whatsapp-crm-arm",
    nombre: "Chatbot WhatsApp + CRM/ARM con filtros de prospección",
    categoria: "Chatbots",
    descripcion: "Chatbot de WhatsApp con embudo de calificación y ARM que registra y clasifica cada lead.",
    implementacion: { minimo: 1500, recomendado: 1500, maximo: 1500 },
    mantenimiento: { minimo: 150, maximo: 150 },
    plazo: null,
    componentes: [
      { nombre: "Agente de WhatsApp con embudo", precio: 900 },
      { nombre: "ARM Fase 1", precio: 600 },
    ],
    incluye: [
      "Agente de WhatsApp con embudo de calificación.",
      "ARM Fase 1: registro automático de leads, clasificación caliente/tibio/frío, avisos al equipo, panel de estadísticas y reporte.",
    ],
    costesUso: ["IA: 10–30/mes.", "Mensajes de WhatsApp iniciados por la empresa: según la tarifa de Meta."],
    notas: [NOTA_MIN_WHATSAPP, NOTA_LATAM, NOTA_ROI],
  },

  // ───────────── VOZ ─────────────
  {
    id: "agente-llamadas-ia",
    nombre: "Agente de llamadas con IA (Retell + Netelip)",
    categoria: "Voz",
    descripcion: "Agente de voz que atiende y hace llamadas, conectado al CRM, WhatsApp, cobros y bloqueo vía n8n.",
    implementacion: { minimo: 1200, recomendado: 1300, maximo: 1900 },
    mantenimiento: { minimo: 180, maximo: 180 },
    plazo: "3 semanas",
    componentes: [
      { nombre: "Agente de llamadas entrantes y salientes" },
      { nombre: "Integraciones con CRM, WhatsApp, cobros y bloqueo vía n8n" },
      { nombre: "Transferencia a humano" },
      { nombre: "30 días de ajustes" },
    ],
    incluye: [
      "Agente de llamadas entrantes y salientes.",
      "Integraciones con CRM, WhatsApp, cobros y bloqueo vía n8n.",
      "Transferencia a humano.",
      "30 días de ajustes.",
    ],
    costesUso: ["Retell: 0,10–0,13 USD/min.", "Telefonía: según destino."],
    notas: [NOTA_LATAM, NOTA_ROI],
  },

  // ───────────── CRM / ARM ─────────────
  {
    id: "crm-arm",
    nombre: "CRM + ARM",
    categoria: "CRM/ARM",
    descripcion: "IA sobre el CRM: completa datos, hace seguimiento y avisa al equipo.",
    implementacion: { minimo: 1200, recomendado: 1200, maximo: 1200, desde: true },
    mantenimiento: null,
    plazo: null,
    componentes: [{ nombre: "CRM" }, { nombre: "ARM: IA que completa datos, hace seguimiento y avisa" }],
    incluye: ["CRM.", "IA sobre el CRM que completa datos, hace seguimiento y avisa."],
    costesUso: ["IA: 10–30/mes."],
    notas: ["El precio es «desde»: ajustar según el alcance del cliente.", NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "panel-reportes",
    nombre: "Panel y reportes",
    categoria: "CRM/ARM",
    descripcion: "Panel con los datos del negocio y reportes para tomar decisiones.",
    implementacion: { minimo: 500, recomendado: 500, maximo: 500 },
    mantenimiento: { minimo: 40, maximo: 40 },
    plazo: null,
    componentes: [{ nombre: "Panel" }, { nombre: "Reportes" }],
    incluye: ["Panel.", "Reportes."],
    costesUso: [],
    notas: [NOTA_ROI],
  },

  // ───────────── OPERACIONES ─────────────
  {
    id: "cobranza-whatsapp",
    nombre: "Cobranza por WhatsApp",
    categoria: "Operaciones",
    descripcion: "Recordatorios de pago, enlace de pago y confirmación, todo por WhatsApp.",
    implementacion: { minimo: 700, recomendado: 700, maximo: 700 },
    mantenimiento: { minimo: 60, maximo: 60 },
    plazo: null,
    componentes: [{ nombre: "Recordatorios" }, { nombre: "Enlace de pago" }, { nombre: "Confirmación" }],
    incluye: ["Recordatorios de pago.", "Enlace de pago.", "Confirmación del pago."],
    costesUso: ["Mensajes de WhatsApp iniciados por la empresa: según la tarifa de Meta."],
    notas: [NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "solicitud-credito-alta",
    nombre: "Solicitud de crédito o alta automática",
    categoria: "Operaciones",
    descripcion: "Formulario, documentos y CRM en un solo flujo, sin pasar datos a mano.",
    implementacion: { minimo: 900, recomendado: 900, maximo: 900 },
    mantenimiento: { minimo: 70, maximo: 70 },
    plazo: null,
    componentes: [{ nombre: "Formulario" }, { nombre: "Recogida de documentos" }, { nombre: "Registro en el CRM" }],
    incluye: ["Formulario.", "Documentos.", "CRM."],
    costesUso: [],
    notas: [NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "agenda-citas",
    nombre: "Agenda y citas",
    categoria: "Operaciones",
    descripcion: "Reservas de citas con recordatorios automáticos.",
    implementacion: { minimo: 500, recomendado: 500, maximo: 500 },
    mantenimiento: null,
    plazo: null,
    componentes: [{ nombre: "Reservas" }, { nombre: "Recordatorios" }],
    incluye: ["Reservas.", "Recordatorios."],
    costesUso: [],
    notas: [NOTA_ROI],
  },
  {
    id: "documentos-backoffice",
    nombre: "Documentos, back office e integraciones a medida",
    categoria: "Operaciones",
    descripcion: "Automatizaciones a medida de documentos, back office e integraciones entre sistemas.",
    implementacion: null,
    mantenimiento: null,
    plazo: null,
    componentes: [],
    incluye: [],
    costesUso: [],
    notas: ["A cotizar: no hay precio de lista. Pasar el caso al equipo técnico para presupuestarlo."],
  },

  // ───────────── MARKETING ─────────────
  {
    id: "envios-automaticos",
    nombre: "Envíos automáticos a clientes",
    categoria: "Marketing",
    descripcion: "Regalos, bonos o campañas por reglas (compró X, cumpleaños, cliente inactivo) y envío manual en un clic.",
    implementacion: { minimo: 700, recomendado: 700, maximo: 700 },
    mantenimiento: { minimo: 90, maximo: 90 },
    plazo: "10–14 días",
    componentes: [
      { nombre: "Reglas automáticas: compró X, cumpleaños, cliente inactivo" },
      { nombre: "Envío manual en un clic" },
    ],
    incluye: ["Regalos, bonos o campañas por reglas.", "Envío manual en un clic."],
    costesUso: ["Mensajes de WhatsApp iniciados por la empresa: según la tarifa de Meta."],
    notas: [NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "captacion-leads",
    nombre: "Captación y seguimiento de leads",
    categoria: "Marketing",
    descripcion: "Formularios y Meta Ads que llegan al CRM, con secuencias de seguimiento.",
    implementacion: { minimo: 700, recomendado: 700, maximo: 700 },
    mantenimiento: null,
    plazo: null,
    componentes: [{ nombre: "Formularios y Meta Ads → CRM" }, { nombre: "Secuencias de seguimiento" }],
    incluye: ["Formularios y Meta Ads conectados al CRM.", "Secuencias de seguimiento."],
    costesUso: [],
    notas: [NOTA_LATAM, NOTA_ROI],
  },
  {
    id: "captacion-comercios",
    nombre: "Captación de comercios o afiliados",
    categoria: "Marketing",
    descripcion: "Proceso automático para captar comercios o afiliados nuevos.",
    implementacion: { minimo: 600, recomendado: 600, maximo: 600 },
    mantenimiento: { minimo: 50, maximo: 50 },
    plazo: null,
    componentes: [],
    incluye: [],
    costesUso: [],
    notas: [NOTA_LATAM, NOTA_ROI],
  },
];

// ───────────── Cálculo ─────────────

export type ResumenPaquete = {
  /** Servicios que cuentan (los «a cotizar» no entran). */
  servicios: number;
  implementacionMinimo: number;
  implementacionRecomendado: number;
  /** Importe que se descuenta de la implementación (0 si no llega al mínimo de servicios). */
  descuento: number;
  descuentoAplicado: boolean;
  implementacionRecomendadoFinal: number;
  implementacionMinimoFinal: number;
  mantenimientoMinimo: number;
  mantenimientoMaximo: number;
};

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Suma implementación y mantenimiento de los servicios elegidos. El descuento solo toca la implementación. */
export function calcularPaquete(elegidos: Servicio[]): ResumenPaquete {
  const conPrecio = elegidos.filter((s) => s.implementacion);
  const impMin = conPrecio.reduce((t, s) => t + s.implementacion!.minimo, 0);
  const impRec = conPrecio.reduce((t, s) => t + s.implementacion!.recomendado, 0);
  const aplica = conPrecio.length >= DESCUENTO_PAQUETE.minServicios;
  const factor = aplica ? 1 - DESCUENTO_PAQUETE.porcentaje / 100 : 1;
  return {
    servicios: conPrecio.length,
    implementacionMinimo: impMin,
    implementacionRecomendado: impRec,
    descuento: aplica ? redondear(impRec - impRec * factor) : 0,
    descuentoAplicado: aplica,
    implementacionRecomendadoFinal: redondear(impRec * factor),
    implementacionMinimoFinal: redondear(impMin * factor),
    mantenimientoMinimo: elegidos.reduce((t, s) => t + (s.mantenimiento?.minimo ?? 0), 0),
    mantenimientoMaximo: elegidos.reduce((t, s) => t + (s.mantenimiento?.maximo ?? 0), 0),
  };
}

/** 1200 → «US$1.200» / «1.200 €». Mismo importe en las dos monedas. */
export function formatearImporte(n: number, moneda: Moneda): string {
  const [entero, dec] = redondear(n).toFixed(2).split(".");
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const num = dec === "00" ? miles : `${miles},${dec}`;
  return moneda === "USD" ? `US$${num}` : `${num} €`;
}

/** Rango «1.000–1.300»; si mínimo y máximo coinciden, un solo importe. */
export function formatearRango(min: number, max: number, moneda: Moneda): string {
  return min === max ? formatearImporte(min, moneda) : `${formatearImporte(min, moneda)} – ${formatearImporte(max, moneda)}`;
}

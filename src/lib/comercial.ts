import { esSuperadmin } from "@/lib/superadmin";
import { EMPLEADO_CONTENIDO_ID } from "@/lib/contenido-acceso";

/** Panel «Comercial»: agentes comerciales que llaman a listas de empresas, registran el resultado y agendan reuniones. */

type Usuario = { role?: string | null; email?: string | null; comercial?: boolean | null; asistenciaEmpleadoId?: number | null } | null | undefined;

/** Administradores y superadmins: ven y gestionan todo el panel (listas, agentes, actividad). */
export function puedeAdministrarComercial(user: Usuario): boolean {
  return !!user && (user.role === "admin" || esSuperadmin(user.email));
}

/** Cuenta de agente comercial (dada de alta en el panel por un administrador): solo ve el panel Comercial. */
export function esAgenteComercial(user: Usuario): boolean {
  return !!user && user.comercial === true;
}

/** La community manager (empleada 23): entra al panel Comercial SOLO a la parte de Instagram (leads, sin contacto y reels virales) para procesar vídeos y cuentas. */
export function esSoloInstagramComercial(user: Usuario): boolean {
  return !!user && !puedeAdministrarComercial(user) && !esAgenteComercial(user) && user.asistenciaEmpleadoId === EMPLEADO_CONTENIDO_ID;
}

/** Rutas del panel Comercial que ve quien solo procesa Instagram. */
export function rutaComercialInstagram(ruta: string): boolean {
  return /^\/comercial\/(instagram|reels)(\/|$)/.test(ruta);
}

export function puedeVerComercial(user: Usuario): boolean {
  return puedeAdministrarComercial(user) || esAgenteComercial(user) || esSoloInstagramComercial(user);
}

export type EstadoContacto = "pendiente" | "no_contesta" | "volver_a_llamar" | "interesado" | "reunion" | "propuesta" | "no_interesa" | "erroneo" | "ganado" | "perdido";
export type ResultadoLlamada = "no_contesta" | "volver_a_llamar" | "interesado" | "reunion" | "no_interesa" | "erroneo" | "venta";

export const ETIQUETA_ESTADO_CONTACTO: Record<string, string> = {
  pendiente: "Pendiente",
  no_contesta: "No contesta",
  volver_a_llamar: "Volver a llamar",
  interesado: "Interesado",
  reunion: "Reunión agendada",
  propuesta: "Propuesta enviada",
  ganado: "Venta cerrada",
  perdido: "Perdido",
  no_interesa: "No le interesa",
  erroneo: "Número erróneo",
};

export const COLOR_ESTADO_CONTACTO: Record<string, string> = {
  pendiente: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  no_contesta: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  volver_a_llamar: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  interesado: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  reunion: "bg-green-500/10 text-green-700 dark:text-green-400",
  no_interesa: "bg-red-500/10 text-red-700 dark:text-red-400",
  erroneo: "bg-red-500/10 text-red-700 dark:text-red-400",
  ganado: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  propuesta: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  perdido: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
};

export const ETIQUETA_RESULTADO: Record<string, string> = {
  no_contesta: "No contesta",
  volver_a_llamar: "Volver a llamar",
  interesado: "Interesado",
  reunion: "Reunión agendada",
  no_interesa: "No le interesa",
  erroneo: "Número erróneo",
  venta: "Venta cerrada",
};

export interface Contacto {
  id: string;
  lista_id: number;
  lista: string;
  empresa: string;
  contacto: string | null;
  cargo: string | null;
  telefono: string;
  telefono2: string | null;
  email: string | null;
  web: string | null;
  ciudad: string | null;
  sector: string | null;
  notas: string | null;
  estado: EstadoContacto;
  intentos: number;
  ultima_gestion: string | null;
  proxima_llamada: string | null;
  asignado_a: string | null;
  motivo_perdida?: string | null;
  /** Pidió que no se le llame ni se le escriba más. */
  no_llamar?: boolean;
  /** Su correo está en la lista de bajas: no se le puede escribir. */
  baja_correo?: boolean;
  /** Si viene de un reel de Instagram: a qué se dedica y por qué es interesante. */
  ficha?: FichaContacto | null;
}

export interface FichaContacto {
  instagram?: string; comentario?: string; bio?: string; categoria?: string; nicho?: string; tipo?: string; seguidores?: number | null;
  razon_social?: string; direccion?: string; reel_autor?: string; plataforma_web?: string; tiene_chat_o_reservas?: string;
}

/** Llamada hecha a un contacto, tal como sale en su ficha. */
export interface LlamadaContacto {
  id: string;
  agente: string;
  inicio: string;
  duracion_seg: number | null;
  estado: string;
}

export interface Gestion {
  id: string;
  tipo: string;
  resultado: string | null;
  nota: string | null;
  agente: string;
  llamada_id: string | null;
  proxima_llamada: string | null;
  creada_en: string;
}

export interface Reunion {
  id: string;
  contacto_id: string;
  agente: string;
  fecha_hora: string;
  canal: string;
  estado: "agendada" | "realizada" | "cancelada" | "no_asistio";
  nota: string | null;
  empresa: string;
  contacto: string | null;
  telefono: string;
  email: string | null;
}

export interface LlamadaHistorial {
  id: string;
  inicio: string;
  duracion_seg: number | null;
  estado: string;
  agente: string;
  telefono: string | null;
  contacto_id: string | null;
  contacto_telefono: string | null;
  empresa: string | null;
  contacto: string | null;
  resultado: string | null;
  nota: string | null;
}

/** Cómo acabó la llamada (lo pone el teléfono; el «resultado» lo anota la persona). */
export const ETIQUETA_LLAMADA: Record<string, string> = {
  contestada: "Contestada",
  no_contesta: "No contestaron",
  cancelada: "Colgaste antes de que contestaran",
  ocupado: "Ocupado",
  fallida: "No se pudo llamar",
  en_curso: "En curso",
  sin_finalizar: "Sin finalizar",
};

export interface EstadisticasComercial {
  llamadas: { llamadas: number; contestadas: number; no_contestadas: number; canceladas: number; ocupado: number; fallidas: number; segundos: number; numeros_distintos: number; media_seg: number; sin_registrar: number };
  resultados: { resultado: string; n: number }[];
  por_dia: { dia: string; llamadas: number; contestadas: number }[];
  por_hora: { hora: number; llamadas: number; contestadas: number }[];
  cartera: { estado: string; n: number }[];
  listas: { lista: string; total: number; trabajados: number; interesados: number; reuniones: number; ventas: number; descartados: number }[];
  seguimientos: { id: string; empresa: string; contacto: string | null; telefono: string; estado: string; proxima_llamada: string; vencida: boolean }[];
}

/** Página de reservas de Cal.com que se ofrece a los clientes. */
export const ENLACE_CALCOM = "https://cal.com/n8n-automatizaciones/30min";

export interface RespuestaCalendario {
  panel: { id: string; contacto_id: string; agente: string; inicio: string; canal: string; estado: string; nota: string | null; empresa: string; nombre: string | null; telefono: string | null; email: string | null }[];
  cal: { id: string; inicio: string; fin: string | null; estado: string; reprogramada: boolean; titulo: string; nombre: string | null; email: string | null; telefono: string | null; enlace: string | null; contacto_id: string | null; empresa: string | null; agente: string | null; zona_horaria: string | null; notas: string | null; asistencia?: { resultado: string; estado_seg: string | null } | null; preguntas: { pregunta: string; respuesta: string }[] }[];
  anfitrion: { nombre: string; correo: string };
  ultima_sincronizacion: string | null;
  enlace_reserva: string;
}

/** Una reunión del calendario, venga de Cal.com o del panel. */
export interface EventoCalendario {
  clave: string; id: string; origen: "cal" | "panel"; inicio: string; fin: string | null; estado: string; titulo: string; detalle: string | null; nombre: string | null;
  email: string | null; telefono: string | null; enlace: string | null; contactoId: string | null; agente: string | null; reprogramada: boolean; nota: string | null; zona: string | null; asistencia?: { resultado: string; estado_seg: string | null } | null; preguntas: { pregunta: string; respuesta: string }[];
}

export type PestanaReuniones = "proximas" | "sin_confirmar" | "pasadas" | "canceladas";
export interface RespuestaReservas {
  cuentas: Record<PestanaReuniones, number>;
  total: number;
  reservas: ({ origen: "cal"; datos: RespuestaCalendario["cal"][number] } | { origen: "panel"; datos: RespuestaCalendario["panel"][number] })[];
  anfitrion: RespuestaCalendario["anfitrion"];
  ultima_sincronizacion: string | null;
  enlace_reserva: string;
}

export type FaseVenta = "por_confirmar" | "esperando_cobro" | "por_pagar" | "pagada" | "rechazada";
export const ETIQUETA_FASE_VENTA: Record<FaseVenta, string> = {
  por_confirmar: "Por confirmar",
  esperando_cobro: "Esperando que pague el cliente",
  por_pagar: "Comisión por pagar",
  pagada: "Comisión pagada",
  rechazada: "Rechazada",
};
export interface Venta {
  id: string; contacto_id: string; agente: string; servicio: string | null; importe_base: number; porcentaje: number; comision: number; fase: FaseVenta;
  motivo_rechazo: string | null; nota: string | null; cobrada_el: string | null; comision_pagada_el: string | null; creada_en: string; empresa: string; contacto: string | null;
}
export interface RespuestaVentas { ventas: Venta[]; totales: Partial<Record<FaseVenta, { n: number; importe: number; comision: number }>>; porcentaje: number }

export interface PlantillaCorreo { id: string; nombre: string; asunto: string; texto: string }
export interface RespuestaPlantillas { plantillas: PlantillaCorreo[]; remitente: string; disponible: boolean; enlace_reunion: string }
export interface CorreoContacto { id: string; direccion: "entrada" | "salida"; asunto: string; remitente: string; destinatarios: string; fecha: string; texto: string; enviado_por: string | null; es_rebote: boolean }

export interface Avisos {
  llamadas: { contacto_id: string; empresa: string; telefono: string; cuando: string }[];
  reuniones: { clave: string; contacto_id: string | null; empresa: string | null; cuando: string; enlace: string | null }[];
  /** Reuniones ya pasadas a las que nadie ha anotado qué pasó. */
  sin_resultado?: { clave: string; contacto_id: string; empresa: string | null; cuando: string }[];
  /** Propuestas enviadas hace 3 días o más sin respuesta. */
  propuestas?: { contacto_id: string; empresa: string; cuando: string; dias: number }[];
}

export function euros(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

/** Enlace o texto que cada persona guarda para sí. */
export interface Recurso { id: string; tipo: "enlace" | "texto"; titulo: string; contenido: string; creado_en: string }

export interface AgenteComercial { email: string; nombre: string; activo: boolean; contactos?: number }

export interface ListaComercial {
  id: number;
  nombre: string;
  descripcion: string | null;
  asignado_a: string | null;
  activa: boolean;
  creada_en: string;
  total: number;
  pendientes: number;
  en_curso: number;
  interesados: number;
  reuniones: number;
  ganados: number;
  descartados: number;
}

export interface ActividadAgente {
  agente: string;
  nombre: string;
  activo: boolean;
  sin_alta?: boolean;
  llamadas: number;
  contestadas: number;
  canceladas: number;
  segundos: number;
  interesados: number;
  reuniones: number;
  ventas: number;
  no_interesa: number;
  no_contesta: number;
}

/** Llamada al proxy /api/comercial/*. Lanza Error con el mensaje del servidor si algo falla. */
export async function apiComercial<T = Record<string, unknown>>(ruta: string, opciones?: { metodo?: "GET" | "POST" | "PATCH" | "PUT"; params?: Record<string, string | number | undefined | null>; cuerpo?: unknown }): Promise<T> {
  const metodo = opciones?.metodo ?? "GET";
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(opciones?.params ?? {})) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const url = `/api/comercial/${ruta}${qs.toString() ? `?${qs.toString()}` : ""}`;
  const res = await fetch(url, {
    method: metodo,
    headers: metodo === "GET" ? undefined : { "Content-Type": "application/json" },
    body: metodo === "GET" ? undefined : JSON.stringify(opciones?.cuerpo ?? {}),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.ok === false) throw new Error(data?.error || `Error ${res.status}`);
  return data as T;
}

export function fechaHoraCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
}

export function duracionCorta(seg: number | null | undefined): string {
  if (!seg || seg <= 0) return "—";
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return m > 0 ? `${m} min ${s} s` : `${s} s`;
}

export function tiempoHablado(seg: number): string {
  if (!seg) return "0 min";
  const h = Math.floor(seg / 3600);
  const m = Math.round((seg % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

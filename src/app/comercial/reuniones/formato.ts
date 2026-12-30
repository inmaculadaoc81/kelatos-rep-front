import type { EventoCalendario, RespuestaCalendario } from "@/lib/comercial";

export const ZONA = "Europe/Madrid";
export const dos = (n: number) => String(n).padStart(2, "0");
/** Día «AAAA-MM-DD» de un instante, siempre en hora de Madrid (aunque el ordenador esté en otra zona). */
export const diaMadrid = (iso: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
export const horaMadrid = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" });
export const horas = (inicio: string, fin: string | null) => (fin ? `${horaMadrid(inicio)} - ${horaMadrid(fin)}` : horaMadrid(inicio));
export const fechaLista = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { timeZone: ZONA, day: "numeric", month: "long", year: "numeric" });
export const fechaCompleta = (iso: string) => {
  const t = new Date(iso).toLocaleDateString("es-ES", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** «GMT-4» para la zona horaria del asistente. */
export function desfaseZona(zona: string, iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-ES", { timeZone: zona, timeZoneName: "shortOffset" }).formatToParts(new Date(iso)).find((p) => p.type === "timeZoneName")?.value || zona;
  } catch {
    return zona;
  }
}

export const ETIQUETA: Record<string, string> = {
  programada: "Confirmada", pasada: "Confirmada · ya pasó", pendiente: "Sin confirmar", cancelada: "Cancelada", rechazada: "Rechazada",
  agendada: "Agendada", realizada: "Realizada", no_asistio: "No asistió",
};
export const ANULADAS = new Set(["cancelada", "rechazada"]);
export const colorEstado = (estado: string) =>
  ANULADAS.has(estado) ? "bg-destructive/10 text-destructive" : estado === "pendiente" || estado === "no_asistio" ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
export const colorEvento = (e: EventoCalendario) =>
  ANULADAS.has(e.estado) ? "bg-muted text-muted-foreground line-through" : e.origen === "cal" ? "bg-primary/12 text-primary" : "bg-violet-500/12 text-violet-700 dark:text-violet-300";

export const esMeet = (url: string) => /^https:\/\/meet\.google\.com\//i.test(url);
export const textoUnirse = (url: string) => (esMeet(url) ? "Únete a Google Meet" : "Entrar en la videollamada");

type FilaCal = RespuestaCalendario["cal"][number];
type FilaPanel = RespuestaCalendario["panel"][number];

/** Una reserva de Cal.com y una reunión anotada en el panel, con el mismo formato. */
export function deCal(x: FilaCal, ahora = Date.now()): EventoCalendario {
  return {
    clave: `cal-${x.id}`, id: x.id, origen: "cal", inicio: x.inicio, fin: x.fin,
    estado: x.estado === "programada" && new Date(x.fin || x.inicio).getTime() < ahora ? "pasada" : x.estado,
    titulo: x.empresa || x.nombre || x.email || x.titulo, detalle: x.titulo, nombre: x.nombre, email: x.email, telefono: x.telefono,
    enlace: x.enlace, contactoId: x.contacto_id, agente: x.agente, reprogramada: x.reprogramada, nota: x.notas, zona: x.zona_horaria, asistencia: x.asistencia ?? null, preguntas: x.preguntas || [],
  };
}
export function dePanel(x: FilaPanel): EventoCalendario {
  return {
    clave: `panel-${x.id}`, id: x.id, origen: "panel", inicio: x.inicio, fin: null, estado: x.estado,
    titulo: x.empresa, detalle: x.canal, nombre: x.nombre, email: x.email, telefono: x.telefono,
    enlace: null, contactoId: x.contacto_id, agente: x.agente, reprogramada: false, nota: x.nota, zona: null, preguntas: [],
  };
}
export const unir = (r: Pick<RespuestaCalendario, "cal" | "panel">): EventoCalendario[] =>
  [...r.cal.map((x) => deCal(x)), ...r.panel.map(dePanel)].sort((a, b) => a.inicio.localeCompare(b.inicio));

function duracion(ms: number, redondear: (n: number) => number): string {
  const min = Math.max(0, redondear(ms / 60_000));
  if (min < 1) return "menos de 1 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const dias = Math.floor(h / 24);
  const texto = dias === 1 ? "1 día" : `${dias} días`;
  return dias < 3 && h % 24 ? `${texto} y ${h % 24} h` : texto;
}

export interface Cuando { texto: string; tono: "verde" | "gris" | "rojo" }

/** Verde: en curso o dentro de las próximas 24 horas. Gris: más adelante. Rojo: ya pasó. Las anuladas no llevan aviso. */
export function cuandoEs(e: Pick<EventoCalendario, "inicio" | "fin" | "estado">, ahora: number): Cuando | null {
  if (ANULADAS.has(e.estado)) return null;
  const inicio = new Date(e.inicio).getTime();
  // Las reuniones anotadas en el panel no tienen hora de fin: se cuentan 30 minutos.
  const fin = e.fin ? new Date(e.fin).getTime() : inicio + 30 * 60_000;
  if (ahora < inicio) return { texto: `Dentro de ${duracion(inicio - ahora, Math.ceil)}`, tono: inicio - ahora <= 24 * 3600_000 ? "verde" : "gris" };
  if (ahora <= fin) return { texto: ahora - inicio < 60_000 ? "En curso · acaba de empezar" : `En curso · empezó hace ${duracion(ahora - inicio, Math.floor)}`, tono: "verde" };
  return { texto: `Pasó hace ${duracion(ahora - fin, Math.floor)}`, tono: "rojo" };
}

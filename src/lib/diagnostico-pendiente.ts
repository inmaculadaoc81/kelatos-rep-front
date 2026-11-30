export interface DiagnosticoPendiente {
  resguardo: string;
  fechaRecepcion: string;
  cliente: string;
  telefono: string;
  equipo: string;
  estado: string;
  entregado: boolean;
  documentoReparacion: string;
}

/** Margen tras la recepción antes de lanzar el aviso emergente: da tiempo a generar el ticket mientras se atiende al cliente. */
export const MARGEN_AVISO_MS = 10 * 60 * 1000;

// Mismas reglas que diagnosticoPendiente.js en la API: si cambian allí, hay que cambiarlas aquí.
const EXENTO = /port[aá]til|laptop|macbook|notebook|thinkpad|ideapad|vivobook|zenbook|gl553|d(y|ay|u)son|th?ermo\s?mi|\btm ?(5|6|31)\b|consola|\bps ?[345]\b|play ?st|xbox|nintendo|\bmandos?\b|cintas/i;
const DESDE = "2026-11-01";

export const pagaDiagnostico = (equipo: string | null | undefined) => !!String(equipo || "").trim() && !EXENTO.test(String(equipo));

/** true = este resguardo paga la revisión y todavía no tiene ticket ni factura de revisión. */
export function faltaCobrarRevision(d: {
  equipo: string; tipoIngreso: string; estado: string; fechaRecepcion: string | null;
  revisionPagada: string; numeroTicketRevision: string; numeroFacturaRevision: string;
}): boolean {
  if (!pagaDiagnostico(d.equipo)) return false;
  if (d.revisionPagada === "SI" || d.numeroTicketRevision || d.numeroFacturaRevision) return false;
  if ((d.tipoIngreso || "").toUpperCase() === "GARANTIA" || d.estado === "Garantía" || d.estado === "Solicitud Rechazada") return false;
  return !!d.fechaRecepcion && d.fechaRecepcion.slice(0, 10) >= DESDE;
}

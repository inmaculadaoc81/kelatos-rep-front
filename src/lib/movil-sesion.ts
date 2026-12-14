/** «Recordarme» de la app móvil. La sesión del servidor dura 30 días; si no se marca, se cierra al volver a abrir la app. */
export const CLAVE_RECORDAR = "kelatos_movil_recordar";
export const CLAVE_APERTURA = "kelatos_movil_apertura";

/** Se llama justo antes de iniciar sesión. */
export function anotarRecordar(recordar: boolean) {
  localStorage.setItem(CLAVE_RECORDAR, recordar ? "1" : "0");
  sessionStorage.setItem(CLAVE_APERTURA, "1");
}

/** true = la persona pidió no recordar y esta es una apertura nueva de la app. */
export function sesionCaducada(): boolean {
  return localStorage.getItem(CLAVE_RECORDAR) === "0" && !sessionStorage.getItem(CLAVE_APERTURA);
}

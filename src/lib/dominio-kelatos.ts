/**
 * Restricción de dominio equivalente a la de doGet() en Apps Script
 * (Code.js): `emailSesion.endsWith('@' + DOMINIO_ADMIN)`. Vive en su
 * propio archivo (sin nada de NextAuth) para poder importarse tanto desde
 * server code (src/auth.ts, src/proxy.ts) como desde componentes cliente
 * (nav-user.tsx) — importar directamente de src/auth.ts en un componente
 * "use client" intentaría empaquetar la configuración entera de NextAuth
 * (secretos incluidos) en el bundle del navegador.
 */
const DOMINIO_ADMIN = "kelatos.com";
export const EMAILS_ADMIN = new Set(["kelatoscielo@gmail.com", "kelatosclaude2@gmail.com", "kelatosclaude1@gmail.com", "carlogfn@gmail.com"]);

export function esDominioKelatos(email: string): boolean {
  const e = email.toLowerCase();
  return e.endsWith(`@${DOMINIO_ADMIN}`) || EMAILS_ADMIN.has(e);
}

/**
 * Cuentas que ya no se usan como usuario del dashboard (2026-12-21):
 * soporte@kelatos.com era la cuenta compartida del mostrador; ahora cada
 * persona entra con la suya (Iván, Romer, Ricardo). El buzón de correo
 * soporte@kelatos.com sigue funcionando — solo se bloquea el inicio de sesión.
 */
export const CUENTAS_DESHABILITADAS = new Set(["soporte@kelatos.com"]);
export const MENSAJE_CUENTA_DESHABILITADA =
  "Esta cuenta (soporte@kelatos.com) está deshabilitada. Inicia sesión con la cuenta de usuario que te corresponde: Iván, Romer o Ricardo.";

export function esCuentaDeshabilitada(email: string | null | undefined): boolean {
  return !!email && CUENTAS_DESHABILITADAS.has(email.trim().toLowerCase());
}

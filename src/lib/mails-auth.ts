import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin, aterrizaEnFichaje } from "@/lib/superadmin";
import { kelatosApiGet } from "@/lib/kelatos-api";
import type { Buzon } from "@/lib/mails";
import { tienePermiso } from "@/lib/permisos";

/**
 * Acceso a las rutas de Gestión MAILS: administradores y superadmins pueden
 * VER; solo los superadmins pueden dar de alta, editar, probar o
 * sincronizar buzones (guardan contraseñas). Se comprueba también en el
 * backend y en src/proxy.ts.
 *
 * Cuentas accesoCompleto (migración 160, p.ej. soporte@kelatos.com) también
 * entran, pero con `accesoCompleto: true` — cada ruta que devuelve datos de
 * varios buzones/leads/etc. debe usar ese flag para recortar el resultado a
 * "Centro de mails" y su propio buzón (petición del usuario, 2026-09-30).
 * Nunca son superadmin por esta vía, así que soloSuperadmin() ya las bloquea
 * igual que a cualquier cuenta sin ese privilegio.
 */
/** Buzón de las cuentas comerciales (el mismo desde el que escriben a los contactos). */
export const BUZON_COMERCIAL_EMAIL = "soporte@automatizacionesn8n.com";

export async function accesoMails(): Promise<
  { ok: true; email: string; buzonEmail: string; superadmin: boolean; accesoCompleto: boolean; comercial: boolean } | { ok: false; respuesta: NextResponse }
> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() || "";
  const superadmin = esSuperadmin(email);
  const accesoCompletoAntes = !!session?.user?.accesoCompleto;
  // Agente comercial (no administrador): su correo es el buzón de Comercial, y solo ese. Puede leer, redactar y responder, pero el servidor
  // le niega archivar, spam, ofertas y papelera (ver /api/mails/mensajes/accion). El proxy solo le deja pasar a las rutas de mensajes.
  if (email && session?.user?.comercial && session.user.role !== "admin" && !superadmin) {
    return { ok: true, email, buzonEmail: BUZON_COMERCIAL_EMAIL, superadmin: false, accesoCompleto: true, comercial: true };
  }
  // «Gestión MAILS» (mails.ver) deja entrar; «Gestión MAILS completa» (mails.administrar) quita la vista recortada del mostrador.
  const puede = await tienePermiso(email, "mails.ver", session?.user?.role === "admin" || superadmin || accesoCompletoAntes);
  if (!email || !puede) {
    return { ok: false, respuesta: NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 }) };
  }
  // Iván, Romer y Ricardo ven EXACTAMENTE lo mismo que soporte: su buzón de Gestión MAILS es el de soporte@kelatos.com, no uno con su propio correo.
  // `email` sigue siendo el suyo (quién hace cada acción); `buzonEmail` decide qué buzón ven.
  const accesoCompleto = !(await tienePermiso(email, "mails.administrar", !accesoCompletoAntes));
  const buzonEmail = accesoCompleto && !superadmin && aterrizaEnFichaje(email) ? "soporte@kelatos.com" : email;
  return { ok: true, email, buzonEmail, superadmin, accesoCompleto, comercial: false };
}

export function soloSuperadmin(a: { superadmin: boolean }): NextResponse | null {
  return a.superadmin ? null : NextResponse.json({ ok: false, error: "Solo el superadmin puede gestionar los buzones" }, { status: 403 });
}

/**
 * IDs de buzón que una cuenta accesoCompleto puede ver (el/los que tengan su
 * mismo email) — `null` si la cuenta no está restringida (admin/superadmin,
 * sin recorte alguno). Las rutas que listan/leen mensajes, hilos o adjuntos
 * deben usarlo para recortar por su cuenta: el email no se saca nunca del
 * cuerpo/query de la petición (mismo criterio que el resto del proyecto).
 * Hoy no existe ningún buzón con el email de soporte@kelatos.com, así que
 * esa cuenta ve una lista vacía hasta que se configure.
 */
export async function buzonesPropios(a: { email: string; buzonEmail?: string; accesoCompleto: boolean; comercial?: boolean }): Promise<number[] | null> {
  if (!a.accesoCompleto) return null;
  try {
    const data = await kelatosApiGet<{ ok: boolean; buzones: Buzon[] }>("/v1/mails/buzones", a.comercial ? { todos: "1" } : undefined);
    return data.buzones.filter((b) => b.email.toLowerCase() === (a.buzonEmail ?? a.email)).map((b) => b.id);
  } catch {
    return [];
  }
}

/** Buzón del que una cuenta accesoCompleto ve ADEMÁS los correos enviados por una persona y los recibidos de clientes de
    reparaciones (petición del usuario, 2026-11-04): nunca los automáticos ni los de prospección. */
const BUZON_ENVIADOS_VISIBLES_EMAIL = "automatizacion@desarrolladorpowerautomate.com";

export async function buzonesEnviadosVisibles(a: { accesoCompleto: boolean; comercial?: boolean }): Promise<number[]> {
  if (!a.accesoCompleto || a.comercial) return [];
  try {
    const data = await kelatosApiGet<{ ok: boolean; buzones: Buzon[] }>("/v1/mails/buzones");
    return data.buzones.filter((b) => b.email.toLowerCase() === BUZON_ENVIADOS_VISIBLES_EMAIL).map((b) => b.id);
  } catch {
    return [];
  }
}

/** El backend marca con `visible_extra` los mensajes del buzón extra que soporte puede ver: enviados por una persona o recibidos de clientes de reparaciones (nunca prospección ni automáticos). */
export function esVisibleExtra(m: unknown): boolean {
  return (m as { visible_extra?: boolean }).visible_extra === true;
}

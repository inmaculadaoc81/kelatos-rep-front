import { NextResponse } from "next/server";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";
import { accesoMails, soloSuperadmin } from "@/lib/mails-auth";
import type { Buzon } from "@/lib/mails";

/** Lista de buzones (sin contraseñas: el backend nunca las devuelve). Una
    cuenta accesoCompleto solo ve el buzón con su propio email (petición del
    usuario, 2026-09-30) — hoy no existe ninguno con ese email, así que ve la
    lista vacía hasta que se configure. */
export async function GET() {
  const a = await accesoMails();
  if (!a.ok) return a.respuesta;
  try {
    const data = await kelatosApiGet<{ ok: boolean; buzones: Buzon[] }>("/v1/mails/buzones", a.comercial ? { todos: "1" } : undefined);
    const buzones = a.accesoCompleto ? data.buzones.filter((b) => b.email.toLowerCase() === a.buzonEmail) : data.buzones;
    // Para redactar, un superadmin puede elegir también los buzones ocultos de la bandeja (p. ej. el de Comercial).
    let buzonesEnvio: Buzon[] | null = null;
    if (a.superadmin && !a.comercial) {
      try { buzonesEnvio = (await kelatosApiGet<{ ok: boolean; buzones: Buzon[] }>("/v1/mails/buzones", { todos: "1" })).buzones; } catch { /* sin ocultos: se usa la lista normal */ }
    }
    // puedeGestionar: dar de alta/editar/sincronizar buzones (credenciales) —
    // sigue siendo solo superadmin. puedeEnviar: redactar/responder/reenviar
    // dentro del propio buzón — una cuenta accesoCompleto sí puede (petición
    // del usuario, 2026-09-30: "lo único que no tiene que tener acceso esa
    // cuenta es ver otros buzones"); la ruta de envío igual comprueba que el
    // buzón usado sea el suyo.
    // Nombre con el que firma un agente comercial (el servidor lo añade solo al enviar): la ventana de redactar lo enseña en la vista previa del pie.
    let firma: string | null = null;
    if (a.comercial) {
      try { firma = (await kelatosApiGet<{ ok: boolean; agente: { nombre?: string } | null }>("/v1/comercial/agente", { email: a.email })).agente?.nombre ?? null; } catch { /* sin nombre: la vista previa pone uno genérico */ }
    }
    return NextResponse.json({ ok: true, buzones, puedeGestionar: a.superadmin, puedeEnviar: a.superadmin || a.accesoCompleto, comercial: a.comercial, firma, buzonesEnvio });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

/** Da de alta un buzón (solo superadmin). */
export async function POST(req: Request) {
  const a = await accesoMails();
  if (!a.ok) return a.respuesta;
  const prohibido = soloSuperadmin(a);
  if (prohibido) return prohibido;
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const data = await kelatosApiPost<{ ok: boolean; id: number }>("/v1/mails/buzones", { ...body, usuario: a.email });
    return NextResponse.json({ ok: true, id: data.id });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

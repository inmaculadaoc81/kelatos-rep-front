import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiPost } from "@/lib/kelatos-api";
import { puedeAdministrarComercial } from "@/lib/comercial";

/** POST /api/demos/chat — la IA contesta como el asistente de WhatsApp de un negocio INVENTADO (demos de reuniones). No toca datos reales. */
export async function POST(req: Request) {
  const session = await auth();
  if (!puedeAdministrarComercial(session?.user)) return NextResponse.json({ ok: false, error: "Sin acceso" }, { status: 403 });
  const c = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const mensajes = Array.isArray(c.mensajes) ? (c.mensajes as { rol?: unknown; texto?: unknown }[]).slice(-16).map((m) => ({ rol: m.rol === "bot" ? "bot" : "cliente", texto: String(m.texto ?? "").slice(0, 800) })) : [];
    return NextResponse.json(await kelatosApiPost<object>("/v1/demos/chat", {
      ficha: String(c.ficha ?? "").slice(0, 4000), nombre: String(c.nombre ?? "").slice(0, 120), botNombre: String(c.botNombre ?? "").slice(0, 80), mensajes,
      ocupados: Array.isArray(c.ocupados) ? (c.ocupados as unknown[]).slice(0, 60).map((x) => String(x).slice(0, 40)) : undefined,
      fichaPrevia: c.fichaPrevia && typeof c.fichaPrevia === "object" ? c.fichaPrevia : undefined,
    }));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

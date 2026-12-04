import { NextRequest, NextResponse } from "next/server";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";
import { accesoWhatsapp, conversacionPermitida, sinPermisoConversacion } from "@/lib/whatsapp-acceso";
import type { ConversacionWa, MensajeWa } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** Hilo de una conversación de WhatsApp. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ac = await accesoWhatsapp();
  if (!ac.ok) return ac.respuesta;
  const a = { email: ac.email };
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return NextResponse.json({ ok: false, error: "Conversación no válida" }, { status: 400 });
  if (!(await conversacionPermitida(ac.soloBandeja, id))) return sinPermisoConversacion();
  try {
    const data = await kelatosApiGet<{ ok: boolean; mensajes: MensajeWa[]; conversacion: ConversacionWa | null; hayMas: boolean }>(`/v1/whatsapp/conversaciones/${id}/mensajes`, {
      antes: new URL(request.url).searchParams.get("antes") ?? undefined,
      leer: new URL(request.url).searchParams.get("leer") ?? undefined,
    });
    return NextResponse.json({ ok: true, mensajes: data.mensajes, conversacion: data.conversacion, hayMas: data.hayMas });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

/** Responde por WhatsApp (a través de Chatwoot). El usuario que envía queda anotado en el historial interno. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ac = await accesoWhatsapp();
  if (!ac.ok) return ac.respuesta;
  const a = { email: ac.email };
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return NextResponse.json({ ok: false, error: "Conversación no válida" }, { status: 400 });
  if (!(await conversacionPermitida(ac.soloBandeja, id))) return sinPermisoConversacion();
  try {
    const b = (await request.json()) as { texto?: unknown; privado?: unknown; adjuntos?: unknown };
    const texto = typeof b.texto === "string" ? b.texto : "";
    const data = await kelatosApiPost<{ ok: boolean; mensaje: MensajeWa }>(`/v1/whatsapp/conversaciones/${id}/mensajes`, {
      texto, usuario: a.email, privado: b.privado === true, adjuntos: Array.isArray(b.adjuntos) ? b.adjuntos : [],
    });
    return NextResponse.json({ ok: true, mensaje: data.mensaje });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

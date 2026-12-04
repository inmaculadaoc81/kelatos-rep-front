import { NextResponse } from "next/server";
import { accesoMails } from "@/lib/mails-auth";
import { kelatosApiGet } from "@/lib/kelatos-api";

import { WA_BANDEJA_AUTOMATIZACIONES, esComercialConWhatsapp } from "@/lib/whatsapp-acceso-lista";

type AccesoMails = Extract<Awaited<ReturnType<typeof accesoMails>>, { ok: true }>;

/** Igual que accesoMails, pero un agente comercial solo pasa si está en la lista, y entonces queda limitado a una bandeja (`soloBandeja`). */
export async function accesoWhatsapp(): Promise<
  { ok: true; a: AccesoMails; email: string; soloBandeja: number | null } | { ok: false; respuesta: NextResponse }
> {
  const a = await accesoMails();
  if (!a.ok) return a;
  if (a.comercial) {
    if (!esComercialConWhatsapp(a.email)) return { ok: false, respuesta: NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 }) };
    return { ok: true, a, email: a.email, soloBandeja: WA_BANDEJA_AUTOMATIZACIONES };
  }
  return { ok: true, a, email: a.email, soloBandeja: null };
}

/** ¿La conversación es de la bandeja permitida? (sin límite → siempre sí). */
export async function conversacionPermitida(soloBandeja: number | null, id: string): Promise<boolean> {
  if (!soloBandeja) return true;
  try {
    const data = await kelatosApiGet<{ ok: boolean; conversacion: { bandejaId?: number } | null }>(`/v1/whatsapp/conversaciones/${id}/mensajes`);
    return data.conversacion?.bandejaId === soloBandeja;
  } catch {
    return false;
  }
}

export const sinPermisoConversacion = () => NextResponse.json({ ok: false, error: "No tienes acceso a esta conversación" }, { status: 403 });

import { NextResponse } from "next/server";
import { kelatosApiPost } from "@/lib/kelatos-api";
import { accesoMails, buzonesPropios } from "@/lib/mails-auth";

/** Leído/no leído, destacar, archivar, papelera y restaurar. Son cambios locales del app: el buzón real no se toca. */
export async function POST(req: Request) {
  const a = await accesoMails();
  if (!a.ok) return a.respuesta;
  try {
    const b = (await req.json()) as { ids?: unknown; accion?: unknown; conHilo?: unknown };
    // Comercial: solo leído/no leído y destacar, y solo sobre mensajes de su buzón. Nada de archivar, spam, ofertas, papelera ni restaurar.
    let soloBuzon: number | undefined;
    if (a.comercial) {
      if (!["leido", "no_leido", "destacar", "quitar_destacado"].includes(String(b.accion))) {
        return NextResponse.json({ ok: false, error: "Esta cuenta no puede archivar, borrar ni mover correos" }, { status: 403 });
      }
      const propios = await buzonesPropios(a);
      if (!propios?.length) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
      soloBuzon = propios[0];
    }
    const data = await kelatosApiPost<{ ok: boolean; afectados: number }>("/v1/mails/mensajes/accion", { ids: b.ids, accion: b.accion, conHilo: b.conHilo === true, soloBuzon });
    return NextResponse.json({ ok: true, afectados: data.afectados });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

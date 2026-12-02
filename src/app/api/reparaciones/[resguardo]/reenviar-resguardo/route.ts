import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiPost } from "@/lib/kelatos-api";

/**
 * Proxy de POST /v1/reparaciones/:resguardo/reenviar-resguardo — vuelve a enviar al cliente el correo de la Hoja de Recepción
 * (PDF + fotos), opcionalmente a otra dirección si la de la ficha estaba mal, sin tener que guardar el PDF a mano.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ resguardo: string }> }
) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });

  const { resguardo } = await params;
  const cuerpo = (await req.json().catch(() => ({}))) as { email?: string; actualizarFicha?: boolean };
  try {
    const r = await kelatosApiPost<{ ok: boolean; mensaje: string; destino: string }>(
      `/v1/reparaciones/${encodeURIComponent(resguardo)}/reenviar-resguardo`,
      { usuario, email: typeof cuerpo.email === "string" ? cuerpo.email : undefined, actualizarFicha: cuerpo.actualizarFicha === true }
    );
    return NextResponse.json({ ok: true, mensaje: r.mensaje, destino: r.destino });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}

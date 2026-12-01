import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";

/** Proxy de /v1/plataformas. El correo SIEMPRE sale de la sesión: con él la API decide si enseña las «solo administradores». */
export async function GET() {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  try {
    const d = await kelatosApiGet<{ ok: boolean; plataformas: unknown[] }>("/v1/plataformas", { usuario });
    return NextResponse.json({ ok: true, plataformas: d.plataformas, puedeEditar: esSuperadmin(usuario) });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario || !esSuperadmin(usuario)) return NextResponse.json({ ok: false, error: "Solo un administrador puede cambiar las plataformas" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    return NextResponse.json(await kelatosApiPost<object>("/v1/plataformas", { ...body, usuario }));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

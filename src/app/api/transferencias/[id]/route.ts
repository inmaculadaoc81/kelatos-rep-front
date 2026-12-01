import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiPost } from "@/lib/kelatos-api";

/** Proxy de DELETE /v1/transferencias/:id — borrar una transferencia. Solo superadmins (la API lo vuelve a exigir). */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario || !esSuperadmin(usuario)) return NextResponse.json({ ok: false, error: "Solo un administrador puede eliminar" }, { status: 403 });
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ ok: false, error: "id no válido" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { motivo?: string };
  try {
    return NextResponse.json(await kelatosApiPost<object>(`/v1/transferencias/${id}`, { usuario, motivo: body.motivo }, "DELETE"));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

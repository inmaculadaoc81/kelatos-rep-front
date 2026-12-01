import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiGet } from "@/lib/kelatos-api";

/** Qué pasa con lo relacionado si se borra la transferencia (solo lectura). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!esSuperadmin(session?.user?.email)) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ ok: false, error: "id no válido" }, { status: 400 });
  try {
    return NextResponse.json(await kelatosApiGet<object>(`/v1/transferencias/${id}/eliminar-preview`));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

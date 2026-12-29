import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet } from "@/lib/kelatos-api";
import { esSuperadmin } from "@/lib/superadmin";
import { tienePermiso } from "@/lib/permisos";

export const maxDuration = 120;

/** Reseñas de Google cruzadas con los clientes a los que se envió la encuesta — solo administradores (igual que el resto del reporte). */
export async function GET(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() || "";
  if (!email || !(await tienePermiso(email, "informes.resenas", session?.user?.role === "admin" || esSuperadmin(email)))) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
  }
  const u = new URL(req.url);
  const params: Record<string, string> = {};
  if (u.searchParams.get("actualizar") === "1") params.actualizar = "1";
  if (u.searchParams.get("dias")) params.dias = u.searchParams.get("dias")!;
  try {
    return NextResponse.json(await kelatosApiGet("/v1/resenas-google", params));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

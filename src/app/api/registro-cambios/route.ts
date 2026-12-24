import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiGet } from "@/lib/kelatos-api";

export const dynamic = "force-dynamic";

/** Historial de cambios de datos (antes → después). Solo administradores. */
export async function GET(request: Request) {
  const session = await auth();
  if (!esSuperadmin(session?.user?.email?.toLowerCase() || "")) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
  }
  const sp = new URL(request.url).searchParams;
  const params: Record<string, string> = {};
  for (const k of ["tabla", "clave", "usuario", "operacion", "q", "desde", "limit", "offset"]) {
    const v = sp.get(k);
    if (v) params[k] = v;
  }
  try {
    return NextResponse.json(await kelatosApiGet("/v1/registro-cambios", params));
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}

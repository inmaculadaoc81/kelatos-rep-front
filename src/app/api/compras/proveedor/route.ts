import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiPost } from "@/lib/kelatos-api";

/** Proxy de POST /v1/compras/proveedor — cambiar el proveedor de un pedido de Compras. Solo superadmins (la API lo vuelve a exigir). */
export async function POST(req: Request) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  if (!esSuperadmin(usuario)) return NextResponse.json({ ok: false, error: "Solo un superadministrador puede cambiar el proveedor" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { ref?: string; proveedorId?: string };
  try {
    const r = await kelatosApiPost<{ ok: boolean; proveedorId: string; proveedorNombre: string; facturas: number }>("/v1/compras/proveedor", { usuario, ref: body.ref, proveedorId: body.proveedorId });
    return NextResponse.json({ ok: true, proveedorId: r.proveedorId, proveedorNombre: r.proveedorNombre, facturas: r.facturas });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiPost } from "@/lib/kelatos-api";
import { puedeEditarPiezas } from "@/lib/superadmin";
import { tienePermiso } from "@/lib/permisos";

/**
 * «Juntar piezas repetidas»: fusiona varias piezas del catálogo en una principal (suma el stock, conserva sus nombres como alternativos y pasa su historial).
 * Con `dryRun` solo simula. Lo puede hacer quien puede editar piezas.
 */
export async function POST(req: Request) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  if (!(await tienePermiso(usuario, "stock.editar_pieza", puedeEditarPiezas(usuario)))) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { principal?: unknown; otras?: unknown; nombre?: unknown; dryRun?: unknown };
  try {
    const data = await kelatosApiPost("/v1/stock-piezas-consolidar", {
      principal: typeof b.principal === "string" ? b.principal : "",
      otras: Array.isArray(b.otras) ? b.otras.filter((x): x is string => typeof x === "string") : [],
      nombre: typeof b.nombre === "string" ? b.nombre : "",
      dryRun: b.dryRun === true,
      usuario,
    });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet } from "@/lib/kelatos-api";
import { tienePermiso } from "@/lib/permisos";

interface Conteo { id: number | string; fecha_hora: string; importe_contado: number; saldo_sistema: number; diferencia: number; motivo: string; usuario: string; anulado_en: string | null }

/** GET — conteos de caja de los últimos días que NO cuadraron (para la campana). Solo quien puede ver Efectivo. */
export async function GET() {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() || "";
  if (!email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  if (!(await tienePermiso(email, "efectivo.ver", true))) return NextResponse.json({ ok: false, error: "Sin permiso" }, { status: 403 });
  try {
    const data = await kelatosApiGet<{ ok: boolean; conteos: Conteo[] }>("/v1/lecturas/efectivo-conteos");
    const desde = Date.now() - 7 * 86_400_000;
    const avisos = data.conteos
      .filter((c) => !c.anulado_en && Math.abs(Number(c.diferencia)) >= 0.005 && new Date(c.fecha_hora).getTime() >= desde)
      .slice(0, 50)
      .map((c) => ({ id: String(c.id), fecha: c.fecha_hora, contado: Number(c.importe_contado), sistema: Number(c.saldo_sistema), diferencia: Number(c.diferencia), motivo: c.motivo || "", usuario: c.usuario }));
    return NextResponse.json({ ok: true, avisos });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

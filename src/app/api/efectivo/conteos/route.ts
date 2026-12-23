import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiPost } from "@/lib/kelatos-api";

/** Registra un conteo físico de caja (cualquier empleado): compara lo contado
    en el local contra el saldo del sistema en ese momento. No mueve dinero. */
export async function POST(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() || "";
  // Cualquier empleado con sesión puede contar la caja (la página ya exige el permiso efectivo.ver).
  if (!email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });

  try {
    const body = (await req.json()) as { importeContado?: unknown; saldoSistema?: unknown; motivo?: unknown; fechaHora?: unknown; desglose?: unknown };
    const data = await kelatosApiPost<{ ok: boolean; conteo: unknown }>("/v1/efectivo/conteos", {
      usuario: email,
      importeContado: body.importeContado,
      saldoSistema: body.saldoSistema,
      motivo: body.motivo,
      fechaHora: body.fechaHora,
      desglose: body.desglose,
    });
    return NextResponse.json({ ok: true, conteo: data.conteo });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}

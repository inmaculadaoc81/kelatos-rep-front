import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet } from "@/lib/kelatos-api";

/** Pedidos de clientes en espera que se parecen a una pieza de stock (para sugerir la reserva al darle entrada). */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  const referencia = new URL(req.url).searchParams.get("referencia") || "";
  try {
    return NextResponse.json(await kelatosApiGet("/v1/stock-reservas/candidatos", { referencia }));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

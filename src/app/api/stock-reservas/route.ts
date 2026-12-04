import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";

/** Reservas de piezas de stock para pedidos de clientes en espera. Ver las reservas: cualquier sesión; crear/liberar: cualquier empleado con sesión. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  const referencia = new URL(req.url).searchParams.get("referencia") || undefined;
  try {
    return NextResponse.json(await kelatosApiGet("/v1/stock-reservas", { referencia }));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { referencia?: unknown; pedidoRef?: unknown; cantidad?: unknown };
  try {
    const data = await kelatosApiPost("/v1/stock-reservas", {
      referencia: typeof b.referencia === "string" ? b.referencia : "",
      pedidoRef: typeof b.pedidoRef === "string" ? b.pedidoRef : "",
      cantidad: Number(b.cantidad) || 1,
      usuario,
    });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

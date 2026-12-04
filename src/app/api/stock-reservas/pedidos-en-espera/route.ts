import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet } from "@/lib/kelatos-api";

/** Todos los pedidos de clientes que siguen en camino, con buscador (por si el parecido no encuentra el que toca). */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") || undefined;
  try {
    return NextResponse.json(await kelatosApiGet("/v1/stock-reservas/pedidos-en-espera", { q }));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { esSuperadmin } from "@/lib/superadmin";
import { kelatosApiPost } from "@/lib/kelatos-api";

type Ctx = { params: Promise<{ id: string }> };

async function cambiar(req: Request, ctx: Ctx, metodo: "PATCH" | "DELETE") {
  const session = await auth();
  const usuario = session?.user?.email;
  if (!usuario || !esSuperadmin(usuario)) return NextResponse.json({ ok: false, error: "Solo un administrador puede cambiar las plataformas" }, { status: 403 });
  const { id } = await ctx.params;
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ ok: false, error: "id no válido" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    return NextResponse.json(await kelatosApiPost<object>(`/v1/plataformas/${id}`, { ...body, usuario }, metodo));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

export const PATCH = (req: Request, ctx: Ctx) => cambiar(req, ctx, "PATCH");
export const DELETE = (req: Request, ctx: Ctx) => cambiar(req, ctx, "DELETE");

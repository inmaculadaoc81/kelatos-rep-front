import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";

/** Puente de las rutas /api/compat-piezas con la API. El usuario sale siempre de la sesión, nunca de lo que mande el navegador. */
export async function puenteCompatibilidad(llamar: (api: { get: typeof kelatosApiGet; post: typeof kelatosApiPost }, email: string) => Promise<unknown>) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  try {
    return NextResponse.json(await llamar({ get: kelatosApiGet, post: kelatosApiPost }, email));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}

import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

// La búsqueda en internet puede tardar más de medio minuto.
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { referencia?: string; conWeb?: boolean; forzar?: boolean };
  return puenteCompatibilidad((api, usuario) =>
    api.post("/v1/compat-piezas/analizar", { referencia: body.referencia, conWeb: body.conWeb === true, forzar: body.forzar === true, usuario })
  );
}

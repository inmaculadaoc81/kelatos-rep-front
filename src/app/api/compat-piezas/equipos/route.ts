import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { referencia?: string; id?: number; estado?: string; marca?: string; modelo?: string };
  return puenteCompatibilidad((api, usuario) =>
    api.post("/v1/compat-piezas/equipos", { referencia: body.referencia, id: body.id, estado: body.estado, marca: body.marca, modelo: body.modelo, usuario })
  );
}

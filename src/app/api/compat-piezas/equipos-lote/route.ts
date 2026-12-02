import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

/** Marca varias piezas a la vez como compatibles con un equipo (confirmado a mano). Solo quien puede corregir la compatibilidad (lo vuelve a comprobar la API). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { referencias?: unknown; marca?: string; modelo?: string };
  return puenteCompatibilidad((api, usuario) => api.post("/v1/compat-piezas/equipos-lote", { referencias: body.referencias, marca: body.marca, modelo: body.modelo, usuario }));
}

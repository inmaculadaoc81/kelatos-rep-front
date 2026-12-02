import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

export async function GET() {
  return puenteCompatibilidad((api) => api.get("/v1/compat-piezas/equivalencias"));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { grupos?: unknown };
  return puenteCompatibilidad((api, usuario) => api.post("/v1/compat-piezas/equivalencias", { grupos: body.grupos, usuario }));
}

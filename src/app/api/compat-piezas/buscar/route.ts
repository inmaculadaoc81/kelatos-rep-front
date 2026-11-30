import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") || "";
  return puenteCompatibilidad((api) => api.get("/v1/compat-piezas/buscar", { q }));
}

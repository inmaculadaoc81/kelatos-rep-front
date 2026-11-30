import { puenteCompatibilidad } from "@/lib/compatibilidad-proxy";

export async function GET(request: Request) {
  const ref = new URL(request.url).searchParams.get("ref") || "";
  return puenteCompatibilidad((api) => api.get("/v1/compat-piezas/ficha", { ref }));
}

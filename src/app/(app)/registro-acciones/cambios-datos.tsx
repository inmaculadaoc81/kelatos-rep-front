"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Cambio {
  id: number; fecha: string; tabla: string; clave: string | null; operacion: "UPDATE" | "DELETE"; usuario: string | null;
  cambios: Record<string, { antes?: unknown; despues?: unknown }>;
}

function valor(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(vacío)";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const NOMBRE_TABLA: Record<string, string> = {
  reparaciones: "Reparación", clientes: "Cliente", presupuestos: "Presupuesto", piezas_presupuesto: "Pieza de presupuesto", ventas: "Venta",
  items_venta: "Línea de venta", alquileres: "Alquiler", facturas_manuales: "Factura manual", facturas_recibidas: "Factura recibida",
  pedidos: "Pedido", stock_piezas: "Stock de piezas", proveedores: "Proveedor", usuarios_dashboard: "Usuario", tickets_manuales: "Ticket",
};

export function CambiosDatos() {
  const [filas, setFilas] = useState<Cambio[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [desde, setDesde] = useState("");
  const [soloBorrados, setSoloBorrados] = useState(false);
  const [pag, setPag] = useState(0);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const TAM = 30;

  const cargar = useCallback(async (p: number) => {
    setCargando(true); setError(null);
    try {
      const sp = new URLSearchParams({ limit: String(TAM), offset: String(p * TAM) });
      if (q.trim()) sp.set("q", q.trim());
      if (desde) sp.set("desde", desde);
      if (soloBorrados) sp.set("operacion", "DELETE");
      const d = await (await fetch(`/api/registro-cambios?${sp}`)).json();
      if (!d.ok) throw new Error(d.error || "Error");
      setFilas(d.rows); setTotal(d.total);
    } catch (e) { setError(e instanceof Error ? e.message : "Error"); } finally { setCargando(false); }
  }, [q, desde, soloBorrados]);

  useEffect(() => { setPag(0); void cargar(0); }, [cargar]);

  const paginas = Math.max(1, Math.ceil(total / TAM));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <Input className="w-64" placeholder="Código, tabla o texto cambiado…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input className="w-40" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        <Button size="sm" className="h-9" variant={soloBorrados ? "default" : "outline"} onClick={() => setSoloBorrados((v) => !v)}>Solo eliminaciones</Button>
        <span className="ml-auto text-sm text-muted-foreground">{total} cambios</span>
      </div>
      {error && <div className="mb-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {cargando && <div className="px-4 py-6 text-center text-sm text-muted-foreground">Cargando…</div>}
        {!cargando && !filas.length && <div className="px-4 py-6 text-center text-sm text-muted-foreground">Aún no hay cambios registrados (se empiezan a guardar desde hoy).</div>}
        {filas.map((f) => {
          const campos = Object.entries(f.cambios || {});
          const abierta = abierto === f.id;
          return (
            <div key={f.id} className="border-b last:border-b-0">
              <button type="button" className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted/40" onClick={() => setAbierto(abierta ? null : f.id)}>
                <span className="w-36 shrink-0 text-xs text-muted-foreground">{new Date(f.fecha).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="w-44 shrink-0 font-medium">{NOMBRE_TABLA[f.tabla] || f.tabla} <span className="font-mono text-xs text-muted-foreground">{f.clave}</span></span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${f.operacion === "DELETE" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>{f.operacion === "DELETE" ? "Eliminado" : "Editado"}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{f.operacion === "DELETE" ? "Se eliminó el registro" : campos.map(([c]) => c).join(", ")}</span>
                <span className="w-48 shrink-0 truncate text-xs text-muted-foreground">{f.usuario || "—"}</span>
              </button>
              {abierta && (
                <div className="space-y-1 bg-muted/30 px-4 py-3 text-sm">
                  {campos.map(([c, v]) => (
                    <div key={c} className="grid grid-cols-[10rem_1fr] gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{c}</span>
                      {f.operacion === "DELETE"
                        ? <span className="break-all">{valor(v.antes)}</span>
                        : <span className="break-all"><span className="rounded bg-destructive/10 px-1 line-through">{valor(v.antes)}</span> → <span className="rounded bg-emerald-500/10 px-1">{valor(v.despues)}</span></span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-foreground">
        <Button size="sm" variant="outline" disabled={pag === 0} onClick={() => { setPag(pag - 1); void cargar(pag - 1); }}>‹</Button>
        <span className="px-2">{pag + 1} / {paginas}</span>
        <Button size="sm" variant="outline" disabled={pag >= paginas - 1} onClick={() => { setPag(pag + 1); void cargar(pag + 1); }}>›</Button>
      </div>
    </div>
  );
}

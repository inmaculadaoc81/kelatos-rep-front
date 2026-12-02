"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, esCierreAccidental } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StockPieza } from "@/lib/stock-piezas";

interface Vista {
  ok: boolean; error?: string; stockTotal?: number; ubicacion?: string | null; ubicacion2?: string | null; stockUbicacion2?: number;
  nombresAlternativos?: string[]; movidos?: Record<string, number>; avisos?: string[];
}

const euros = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

/** La principal por defecto: la que ya tiene precio al cliente, luego la que está colocada en un sitio y luego la de más stock. */
function mejorPrincipal(l: StockPieza[]): string {
  return [...l].sort((a, b) => (Number(b.precioCliente > 0) - Number(a.precioCliente > 0)) || (Number(!!b.ubicacion) - Number(!!a.ubicacion)) || (b.stockDisponible - a.stockDisponible))[0].referencia;
}

function Contenido({ piezas, onCerrar, onHecho }: { piezas: StockPieza[]; onCerrar: () => void; onHecho: () => void }) {
  const [principal, setPrincipal] = useState(() => mejorPrincipal(piezas));
  const [nombre, setNombre] = useState(() => piezas.find((p) => p.referencia === mejorPrincipal(piezas))?.nombre || "");
  const [vista, setVista] = useState<Vista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aplicando, setAplicando] = useState(false);
  const turno = useRef(0);

  const otras = piezas.filter((p) => p.referencia !== principal).map((p) => p.referencia);

  // Cada vez que cambia la principal o el nombre se simula (no guarda nada) para enseñar el resultado y los avisos antes de aplicar.
  useEffect(() => {
    const miTurno = ++turno.current;
    const t = setTimeout(async () => {
      setCargando(true);
      try {
        const r = await fetch("/api/stock-piezas/consolidar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ principal, otras, nombre, dryRun: true }) });
        const d = (await r.json()) as Vista;
        if (turno.current === miTurno) setVista(d);
      } catch {
        if (turno.current === miTurno) setVista({ ok: false, error: "No se pudo comprobar. Inténtalo de nuevo." });
      } finally {
        if (turno.current === miTurno) setCargando(false);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `otras` se deriva de `principal` y `piezas`
  }, [principal, nombre]);

  async function aplicar() {
    if (aplicando) return;
    setAplicando(true);
    try {
      const r = await fetch("/api/stock-piezas/consolidar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ principal, otras, nombre }) });
      const d = (await r.json()) as Vista;
      if (!r.ok || !d.ok) throw new Error(d.error || "No se pudo juntar");
      toast.success(`Piezas juntadas en ${principal}: ${d.stockTotal} unidades en total`);
      onHecho();
      onCerrar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo juntar");
    } finally {
      setAplicando(false);
    }
  }

  return (
    <>
      <div className="border-b px-4 py-3 pr-12">
        <DialogTitle>Juntar {piezas.length} piezas repetidas en una</DialogTitle>
        <p className="mt-1 text-xs text-muted-foreground">Elige cuál se queda. Se suma el stock de todas, sus nombres de proveedor pasan a la que se queda (así los pedidos nuevos con esos nombres ya no crean otra pieza) y las demás desaparecen.</p>
      </div>
      <div className="max-h-[60vh] space-y-3 overflow-y-auto px-4 py-3 text-sm">
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr><th className="p-2">Se queda</th><th className="p-2">Ref.</th><th className="p-2">Nombre</th><th className="p-2 text-right">Coste</th><th className="p-2 text-right">Precio</th><th className="p-2 text-right">Stock</th><th className="p-2">Ubicación</th></tr>
            </thead>
            <tbody>
              {piezas.map((p) => (
                <tr key={p.referencia} className={`border-t ${p.referencia === principal ? "bg-primary/5" : ""}`}>
                  <td className="p-2"><input type="radio" name="principal" aria-label={`Dejar ${p.referencia}`} checked={p.referencia === principal} onChange={() => { setPrincipal(p.referencia); setNombre(p.nombre || ""); }} /></td>
                  <td className="p-2 font-mono">{p.referencia}</td>
                  <td className="max-w-[240px] truncate p-2" title={p.nombre || p.nombreInternoProveedor}>{p.nombre || p.nombreInternoProveedor || "(sin nombre)"}</td>
                  <td className="p-2 text-right tabular-nums">{euros(p.costeInterno)}</td>
                  <td className="p-2 text-right tabular-nums">{euros(p.precioCliente)}</td>
                  <td className="p-2 text-right font-semibold tabular-nums">{p.stockDisponible}</td>
                  <td className="p-2">{p.ubicacion || "—"}{p.ubicacion2 ? ` / ${p.ubicacion2}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <label htmlFor="nombre-final" className="mb-1 block text-xs font-medium text-muted-foreground">Nombre con el que se queda la pieza</label>
          <Input id="nombre-final" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={250} />
        </div>

        <div className="rounded-md border bg-muted/30 p-3" aria-live="polite">
          {cargando && <p className="text-xs text-muted-foreground">Calculando el resultado…</p>}
          {!cargando && vista && !vista.ok && <p className="text-sm font-medium text-destructive">{vista.error}</p>}
          {!cargando && vista?.ok && (
            <ul className="space-y-1 text-xs">
              <li>Quedará <strong>una sola pieza ({principal})</strong> con <strong>{vista.stockTotal} unidades</strong> en total{vista.ubicacion ? <> · ubicación: <strong>{vista.ubicacion}</strong>{vista.ubicacion2 ? <> ({vista.stockUbicacion2} en <strong>{vista.ubicacion2}</strong>)</> : null}</> : null}.</li>
              {(vista.nombresAlternativos?.length || 0) > 0 && <li>Se guardan {vista.nombresAlternativos!.length} nombre(s) de proveedor como alternativos, para que los pedidos futuros caigan aquí.</li>}
              {vista.movidos && <li className="text-muted-foreground">Pasan a la principal: {Object.entries(vista.movidos).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k.replace(/^stock_piezas_/, "").replace(/_/g, " ")}`).join(", ") || "ningún historial"}.</li>}
              {(vista.avisos || []).map((a) => <li key={a} className="text-amber-700 dark:text-amber-400">⚠ {a}</li>)}
            </ul>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Esto no se puede deshacer con un botón: el detalle de lo que había antes queda guardado en el historial de la pieza.</p>
      </div>
      <div className="flex justify-end gap-2 border-t bg-muted/50 px-4 py-3">
        <Button variant="outline" onClick={onCerrar} disabled={aplicando}>Cancelar</Button>
        <Button onClick={aplicar} disabled={aplicando || cargando || !vista?.ok}>{aplicando ? "Juntando…" : `Juntar en ${principal}`}</Button>
      </div>
    </>
  );
}

export function ConsolidarDialog({ piezas, open, onOpenChange, onHecho }: { piezas: StockPieza[]; open: boolean; onOpenChange: (o: boolean) => void; onHecho: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o, d) => { if (d && esCierreAccidental(o, d)) return; onOpenChange(o); }}>
      <DialogContent className="w-full gap-0 p-0 sm:max-w-3xl">
        {open && piezas.length >= 2 && <Contenido piezas={piezas} onCerrar={() => onOpenChange(false)} onHecho={onHecho} />}
      </DialogContent>
    </Dialog>
  );
}

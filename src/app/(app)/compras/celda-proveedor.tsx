"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Edit2, TickCircle } from "@/lib/icons";
import type { Proveedor } from "@/app/api/proveedores/route";

/**
 * Proveedor de una fila de Compras que un superadmin corrige haciendo clic encima: se elige de la lista y se confirma con «Guardar».
 * Nada de lo que pase aquí dentro llega a la fila, que al pulsarla abre el resguardo o la venta.
 */
export function CeldaProveedor({ pedidoId, nombre, proveedores, onGuardado, children }: {
  pedidoId: string; nombre: string; proveedores: Proveedor[]; onGuardado: (proveedorId: string, nombre: string) => void; children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");
  const [elegido, setElegido] = useState<Proveedor | null>(null);
  const [guardando, setGuardando] = useState(false);
  const visibles = proveedores
    .filter((p) => p.nombre.toLowerCase().includes(busca.trim().toLowerCase()))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));

  async function guardar() {
    if (!elegido || guardando) return;
    setGuardando(true);
    try {
      const r = await fetch("/api/compras/proveedor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: pedidoId, proveedorId: elegido.proveedorId }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "No se pudo guardar");
      onGuardado(d.proveedorId, d.proveedorNombre);
      setAbierto(false);
      toast.success(`Proveedor de ${pedidoId} cambiado a ${d.proveedorNombre}`);
      if (d.facturas > 0) toast.warning(`${pedidoId} tiene factura registrada en el Libro de Compras: revisa que sea del mismo proveedor. La factura no se ha cambiado.`, { duration: 12000 });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <span className="inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Popover open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) { setBusca(""); setElegido(null); } }}>
        <PopoverTrigger render={<button type="button" title="Clic para cambiar el proveedor" aria-label={`Cambiar el proveedor de ${pedidoId}`}
          className="group/prov -mx-1.5 flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-1.5 text-left hover:border-input hover:bg-background" />}>
          <span className="inline-flex flex-col items-start gap-0.5">{children}</span>
          <Edit2 className="size-3 shrink-0 text-muted-foreground opacity-0 [@media(hover:none)]:opacity-100 group-hover/prov:opacity-100 group-focus-visible/prov:opacity-100" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 space-y-2 p-2">
          <p className="text-xs font-medium text-muted-foreground">Proveedor de {pedidoId} · ahora: {nombre || "sin proveedor"}</p>
          <Input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar proveedor…" className="h-8" />
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {visibles.map((p) => (
              <button key={p.proveedorId} type="button" onClick={() => setElegido(p)} aria-pressed={elegido?.proveedorId === p.proveedorId}
                className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-sm hover:bg-accent ${elegido?.proveedorId === p.proveedorId ? "bg-accent font-medium" : ""}`}>
                <span className="truncate" title={p.nombre}>{p.nombre}</span>
                {elegido?.proveedorId === p.proveedorId && <TickCircle className="size-3.5 shrink-0 text-primary" />}
              </button>
            ))}
            {visibles.length === 0 && <p className="px-1 py-2 text-xs text-muted-foreground">No está en la lista. Créalo primero en Proveedores.</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" className="h-8" disabled={guardando} onClick={() => setAbierto(false)}>Cancelar</Button>
            <Button size="sm" className="h-8" disabled={!elegido || elegido.nombre === nombre || guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar"}</Button>
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}

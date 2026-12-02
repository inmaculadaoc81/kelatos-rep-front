"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function Contenido({ referencias, inicial, onCerrar, onHecho }: { referencias: string[]; inicial: string; onCerrar: () => void; onHecho: () => void }) {
  const [modelo, setModelo] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function aplicar() {
    const m = modelo.trim();
    if (!m || guardando) return;
    setGuardando(true);
    try {
      const r = await fetch("/api/compat-piezas/equipos-lote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referencias, modelo: m }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "No se pudo guardar");
      toast.success(`${d.aplicadas} pieza${d.aplicadas === 1 ? "" : "s"} marcada${d.aplicadas === 1 ? "" : "s"} como compatible${d.aplicadas === 1 ? "" : "s"} con ${m}`);
      onHecho();
      onCerrar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Es compatible con…</DialogTitle>
        <DialogDescription>Se marcan las {referencias.length} piezas seleccionadas como compatibles (confirmado a mano) con este equipo. Quedan guardadas y salen al buscar por compatibilidad.</DialogDescription>
      </DialogHeader>
      <Input value={modelo} onChange={(e) => setModelo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void aplicar(); } }} placeholder="Equipo, p. ej. Dyson V10 Absolute" maxLength={120} aria-label="Equipo compatible" autoFocus />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
        <Button onClick={() => void aplicar()} disabled={guardando || !modelo.trim()}>{guardando ? "Guardando…" : "Marcar como compatibles"}</Button>
      </div>
    </>
  );
}

/** Marca varias piezas a la vez como compatibles con un equipo. */
export function CompatibleConDialog({ referencias, inicial, open, onOpenChange, onHecho }: { referencias: string[]; inicial: string; open: boolean; onOpenChange: (o: boolean) => void; onHecho: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">{open && referencias.length > 0 && <Contenido referencias={referencias} inicial={inicial} onCerrar={() => onOpenChange(false)} onHecho={onHecho} />}</DialogContent>
    </Dialog>
  );
}

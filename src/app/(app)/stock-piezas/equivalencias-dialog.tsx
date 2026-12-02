"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Equivalencias entre modelos: una línea por grupo, con los modelos separados por comas. Lo que sirve para uno sirve para los demás del grupo. */
export function EquivalenciasDialog({ open, onOpenChange, onGuardado }: { open: boolean; onOpenChange: (o: boolean) => void; onGuardado: () => void }) {
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open) return;
    let vivo = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga al abrir el diálogo
    setCargando(true);
    fetch("/api/compat-piezas/equivalencias")
      .then((r) => r.json())
      .then((d) => { if (vivo && d.ok) setTexto((d.grupos as string[][]).map((g) => g.join(", ")).join("\n")); })
      .catch(() => { if (vivo) toast.error("No se pudieron cargar las equivalencias"); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [open]);

  async function guardar() {
    setGuardando(true);
    try {
      const grupos = texto.split("\n").map((l) => l.split(",").map((m) => m.trim()).filter(Boolean)).filter((g) => g.length >= 2);
      const r = await fetch("/api/compat-piezas/equivalencias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ grupos }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "No se pudo guardar");
      toast.success(`Equivalencias guardadas (${(d.grupos as string[][]).length} grupos)`);
      onGuardado();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Equivalencias entre modelos</DialogTitle>
          <DialogDescription>Una línea por grupo, con los modelos separados por comas. Lo que sirve para uno sirve para los demás: al buscar «Dyson V10» también saldrán las piezas de V11 y V16 (marcadas como «por equivalencia»).</DialogDescription>
        </DialogHeader>
        <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={8} disabled={cargando} placeholder={"Dyson V10, Dyson V11, Dyson V16\nDyson V7, Dyson V8"} className="font-mono text-sm" aria-label="Grupos de modelos equivalentes" />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
          <Button onClick={() => void guardar()} disabled={guardando || cargando}>{guardando ? "Guardando…" : "Guardar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

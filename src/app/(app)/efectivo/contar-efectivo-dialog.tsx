"use client";

import { useState } from "react";
import { Coin1 } from "@/lib/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const DENOMINACIONES = [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];

function euros(n: number): string {
  return n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

/** Valor para <input type="datetime-local"> (hora local del navegador). */
function ahoraLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * Conteo físico de caja: compara lo contado en el local contra lo que dice
 * el sistema ("En caja ahora", `saldo`) en el momento de contar. Nunca
 * mueve dinero — solo deja constancia de la comprobación y, si la hay, de
 * la diferencia. La diferencia se ve en vivo mientras se escribe el importe
 * contado, antes incluso de guardar nada.
 */
export function ContarEfectivoDialog({
  open,
  onOpenChange,
  saldo,
  onRegistrado,
  puedeAnadir = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saldo: number;
  onRegistrado: () => void;
  /** Solo un superadmin puede añadir efectivo a la caja (ingreso). */
  puedeAnadir?: boolean;
}) {
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [fechaHora, setFechaHora] = useState(ahoraLocal);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [anadir, setAnadir] = useState(false);

  const importeContado = Math.round(DENOMINACIONES.reduce((t, d) => t + (Number(cantidades[String(d)]) || 0) * d, 0) * 100) / 100;
  const hayConteo = DENOMINACIONES.some((d) => Number(cantidades[String(d)]) > 0);

  function reiniciar() {
    setCantidades({});
    setFechaHora(ahoraLocal());
    setMotivo("");
    setAnadir(false);
  }

  const diferencia = !hayConteo ? null : Math.round((importeContado - saldo) * 100) / 100;

  async function registrar() {
    if (!hayConteo) return toast.error("Indica cuántos billetes y monedas hay en caja");
    if (diferencia !== null && Math.abs(diferencia) >= 0.005 && motivo.trim().length < 3) return toast.error("No cuadra con el sistema: indica el motivo");
    const desglose: Record<string, number> = {};
    for (const d of DENOMINACIONES) { const n = Math.floor(Number(cantidades[String(d)]) || 0); if (n > 0) desglose[String(d)] = n; }
    if (!fechaHora) return toast.error("Indica cuándo se contó");

    setEnviando(true);
    try {
      const res = await fetch("/api/efectivo/conteos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ importeContado, desglose, saldoSistema: saldo, motivo: motivo.trim(), fechaHora: new Date(fechaHora).toISOString() }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      // Sobrante: si se pidió, se añade a la caja como ingreso para que el sistema cuadre con lo que hay.
      if (anadir && diferencia !== null && diferencia > 0.005) {
        const ing = await fetch("/api/efectivo/retiradas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo: "ingreso", importe: diferencia, motivo: `Sobrante del conteo: ${motivo.trim()}`.slice(0, 500), fechaHora: new Date(fechaHora).toISOString() }),
        }).then((r) => r.json()).catch(() => ({ ok: false }));
        if (!ing.ok) toast.error(`El conteo quedó registrado, pero no se pudo añadir el sobrante a la caja${ing.error ? `: ${ing.error}` : ""}. Añádelo con «Añadir efectivo».`, { duration: 12000 });
        else toast.success(`Se añadieron ${euros(diferencia)} a la caja`);
      }
      toast[diferencia === 0 ? "success" : "warning"](diferencia === 0 ? "Conteo registrado: cuadra con el sistema" : "Conteo registrado con diferencia");
      reiniciar();
      onOpenChange(false);
      onRegistrado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (enviando) return;
        if (!o) reiniciar();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-xl sm:max-w-xl max-h-[90vh] overflow-y-auto" showCloseButton={!enviando}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coin1 className="size-5" /> Conteo de caja
          </DialogTitle>
          <DialogDescription>
            Cuenta el efectivo que hay ahora mismo en el local y compáralo con lo que dice el sistema. No modifica ningún ticket, factura ni el saldo de caja: solo deja constancia de la comprobación.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 rounded-md bg-muted/50 px-3 py-2">
            <span className="text-sm text-muted-foreground">Según el sistema hay ahora</span>
            <span className="text-2xl font-bold tabular-nums">{euros(saldo)}</span>
          </div>
          <div className="grid grid-cols-1 gap-x-8 gap-y-2 rounded-md border p-3 sm:grid-cols-2">
            {DENOMINACIONES.map((d) => (
              <div key={d} className="flex items-center justify-between gap-2">
                <Label htmlFor={`den-${d}`} className="whitespace-nowrap text-sm font-normal">{d >= 5 ? "Billete" : "Moneda"} {d >= 1 ? d : d.toFixed(2).replace(".", ",")} €</Label>
                <Input id={`den-${d}`} type="number" inputMode="numeric" min={0} step={1} className="h-8 w-20 text-right" placeholder="0" value={cantidades[String(d)] ?? ""} onChange={(e) => setCantidades((c) => ({ ...c, [String(d)]: e.target.value }))} />
              </div>
            ))}
          </div>
          <p className="text-sm">Total contado: <span className="font-semibold">{euros(importeContado)}</span></p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fechaConteo">Fecha y hora</Label>
              <Input id="fechaConteo" type="datetime-local" value={fechaHora} max={ahoraLocal()} onChange={(e) => setFechaHora(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="motivoConteo">{diferencia !== null && diferencia !== 0 ? "Motivo de la diferencia (obligatorio)" : "Nota (opcional)"}</Label>
            <Input id="motivoConteo" placeholder={diferencia !== null && diferencia !== 0 ? "Ej.: un cliente dejó el cambio, se olvidó dar el vuelto…" : "Cierre de caja, cambio de turno…"} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>

          {diferencia !== null && (
            <div
              className={`rounded-md border px-3 py-2 text-sm ${
                diferencia === 0
                  ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              }`}
            >
              {diferencia === 0
                ? "Coincide con el sistema: no hay diferencia."
                : diferencia > 0
                  ? `Sobran ${euros(diferencia)} respecto al sistema.`
                  : `Faltan ${euros(Math.abs(diferencia))} respecto al sistema.`}
            </div>
          )}

          {diferencia !== null && diferencia > 0.005 && (
            <div className="space-y-2 rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3">
              <p className="text-sm font-medium">¿De dónde sale el sobrante de {euros(diferencia)}?</p>
              <div className="flex flex-wrap gap-1.5">
                {["El cliente no quiso el vuelto", "Propina", "Venta cobrada sin registrar", "Se dio de menos en un vuelto"].map((m) => (
                  <button key={m} type="button" onClick={() => setMotivo(m)} className={`rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-muted ${motivo === m ? "border-emerald-600 bg-emerald-500/10 text-emerald-700" : ""}`}>{m}</button>
                ))}
              </div>
              {puedeAnadir ? (
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4" checked={anadir} onChange={(e) => setAnadir(e.target.checked)} />
                  <span>Añadir estos {euros(diferencia)} a la caja (se registra como ingreso con ese motivo) para que el sistema cuadre.</span>
                </label>
              ) : (
                <p className="text-xs text-muted-foreground">Para que el sistema cuadre, un administrador puede añadir el sobrante a la caja con «Añadir efectivo».</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={enviando} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={enviando} onClick={registrar}>
            {enviando ? "Registrando…" : "Registrar conteo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

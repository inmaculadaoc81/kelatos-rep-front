"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

type Pedido = { ref: string; tipo: "reparacion" | "venta"; resguardo: string | null; cliente: string | null; descripcion: string; estado: string; parecido?: number; sugerido?: boolean };
type Reserva = { id: number; pedido_ref: string; cantidad: number; cliente: string | null; resguardo: string | null; descripcion: string | null };

const etiquetaPedido = (p: { ref: string; tipo?: string; resguardo: string | null }) => (p.tipo === "venta" || p.ref.startsWith("VTA-") ? `Venta ${p.resguardo || p.ref}` : `Resguardo ${p.resguardo || ""} · ${p.ref}`);

/**
 * Reservar una pieza de stock para pedidos de clientes que están en espera (reparaciones y ventas).
 * Se abre sola al dar entrada a un pedido de stock ("aviso: hay pedidos de clientes esperando esta pieza") o desde el botón «Reservar» de la fila.
 * Las sugerencias son pedidos en espera con nombre parecido; nada se reserva sin que la persona lo confirme.
 */
export function ReservarDialog({ referencia, nombre, entrada, onOpenChange, onHecho }: { referencia: string | null; nombre?: string; entrada?: boolean; onOpenChange: (o: boolean) => void; onHecho?: () => void }) {
  const [cargando, setCargando] = useState(false);
  const [libres, setLibres] = useState(0);
  const [candidatos, setCandidatos] = useState<Pedido[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState("");
  const [otros, setOtros] = useState<Pedido[]>([]);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!referencia) return;
    setCargando(true);
    try {
      const [c, r] = await Promise.all([
        fetch(`/api/stock-reservas/candidatos?referencia=${encodeURIComponent(referencia)}`).then((x) => x.json()),
        fetch(`/api/stock-reservas?referencia=${encodeURIComponent(referencia)}`).then((x) => x.json()),
      ]);
      if (!c.ok) throw new Error(c.error || "No se pudieron cargar los pedidos en espera");
      setLibres(c.libres ?? 0);
      const cand: Pedido[] = c.candidatos || [];
      setCandidatos(cand);
      setReservas(r.ok ? r.reservas || [] : []);
      // Preseleccionadas las sugeridas, sin pasarse de las unidades libres.
      setMarcados(new Set(cand.filter((p) => p.sugerido).slice(0, c.libres ?? 0).map((p) => p.ref)));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }, [referencia]);

  useEffect(() => {
    if (referencia) { setBusqueda(""); setOtros([]); cargar(); }
  }, [referencia, cargar]);

  async function buscar(q: string) {
    setBusqueda(q);
    if (q.trim().length < 2) return setOtros([]);
    try {
      const d = await fetch(`/api/stock-reservas/pedidos-en-espera?q=${encodeURIComponent(q)}`).then((x) => x.json());
      if (d.ok) setOtros((d.pedidos as Pedido[]).filter((p) => !candidatos.some((c) => c.ref === p.ref)));
    } catch { /* la búsqueda es opcional */ }
  }

  const alternar = (ref: string) => setMarcados((s) => { const n = new Set(s); if (n.has(ref)) n.delete(ref); else n.add(ref); return n; });

  async function reservar() {
    if (!referencia || marcados.size === 0) return;
    if (marcados.size > libres) return toast.error(`Solo hay ${libres} unidad(es) libre(s) y has marcado ${marcados.size}`);
    setGuardando(true);
    let hechas = 0;
    try {
      for (const pedidoRef of marcados) {
        const d = await fetch("/api/stock-reservas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referencia, pedidoRef, cantidad: 1 }) }).then((x) => x.json());
        if (!d.ok) throw new Error(d.error || "No se pudo reservar");
        hechas++;
      }
      toast.success(hechas === 1 ? "Pieza reservada para ese pedido" : `${hechas} piezas reservadas`);
      onHecho?.();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
      if (hechas) { onHecho?.(); cargar(); }
    } finally {
      setGuardando(false);
    }
  }

  async function liberar(id: number) {
    try {
      const d = await fetch(`/api/stock-reservas/${id}/liberar`, { method: "POST" }).then((x) => x.json());
      if (!d.ok) throw new Error(d.error || "No se pudo liberar");
      toast.success("Reserva liberada");
      onHecho?.();
      cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  const fila = (p: Pedido) => (
    <label key={p.ref} className="flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm hover:bg-muted/40">
      <Checkbox className="mt-0.5" checked={marcados.has(p.ref)} onCheckedChange={() => alternar(p.ref)} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{p.descripcion}</span>
        <span className="block text-xs text-muted-foreground">{p.cliente || "Cliente sin nombre"} · {etiquetaPedido(p)} · {p.estado}</span>
      </span>
      {p.sugerido && <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">Parece este</span>}
    </label>
  );

  return (
    <Dialog open={!!referencia} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{entrada ? "Hay pedidos de clientes esperando esta pieza" : "Reservar para un pedido"}</DialogTitle>
          <DialogDescription>
            {nombre || referencia} · <b>{libres}</b> unidad(es) libre(s). Lo que reserves deja de contar como stock libre.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[55vh] space-y-3 overflow-y-auto">
          {cargando && <p className="text-sm text-muted-foreground">Buscando pedidos en espera…</p>}

          {reservas.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Ya reservada para</p>
              {reservas.map((r) => (
                <div key={r.id} className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{r.descripcion || r.pedido_ref}</span>
                    <span className="block text-xs text-muted-foreground">{r.cliente || "Cliente sin nombre"} · {etiquetaPedido({ ref: r.pedido_ref, resguardo: r.resguardo })}</span>
                  </span>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => liberar(r.id)}>Liberar</Button>
                </div>
              ))}
            </div>
          )}

          {!cargando && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Pedidos de clientes en espera que se parecen</p>
              {candidatos.length === 0 && <p className="text-sm text-muted-foreground">No encuentro ninguno parecido. Puedes buscarlo abajo.</p>}
              {candidatos.map(fila)}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Buscar otro pedido en espera</p>
            <Input placeholder="Cliente, resguardo o pieza…" value={busqueda} onChange={(e) => buscar(e.target.value)} />
            {otros.map(fila)}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>{entrada ? "Ahora no" : "Cerrar"}</Button>
          <Button onClick={reservar} disabled={guardando || marcados.size === 0}>{guardando ? "Reservando…" : `Reservar${marcados.size ? ` (${marcados.size})` : ""}`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

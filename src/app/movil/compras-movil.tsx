"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentUpload, Refresh2 } from "@/lib/icons";
import { usePuedeSubirPedidoIA } from "@/hooks/use-es-superadmin";
import { PedidoProveedorDialog } from "@/app/(app)/compras/pedido-proveedor-dialog";
import type { CompraFila } from "@/lib/compras";
import { sesionCaducada } from "@/lib/movil-sesion";

const salir = async () => {
  await signOut({ redirect: false });
  window.location.href = "/movil/entrar";
};

export function ComprasMovil({ nombre }: { nombre: string }) {
  const { puede, cargada } = usePuedeSubirPedidoIA();
  const [abierto, setAbierto] = useState(false);
  const [compras, setCompras] = useState<CompraFila[] | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      const d = await fetch("/api/compras?pagina=1&porPagina=15").then((r) => r.json());
      if (!d.ok) throw new Error(d.error || "No se pudo cargar");
      setCompras(d.compras);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
    }
  }, []);

  useEffect(() => {
    if (sesionCaducada()) { void salir(); return; }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-primary px-4 py-3 text-primary-foreground" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <span className="flex rounded-md bg-white p-1"><Image src="/logos/kelatos-icono.png" alt="Kelatos" width={81} height={82} unoptimized className="size-7" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-base font-semibold">Compras</div>
          <div className="truncate text-xs opacity-80">{nombre}</div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void salir()}>Salir</Button>
      </header>

      <main className="mx-auto max-w-lg space-y-4 p-4">
        <Button className="h-24 w-full gap-3 text-lg" disabled={!cargada || !puede} onClick={() => setAbierto(true)}>
          <DocumentUpload className="size-7" /> Subir compra
        </Button>
        {cargada && !puede && <p className="text-sm text-destructive">Tu cuenta no tiene permiso para subir compras.</p>}

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Últimas compras</h2>
          <Button size="icon-sm" variant="ghost" onClick={() => void cargar()} aria-label="Actualizar"><Refresh2 className="size-4" /></Button>
        </div>
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !compras ? (
          <Skeleton className="h-32 w-full" />
        ) : compras.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay compras.</p>
        ) : (
          <ul className="space-y-2">
            {compras.map((c) => (
              <li key={`${c.origen}-${c.pedidoId}-${c.piezaId}`} className="rounded-xl border bg-card p-3 text-sm shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 font-medium break-words">{c.descripcion || c.equipoModelo || "Sin descripción"}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{c.estado || "—"}</span>
                </div>
                <div className="pt-1 text-xs text-muted-foreground">
                  {[c.proveedorNombre || c.proveedorOtro || c.plataforma, c.resguardo && `Resguardo ${c.resguardo}`, c.fechaPedido && new Date(c.fechaPedido).toLocaleDateString("es-ES")].filter(Boolean).join(" · ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      <PedidoProveedorDialog open={abierto} onOpenChange={setAbierto} onRegistrado={() => void cargar()} />
    </>
  );
}

"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { InfoCircle, Warning2 } from "@/lib/icons";
import { useSondeoVisible } from "@/hooks/use-sondeo-visible";

export interface AvisoEfectivo { id: string; fecha: string; contado: number; sistema: number; diferencia: number; motivo: string; usuario: string }

const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const textoDif = (d: number) => `${d > 0 ? "Sobran" : "Faltan"} ${euros(Math.abs(d))}`;

/** Consulta cada minuto los conteos de caja que no cuadraron y avisa cuando aparece uno nuevo. */
export function useAvisosEfectivo() {
  const [avisos, setAvisos] = useState<AvisoEfectivo[]>([]);
  const [permitido, setPermitido] = useState(false);
  const vistos = useRef<Set<string> | null>(null);

  async function cargar() {
    try {
      const res = await fetch("/api/efectivo/avisos");
      if (res.status === 403 || res.status === 401) { setPermitido(false); return; }
      const data = await res.json();
      if (!data.ok) return;
      const lista = (data.avisos || []) as AvisoEfectivo[];
      setPermitido(true);
      setAvisos(lista);
      if (vistos.current === null) { vistos.current = new Set(lista.map((a) => a.id)); return; }
      const nuevos = lista.filter((a) => !vistos.current!.has(a.id));
      for (const a of nuevos) vistos.current.add(a.id);
      if (nuevos.length > 0) {
        toast.warning(`Conteo de caja que no cuadra: ${textoDif(nuevos[0].diferencia)}`, {
          description: `${nuevos[0].usuario}${nuevos[0].motivo ? " — " + nuevos[0].motivo : ""}`,
          duration: 20_000,
          action: { label: "Abrir", onClick: () => { window.location.href = "/efectivo"; } },
        });
      }
    } catch { /* sin conexión: se reintenta */ }
  }

  useSondeoVisible(cargar, 60_000, true);
  return { avisos, permitido, recargar: cargar };
}

export function ListaAvisosEfectivo({ avisos }: { avisos: AvisoEfectivo[] }) {
  return (
    <div className="flex-1 overflow-y-auto bg-muted/20 p-4">
      <p className="mb-3 flex items-start gap-1.5 rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">
        <InfoCircle className="mt-0.5 size-3.5 shrink-0" />
        <span>Conteos de caja de los últimos 7 días que no coincidieron con el sistema. Si un conteo se anula, desaparece de aquí.</span>
      </p>
      {avisos.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No hay conteos con diferencia.</p>
      ) : (
        <ul className="space-y-3">
          {avisos.map((a) => (
            <li key={a.id}>
              <a href="/efectivo" className="block rounded-lg border bg-card p-3 transition-colors hover:bg-muted/40">
                <div className="flex items-center gap-2">
                  <Warning2 className={`size-4 ${a.diferencia < 0 ? "text-red-600" : "text-amber-600"}`} />
                  <span className={`text-sm font-semibold ${a.diferencia < 0 ? "text-red-600" : "text-amber-600"}`}>{textoDif(a.diferencia)}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Contado {euros(a.contado)} · sistema {euros(a.sistema)} · {a.usuario} · {new Date(a.fecha).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
                {a.motivo && <p className="mt-1 text-sm">{a.motivo}</p>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

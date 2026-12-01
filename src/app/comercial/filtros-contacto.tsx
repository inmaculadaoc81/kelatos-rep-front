"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowDown2, TickCircle } from "@/lib/icons";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Sector { sector: string; total: number; pendientes: number }

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Los sectores elegidos viajan como un solo texto separado por «|» (ningún sector lleva ese carácter). */
const aLista = (v: string) => v.split("|").map((x) => x.trim()).filter(Boolean);

/** Filtros de «Sector» (varios a la vez, con buscador) y «Ciudad». Se usan en Contactos y en Hoy. */
export function FiltrosSectorCiudad({ agente, sector, ciudad, onSector, onCiudad, soloPendientes = false }: {
  agente: string; sector: string; ciudad: string; onSector: (v: string) => void; onCiudad: (v: string) => void;
  /** En «Hoy» el número que acompaña a cada sector son los que quedan sin llamar. */
  soloPendientes?: boolean;
}) {
  const [sectores, setSectores] = useState<Sector[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");

  useEffect(() => {
    let vivo = true;
    apiComercial<{ sectores: Sector[] }>("filtros", { params: { agente } })
      .then((d) => { if (vivo) setSectores(d.sectores); })
      .catch(() => { if (vivo) setSectores([]); });
    return () => { vivo = false; };
  }, [agente]);

  const elegidos = aLista(sector);
  const visibles = sectores.filter((s) => sinTildes(s.sector).includes(sinTildes(busca.trim())));
  const alternar = (v: string) => onSector((elegidos.includes(v) ? elegidos.filter((x) => x !== v) : [...elegidos, v]).join("|"));
  const resumen = elegidos.length === 0 ? "Todos los sectores" : elegidos.length === 1 ? elegidos[0] : `${elegidos.length} sectores: ${elegidos.join(", ")}`;

  return (
    <>
      <div>
        <span className="mb-1 block text-xs text-muted-foreground">Sector (puedes elegir varios)</span>
        <Popover open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) setBusca(""); }}>
          <PopoverTrigger render={<button type="button" aria-label="Sector" title={resumen} className="flex h-9 w-72 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm hover:bg-muted/40" />}>
            <span className="truncate">{resumen}</span>
            <ArrowDown2 className="size-3.5 shrink-0 text-muted-foreground" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 space-y-2 p-2">
            <Input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar sector…" className="h-8" />
            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
              <span>{elegidos.length === 0 ? "Ninguno marcado: se ven todos" : `${elegidos.length} marcado${elegidos.length > 1 ? "s" : ""}`}</span>
              {elegidos.length > 0 && <button type="button" className="underline hover:text-foreground" onClick={() => onSector("")}>Quitar todos</button>}
            </div>
            <div className="max-h-72 space-y-0.5 overflow-y-auto">
              {visibles.map((s) => {
                const marcado = elegidos.includes(s.sector);
                return (
                  <button key={s.sector} type="button" role="checkbox" aria-checked={marcado} onClick={() => alternar(s.sector)} className={cn("flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent", marcado && "bg-accent font-medium")}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border", marcado ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                        {marcado && <TickCircle className="size-3" />}
                      </span>
                      <span className="truncate" title={s.sector}>{s.sector}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{(soloPendientes ? s.pendientes : s.total).toLocaleString("es-ES")}</span>
                  </button>
                );
              })}
              {visibles.length === 0 && <p className="px-2 py-2 text-xs text-muted-foreground">No hay sectores con ese nombre.</p>}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div>
        <label className="mb-1 block text-xs text-muted-foreground" htmlFor="filtro-ciudad">Ciudad</label>
        <Input id="filtro-ciudad" value={ciudad} onChange={(e) => onCiudad(e.target.value)} placeholder="Todas las ciudades" className="h-9 w-48" maxLength={80} />
      </div>
    </>
  );
}

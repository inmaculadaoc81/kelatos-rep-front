"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { DetalleLlamada, RES, duracion, fechaHora, resultadoDe, type FilaLlamada } from "../compartido";

const POR_PAGINA = 25;

export default function RegistroRobotPage() {
  const [q, setQ] = useState("");
  const [resultado, setResultado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState<{ total: number; llamadas: FilaLlamada[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ total: number; llamadas: FilaLlamada[] }>("robot/llamadas", { params: { q, resultado, desde, hasta, limit: POR_PAGINA, offset: pagina * POR_PAGINA } });
      setDatos(d); setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [q, resultado, desde, hasta, pagina]);
  useEffect(() => { const t = setTimeout(() => void cargar(), q ? 300 : 0); return () => clearTimeout(t); }, [cargar, q]);
  useEffect(() => { const t = setInterval(() => void cargar(), 15000); return () => clearInterval(t); }, [cargar]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1;
  const cambia = (f: () => void) => { f(); setPagina(0); };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Registro de llamadas</h1>
        <p className="text-sm text-muted-foreground">Todas las llamadas que ha hecho el robot, con su resumen, resultado y conversación. Pulsa una para verla completa.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-64" placeholder="Buscar empresa, teléfono o resumen…" value={q} onChange={(e) => cambia(() => setQ(e.target.value))} />
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={resultado} onChange={(e) => cambia(() => setResultado(e.target.value))} aria-label="Resultado">
          <option value="">Todos los resultados</option>
          {Object.entries(RES).map(([k, x]) => <option key={k} value={k}>{x.t}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">desde <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={desde} onChange={(e) => cambia(() => setDesde(e.target.value))} /></label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">hasta <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={hasta} onChange={(e) => cambia(() => setHasta(e.target.value))} /></label>
        {(q || resultado || desde || hasta) && <Button size="sm" variant="ghost" onClick={() => { setQ(""); setResultado(""); setDesde(""); setHasta(""); setPagina(0); }}>Quitar filtros</Button>}
      </div>
      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!datos && !error && <Skeleton className="h-64 w-full" />}
      {datos && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr><th className="px-3 py-2">Cuándo</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Resultado</th><th className="px-3 py-2">Duración</th><th className="px-3 py-2">Resumen</th></tr>
              </thead>
              <tbody>
                {datos.llamadas.map((f) => {
                  const r = resultadoDe(f.estado, f.resultado);
                  return (
                    <tr key={f.id} className="cursor-pointer border-b align-top last:border-0 hover:bg-muted/30" onClick={() => setAbierta(f.id)}>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{fechaHora(f.creada_en)}<div className="text-muted-foreground">{f.modo === "prueba" ? "prueba" : `intento ${f.intento}`}</div></td>
                      <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{f.empresa || "(prueba)"}</div><div className="truncate text-xs text-muted-foreground">{f.contacto}</div></td>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{f.telefono}</td>
                      <td className="px-3 py-2"><span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", r.c)}>{r.t}</span></td>
                      <td className="px-3 py-2 text-xs tabular-nums">{duracion(f.duracion_seg)}{f.coste ? <div className="text-muted-foreground">{f.coste.toFixed(1)} c</div> : null}</td>
                      <td className="max-w-md px-3 py-2 text-xs text-muted-foreground">{f.resumen || ""}</td>
                    </tr>
                  );
                })}
                {!datos.llamadas.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">No hay llamadas con esos filtros.</td></tr>}
              </tbody>
            </table>
            <div className="flex items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
              <span>{datos.total} llamadas</span>
              <Button size="sm" variant="outline" className="ml-auto h-7 text-xs" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
              <span>{pagina + 1} / {paginas}</span>
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={pagina >= paginas - 1} onClick={() => setPagina(pagina + 1)}>Siguiente</Button>
            </div>
          </CardContent>
        </Card>
      )}
      <DetalleLlamada id={abierta} onClose={() => setAbierta(null)} />
    </div>
  );
}

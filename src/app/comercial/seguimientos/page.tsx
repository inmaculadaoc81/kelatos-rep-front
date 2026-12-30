"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiComercial, fechaHoraCorta } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Calendar, Call, Clock, TickCircle } from "@/lib/icons";
import { FichaDialog } from "../componentes";
import { useComercial } from "../contexto";

interface PorMarcar { clave: string; contacto_id: string; empresa: string | null; contacto: string | null; telefono: string | null; email: string | null; asignado_a: string | null; cuando: string; origen: "panel" | "cal" }
interface NoPresentado { contacto_id: string; empresa: string | null; contacto: string | null; telefono: string | null; email: string | null; asignado_a: string | null; estado: string; proxima_llamada: string | null; no_asistio_en: string; intentos: number; dias: number }
type Vista = "no_presentados" | "por_marcar" | "vencidos";

/** Seguimiento de reuniones: las que pasaron sin anotar resultado y los que no se presentaron. Las acciones se hacen en la ficha (asistió / no se presentó / reprogramar). */
export default function SeguimientosPage() {
  const { admin } = useComercial();
  const [d, setD] = useState<{ por_marcar: PorMarcar[]; no_presentados: NoPresentado[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("no_presentados");
  const [ficha, setFicha] = useState<string | null>(null);
  const [texto, setTexto] = useState("");

  const cargar = useCallback(async () => {
    try { setD(await apiComercial<{ por_marcar: PorMarcar[]; no_presentados: NoPresentado[] }>("seguimientos-reunion")); setError(null); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  const ahora = Date.now();
  const venc = (n: NoPresentado) => !n.proxima_llamada || new Date(n.proxima_llamada).getTime() <= ahora;
  const np = d?.no_presentados || [];
  const pm = d?.por_marcar || [];
  const vencidos = np.filter(venc);
  const q = texto.trim().toLowerCase();
  const coincide = (x: { empresa: string | null; contacto: string | null; telefono: string | null; email: string | null }) => !q || `${x.empresa || ""} ${x.contacto || ""} ${x.telefono || ""} ${x.email || ""}`.toLowerCase().includes(q);
  const filas = (vista === "por_marcar" ? [] : (vista === "vencidos" ? vencidos : np)).filter(coincide);
  const filasPm = vista === "por_marcar" ? pm.filter(coincide) : [];

  const tarjetas: { k: Vista; t: string; v: number; Ic: typeof Calendar; c: string }[] = [
    { k: "no_presentados", t: "No se presentaron", v: np.length, Ic: Calendar, c: "bg-rose-500/10 text-rose-600" },
    { k: "vencidos", t: "Toca contactar hoy", v: vencidos.length, Ic: Clock, c: "bg-amber-500/10 text-amber-600" },
    { k: "por_marcar", t: "Reuniones sin anotar", v: pm.length, Ic: TickCircle, c: "bg-sky-500/10 text-sky-600" },
  ];
  const nombre = (x: { empresa: string | null; contacto: string | null }) => x.empresa || x.contacto || "Sin nombre";

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-xl font-semibold">Seguimientos de reuniones</h1>
        <p className="text-sm text-muted-foreground">Quién no se presentó y a quién hay que volver a escribir o llamar. Cada día aparecen aquí los que tocan. Abre la ficha para anotar qué pasó.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tarjetas.map(({ k, t, v, Ic, c }) => (
          <button key={k} type="button" onClick={() => setVista(k)} className={cn("rounded-xl text-left transition", vista === k && "ring-2 ring-primary/50")}>
            <Card size="sm"><CardContent className="flex items-center gap-3"><div className={cn("flex size-9 items-center justify-center rounded-lg", c)}><Ic className="size-4" /></div><div><p className="text-xl font-semibold leading-none tabular-nums">{d ? v : "—"}</p><p className="mt-1 text-xs text-muted-foreground">{t}</p></div></CardContent></Card>
          </button>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3">
          <Input className="h-8 w-72" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por empresa, nombre, teléfono o correo" />
          {!d ? <Skeleton className="h-24 w-full" /> : vista === "por_marcar" ? (
            filasPm.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No hay reuniones pasadas sin anotar. Todo al día.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Contacto</TableHead><TableHead>Reunión</TableHead><TableHead>Origen</TableHead>{admin && <TableHead>Agente</TableHead>}<TableHead /></TableRow></TableHeader>
                <TableBody>
                  {filasPm.map((m) => (
                    <TableRow key={m.clave}>
                      <TableCell><p className="font-medium">{nombre(m)}</p><p className="text-xs text-muted-foreground">{m.contacto && m.empresa ? m.contacto : ""} {m.telefono || m.email || ""}</p></TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fechaHoraCorta(m.cuando)}</TableCell>
                      <TableCell><Badge variant="outline" className="font-normal">{m.origen === "cal" ? "Cal.com" : "Panel"}</Badge></TableCell>
                      {admin && <TableCell className="text-xs text-muted-foreground">{(m.asignado_a || "").split("@")[0]}</TableCell>}
                      <TableCell className="text-right"><Button size="sm" onClick={() => setFicha(m.contacto_id)}>Anotar qué pasó</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : filas.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{vista === "vencidos" ? "Hoy no toca contactar a nadie." : "Nadie pendiente: cuando marques «No asistió» en una reunión, aparecerá aquí."}</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Contacto</TableHead><TableHead>No se presentó</TableHead><TableHead>Volver a contactar</TableHead><TableHead className="text-right">Intentos</TableHead>{admin && <TableHead>Agente</TableHead>}<TableHead /></TableRow></TableHeader>
              <TableBody>
                {filas.map((n) => (
                  <TableRow key={n.contacto_id}>
                    <TableCell><p className="font-medium">{nombre(n)}</p><p className="text-xs text-muted-foreground">{n.contacto && n.empresa ? n.contacto + " · " : ""}{n.telefono || n.email || ""}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fechaHoraCorta(n.no_asistio_en)}<span className="ml-1 text-xs text-muted-foreground">(hace {n.dias} d)</span></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{n.proxima_llamada ? fechaHoraCorta(n.proxima_llamada) : <span className="text-muted-foreground">Sin fecha</span>}{venc(n) && <Badge className="ml-2 bg-amber-500/15 font-normal text-amber-700 dark:text-amber-400">Toca ya</Badge>}</TableCell>
                    <TableCell className="text-right tabular-nums">{n.intentos}{n.intentos >= 3 && <span className="ml-1 text-xs text-muted-foreground">· valorar cerrar</span>}</TableCell>
                    {admin && <TableCell className="text-xs text-muted-foreground">{(n.asignado_a || "").split("@")[0]}</TableCell>}
                    <TableCell className="text-right"><Button size="sm" className="gap-1" onClick={() => setFicha(n.contacto_id)}><Call className="size-3.5" /> Abrir ficha</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
    </div>
  );
}

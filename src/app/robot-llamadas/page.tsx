"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { DetalleLlamada, ESTADO_BOLNA, Transcripcion, duracion, fechaHora, resultadoDe, type FilaLlamada } from "./compartido";

interface Vivo {
  tabla_lista: boolean; bolna_listo: boolean; dentro_de_horario: boolean; espera_seg: number; ahora: string;
  config: { activo: boolean; modo: "real" | "simulacion"; desde: string; hasta: string; max_dia: number };
  hoy: { llamadas?: number; contestadas?: number; interesados?: number; reuniones?: number; sin_contestar?: number; coste?: number };
  en_curso: (FilaLlamada & { cargo?: string | null; sector?: string | null; ciudad?: string | null; vivo: { estado: string; segundos: number; transcripcion: string } | null })[];
}

export default function RobotEnVivoPage() {
  const [v, setV] = useState<Vivo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recientes, setRecientes] = useState<FilaLlamada[]>([]);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [corrido, setCorrido] = useState(0); // segundos desde la última consulta (para los contadores)
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const x = await apiComercial<Vivo>("robot/vivo");
      setV(x); setError(null); setCorrido(0);
      const r = await apiComercial<{ llamadas: FilaLlamada[] }>("robot/llamadas", { params: { limit: 8 } });
      setRecientes(r.llamadas);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);
  const activa = (v?.en_curso.length ?? 0) > 0;
  useEffect(() => { const t = setInterval(() => void cargar(), activa ? 3000 : 8000); return () => clearInterval(t); }, [cargar, activa]);
  useEffect(() => { const t = setInterval(() => setCorrido((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  async function interruptor(activo: boolean) {
    setGuardando(true);
    try { await apiComercial("robot/config", { metodo: "PUT", cuerpo: { activo } }); toast.success(activo ? "Robot encendido" : "Robot apagado"); await cargar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo cambiar"); }
    finally { setGuardando(false); }
  }

  if (error) return <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>;
  if (!v) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;

  const c = v.config;
  const espera = Math.max(0, v.espera_seg - corrido);
  const estado = !c.activo ? { t: "Apagado", cl: "bg-slate-500/10 text-slate-600 dark:text-slate-300" }
    : !v.dentro_de_horario ? { t: "Fuera de horario", cl: "bg-amber-500/10 text-amber-700 dark:text-amber-400" }
    : c.modo === "real" ? { t: "Llamando de verdad", cl: "bg-green-500/10 text-green-700 dark:text-green-400" } : { t: "Simulación", cl: "bg-sky-500/10 text-sky-700 dark:text-sky-400" };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-tight font-semibold">En vivo</h1>
          <p className="text-sm text-muted-foreground">Lo que está haciendo el robot ahora mismo. Se actualiza solo.</p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-medium", estado.cl)}>{estado.t}</span>
        {c.activo
          ? <Button size="sm" variant="outline" disabled={guardando} onClick={() => void interruptor(false)}>Apagar ya</Button>
          : <Button size="sm" disabled={guardando} onClick={() => void interruptor(true)}>Encender</Button>}
      </div>

      {!v.tabla_lista && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">Falta la tabla del robot en la base de datos.</p>}
      {!v.bolna_listo && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">Bolna no está conectado en el servidor.</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[["Llamadas hoy", `${v.hoy.llamadas ?? 0} / ${c.max_dia}`], ["Contestadas", v.hoy.contestadas ?? 0], ["Sin contestar", v.hoy.sin_contestar ?? 0], ["Interesados", v.hoy.interesados ?? 0], ["Reuniones", v.hoy.reuniones ?? 0], ["Coste hoy", `${(v.hoy.coste ?? 0).toFixed(1)} c`]].map(([t, n]) => (
          <Card key={String(t)}><CardContent className="py-3"><p className="text-xs text-muted-foreground">{t}</p><p className="text-xl font-semibold tabular-nums">{n}</p></CardContent></Card>
        ))}
      </div>

      {activa ? v.en_curso.map((f) => {
        const seg = Math.max(0, Math.round((new Date(v.ahora).getTime() - new Date(f.creada_en).getTime()) / 1000) + corrido);
        const sonando = f.vivo && ["queued", "prepared", "initiated", "ringing"].includes(f.vivo.estado);
        return (
          <Card key={f.id} className="border-green-500/40">
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
                <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-green-500 opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-green-500" /></span>
                {f.modo === "prueba" ? "Llamada de prueba" : f.empresa || "Llamada"}
                <span className="font-normal text-muted-foreground">{f.contacto ? `${f.contacto} · ` : ""}{f.telefono}{f.sector ? ` · ${f.sector}` : ""}{f.ciudad ? ` · ${f.ciudad}` : ""}</span>
                <span className="ml-auto rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-400">{ESTADO_BOLNA[f.vivo?.estado || ""] || "Llamando…"}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{duracion(seg)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-80 overflow-y-auto rounded-lg border bg-background p-3">
                {sonando ? <p className="text-sm text-muted-foreground">Esperando a que contesten…</p> : <Transcripcion texto={f.vivo?.transcripcion || ""} seguir />}
              </div>
            </CardContent>
          </Card>
        );
      }) : (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm font-medium">Sin llamadas ahora mismo</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {!c.activo ? "El robot está apagado." : !v.dentro_de_horario ? `Fuera de horario (llama de ${c.desde} a ${c.hasta}, hora de Madrid).` : espera > 0 ? `Próxima llamada en unos ${espera} s.` : "Buscando el siguiente contacto…"}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Últimas llamadas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {recientes.map((f) => {
              const r = resultadoDe(f.estado, f.resultado);
              return (
                <li key={f.id}>
                  <button type="button" className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted/40" onClick={() => setAbierta(f.id)}>
                    <span className="w-32 shrink-0 text-xs text-muted-foreground">{fechaHora(f.creada_en)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{f.empresa || "(prueba)"}<span className="ml-2 font-normal text-muted-foreground">{f.resumen || ""}</span></span>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", r.c)}>{r.t}</span>
                    <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{duracion(f.duracion_seg)}</span>
                  </button>
                </li>
              );
            })}
            {!recientes.length && <li className="px-4 py-8 text-center text-sm text-muted-foreground">Todavía no hay llamadas.</li>}
          </ul>
        </CardContent>
      </Card>
      <DetalleLlamada id={abierta} onClose={() => setAbierta(null)} />
    </div>
  );
}

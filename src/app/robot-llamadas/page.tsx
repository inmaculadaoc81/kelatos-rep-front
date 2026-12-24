"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { DetalleLlamada, ESTADO_BOLNA, SENT, TEMP, Transcripcion, duracion, fechaHora, resultadoDe, type FilaLlamada } from "./compartido";

interface Vivo {
  tabla_lista: boolean; bolna_listo: boolean; dentro_de_horario: boolean; espera_seg: number; ahora: string;
  config: { activo: boolean; modo: "real" | "simulacion"; desde: string; hasta: string; max_dia: number };
  hoy: { llamadas?: number; contestadas?: number; interesados?: number; reuniones?: number; sin_contestar?: number; coste?: number };
  en_curso: (FilaLlamada & { cargo?: string | null; sector?: string | null; ciudad?: string | null; vivo: { estado: string; segundos: number; transcripcion: string } | null })[];
}

interface Prox { id: string; empresa: string; contacto?: string | null; telefono: string; sector?: string | null; ciudad?: string | null; lista?: string; bloqueo?: string | null; manual?: boolean }
const PASOS = ["Marcando", "Sonando", "En conversación", "Evaluando"];
const pasoDe = (e: string | undefined) => (["queued", "prepared", "scheduled", "initiated"].includes(e || "") ? 0 : e === "ringing" ? 1 : e === "in-progress" ? 2 : e ? 3 : 0);

export default function RobotEnVivoPage() {
  const [prox, setProx] = useState<{ cola: Prox[]; total: number; hoyQuedan: number } | null>(null);
  const [tel, setTel] = useState("");
  const [llamando, setLlamando] = useState(false);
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
      const r = await apiComercial<{ llamadas: FilaLlamada[] }>("robot/llamadas", { params: { limit: 10 } });
      setRecientes(r.llamadas);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);
  const cargarProx = useCallback(async () => {
    try {
      const c = await apiComercial<{ manual: (Prox & { bloqueo: string | null })[]; cola: Prox[]; total_listos: number; quedan_hoy: number }>("robot/cola");
      const manual = c.manual.filter((x) => !x.bloqueo).map((x) => ({ ...x, manual: true }));
      setProx({ cola: [...manual, ...c.cola].slice(0, 5), total: manual.length + c.total_listos, hoyQuedan: c.quedan_hoy });
    } catch { /* la vista principal sigue funcionando sin esto */ }
  }, []);
  useEffect(() => { void cargarProx(); const t = setInterval(() => void cargarProx(), 30000); return () => clearInterval(t); }, [cargarProx]);

  async function probar() {
    const limpio = tel.replace(/[\s().-]/g, "");
    if (!/^\+\d{9,15}$/.test(limpio)) { toast.error("Escribe el teléfono con prefijo, por ejemplo +51953307665"); return; }
    if (!window.confirm(`Se va a llamar DE VERDAD a ${limpio} con el agente de ventas. ¿Seguro?`)) return;
    setLlamando(true);
    try { await apiComercial("robot/prueba", { metodo: "POST", cuerpo: { telefono: limpio } }); toast.success("Llamando…"); await cargar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo llamar"); }
    finally { setLlamando(false); }
  }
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
            <CardContent className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {PASOS.map((p, i) => { const ya = i <= pasoDe(f.vivo?.estado); return <span key={p} className={cn("rounded-full px-2.5 py-0.5", i === pasoDe(f.vivo?.estado) ? "bg-green-500/15 font-semibold text-green-700 dark:text-green-400" : ya ? "bg-muted text-foreground" : "text-muted-foreground")}>{ya && i < pasoDe(f.vivo?.estado) ? "✓ " : ""}{p}</span>; })}
              </div>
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

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Siguientes en llamar {prox ? <span className="font-normal text-muted-foreground">· {prox.total.toLocaleString("es-ES")} listos · quedan {prox.hoyQuedan} hoy</span> : null}</CardTitle></CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y">
              {(prox?.cola ?? []).map((x, i) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                  <span className="w-5 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.empresa}</span><span className="block truncate text-xs text-muted-foreground">{[x.contacto, x.sector, x.ciudad].filter(Boolean).join(" · ")}</span></span>
                  {x.manual && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">prioridad</span>}
                  <span className="text-xs whitespace-nowrap text-muted-foreground">{x.telefono}</span>
                </li>
              ))}
              {prox && !prox.cola.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">Nadie en la cola. Añade contactos en «Cola de llamadas».</li>}
              {!prox && <li className="px-4 py-6"><Skeleton className="h-10 w-full" /></li>}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Llamada de prueba</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">Llama de verdad a un número con el agente actual. No toca ninguna ficha.</p>
            <Input placeholder="+51 953 307 665" value={tel} onChange={(e) => setTel(e.target.value)} />
            <Button className="w-full" disabled={llamando || !tel.trim() || activa} onClick={() => void probar()}>{activa ? "Hay una llamada en curso" : llamando ? "Llamando…" : "Llamar ahora"}</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Últimas llamadas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {recientes.map((f) => {
              const r = resultadoDe(f.estado, f.resultado);
              return (
                <li key={f.id}>
                  <button type="button" className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted/40" onClick={() => setAbierta(f.id)}>
                    <span className="hidden w-28 shrink-0 text-xs text-muted-foreground sm:block">{fechaHora(f.creada_en)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 truncate font-medium">{f.empresa || f.telefono}{f.modo === "prueba" && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">prueba</span>}{f.empresa && <span className="text-xs font-normal text-muted-foreground">{f.telefono}</span>}</span>
                      <span className="block truncate text-xs text-muted-foreground">{f.resumen || ""}</span>
                    </span>
                    {f.temperatura && TEMP[f.temperatura] && <span className={cn("hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-medium md:inline", TEMP[f.temperatura].c)}>{TEMP[f.temperatura].e} {f.puntuacion ?? ""}</span>}
                    {f.sentimiento && SENT[f.sentimiento] && <span className="hidden shrink-0 text-sm md:inline" title={SENT[f.sentimiento].t}>{SENT[f.sentimiento].e}</span>}
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", r.c)}>{r.t}</span>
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

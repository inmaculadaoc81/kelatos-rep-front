"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Config {
  activo: boolean; modo: "real" | "simulacion"; lista_ids: number[]; prefijos: string[]; dias: number[]; desde: string; hasta: string;
  max_dia: number; concurrentes: number; pausa_seg: number; max_intentos: number; reintento_horas: number; agente_id: string; numero_salida: string;
}
interface Lista { id: number; nombre: string; activa: boolean; por_llamar: number; total: number }
interface Fila { id: number; modo: string; estado: string; resultado: string | null; intento: number; telefono: string; duracion_seg: number | null; coste: number | null; resumen: string | null; creada_en: string; empresa: string | null; contacto: string | null }
interface Datos {
  config: Config; tabla_lista: boolean; bolna_listo: boolean; dentro_de_horario: boolean; en_curso: number; listas: Lista[]; recientes: Fila[];
  hoy: { llamadas?: number; contestadas?: number; interesados?: number; reuniones?: number; sin_contestar?: number; coste?: number };
}

const DIAS = [["L", 1], ["M", 2], ["X", 3], ["J", 4], ["V", 5], ["S", 6], ["D", 0]] as const;
const RES: Record<string, { t: string; c: string }> = {
  reunion: { t: "Reunión", c: "bg-violet-500/10 text-violet-700 dark:text-violet-400" },
  interesado: { t: "Interesado", c: "bg-green-500/10 text-green-700 dark:text-green-400" },
  volver_a_llamar: { t: "Volver a llamar", c: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  no_interesa: { t: "No le interesa", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  sin_respuesta: { t: "No contestó", c: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  buzon: { t: "Buzón de voz", c: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  no_es_la_persona: { t: "No es la persona", c: "bg-slate-500/10 text-slate-600" },
  numero_erroneo: { t: "Número erróneo", c: "bg-slate-500/10 text-slate-600" },
  fallida: { t: "Falló", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  simulada: { t: "Simulada", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  sin_clasificar: { t: "Revisar", c: "bg-slate-500/10 text-slate-600" },
};
const hora = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

function Campo({ et, children, ayuda }: { et: string; children: React.ReactNode; ayuda?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{et}</span>
      {children}
      {ayuda && <span>{ayuda}</span>}
    </label>
  );
}

export default function RobotLlamadasPage() {
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [c, setC] = useState<Config | null>(null);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [prueba, setPrueba] = useState("");

  const cargar = useCallback(async (conservar = false) => {
    try {
      const x = await apiComercial<Datos>("robot");
      setD(x); setError(null);
      if (!conservar) { setC(x.config); setSucio(false); }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => { const t = setInterval(() => void cargar(true), 10_000); return () => clearInterval(t); }, [cargar]);

  const cambiar = (p: Partial<Config>) => { setC((x) => (x ? { ...x, ...p } : x)); setSucio(true); };
  async function guardar(extra: Partial<Config> = {}) {
    if (!c) return;
    setGuardando(true);
    try {
      const r = await apiComercial<{ config: Config }>("robot/config", { metodo: "PUT", cuerpo: { ...c, ...extra } });
      setC(r.config); setSucio(false); toast.success("Guardado"); await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo guardar"); }
    finally { setGuardando(false); }
  }
  async function llamadaPrueba() {
    if (!window.confirm(`Se va a llamar de verdad a ${prueba} con el agente de salida. ¿Seguro?`)) return;
    try { await apiComercial("robot/prueba", { metodo: "POST", cuerpo: { telefono: prueba } }); toast.success("Llamando… el resultado aparece abajo"); await cargar(true); }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo llamar"); }
  }

  if (error) return <div className="p-4"><p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p></div>;
  if (!d || !c) return <div className="space-y-3 p-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;

  const real = c.modo === "real";
  const estado = !c.activo ? { t: "Apagado", cl: "bg-slate-500/10 text-slate-600" }
    : !d.dentro_de_horario ? { t: "Encendido · fuera de horario", cl: "bg-amber-500/10 text-amber-700 dark:text-amber-400" }
    : real ? { t: "Llamando de verdad", cl: "bg-green-500/10 text-green-700 dark:text-green-400" } : { t: "Encendido · simulación", cl: "bg-sky-500/10 text-sky-700 dark:text-sky-400" };

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-tight font-semibold">Robot de llamadas</h1>
          <p className="text-sm text-muted-foreground">Llama solo a los contactos de las listas que elijas, de uno en uno y en tu horario. Si no contesta, salta el buzón o no es la persona, lo anota y pasa al siguiente. Si le interesa, agenda reunión.</p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-medium", estado.cl)}>{estado.t}{d.en_curso ? ` · ${d.en_curso} en curso` : ""}</span>
      </div>

      {!d.tabla_lista && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">Falta crear la tabla del robot en la base de datos. Hasta entonces no puede funcionar.</p>}
      {!d.bolna_listo && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">Bolna aún no está conectado (falta la clave o el agente de salida en el servidor): solo funciona la simulación, que no marca ningún número.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[["Llamadas hoy", d.hoy.llamadas ?? 0], ["Contestadas", d.hoy.contestadas ?? 0], ["Sin contestar", d.hoy.sin_contestar ?? 0], ["Interesados", d.hoy.interesados ?? 0], ["Reuniones", d.hoy.reuniones ?? 0]].map(([t, n]) => (
          <Card key={String(t)}><CardContent className="py-3"><p className="text-xs text-muted-foreground">{t}</p><p className="text-2xl font-semibold tabular-nums">{n}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Ajustes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm font-medium"><Switch checked={c.activo} onCheckedChange={(v) => cambiar({ activo: v })} /> Robot encendido</label>
            <label className="flex items-center gap-2 text-sm font-medium"><Switch checked={real} onCheckedChange={(v) => cambiar({ modo: v ? "real" : "simulacion" })} /> Llamar de verdad <span className="text-xs font-normal text-muted-foreground">(apagado = simulación)</span></label>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium">Listas a las que llama ({c.lista_ids.length} elegidas)</p>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
              {d.listas.map((l) => (
                <label key={l.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={c.lista_ids.includes(l.id)} onChange={(e) => cambiar({ lista_ids: e.target.checked ? [...c.lista_ids, l.id] : c.lista_ids.filter((x) => x !== l.id) })} />
                  <span className="min-w-0 flex-1 truncate">{l.nombre}{!l.activa && <span className="ml-1 text-xs text-muted-foreground">(inactiva)</span>}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{l.por_llamar.toLocaleString("es-ES")} por llamar</span>
                </label>
              ))}
              {!d.listas.length && <p className="text-xs text-muted-foreground">No hay listas.</p>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Campo et="Horario (hora de Madrid)">
              <div className="flex items-center gap-1.5"><Input type="time" value={c.desde} onChange={(e) => cambiar({ desde: e.target.value })} /><span>a</span><Input type="time" value={c.hasta} onChange={(e) => cambiar({ hasta: e.target.value })} /></div>
            </Campo>
            <Campo et="Días">
              <div className="flex gap-1">{DIAS.map(([t, n]) => (
                <Button key={t} type="button" size="sm" variant={c.dias.includes(n) ? "default" : "outline"} className="h-8 w-8 px-0" onClick={() => cambiar({ dias: c.dias.includes(n) ? c.dias.filter((x) => x !== n) : [...c.dias, n] })}>{t}</Button>
              ))}</div>
            </Campo>
            <Campo et="Máximo de llamadas al día"><Input type="number" min={1} value={c.max_dia} onChange={(e) => cambiar({ max_dia: Number(e.target.value) })} /></Campo>
            <Campo et="Pausa entre llamadas (segundos)" ayuda="Mínimo entre una llamada y la siguiente"><Input type="number" min={20} value={c.pausa_seg} onChange={(e) => cambiar({ pausa_seg: Number(e.target.value) })} /></Campo>
            <Campo et="Llamadas a la vez"><Input type="number" min={1} max={3} value={c.concurrentes} onChange={(e) => cambiar({ concurrentes: Number(e.target.value) })} /></Campo>
            <Campo et="Intentos por contacto"><Input type="number" min={1} max={10} value={c.max_intentos} onChange={(e) => cambiar({ max_intentos: Number(e.target.value) })} /></Campo>
            <Campo et="Reintentar si no contesta (horas)"><Input type="number" min={1} value={c.reintento_horas} onChange={(e) => cambiar({ reintento_horas: Number(e.target.value) })} /></Campo>
            <Campo et="Solo prefijos (opcional)" ayuda="Ej.: +34, +52. Vacío = todos"><Input value={c.prefijos.join(", ")} onChange={(e) => cambiar({ prefijos: e.target.value.split(/[,\s]+/).filter(Boolean) })} placeholder="+34, +52" /></Campo>
            <Campo et="Agente de Bolna (salida)" ayuda="Vacío = el del servidor"><Input value={c.agente_id} onChange={(e) => cambiar({ agente_id: e.target.value })} placeholder="id del agente" /></Campo>
            <Campo et="Número de salida (opcional)" ayuda="Con +, ej. +34910054012"><Input value={c.numero_salida} onChange={(e) => cambiar({ numero_salida: e.target.value })} placeholder="+34…" /></Campo>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!sucio || guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar cambios"}</Button>
            {sucio && <Button variant="ghost" onClick={() => { setC(d.config); setSucio(false); }}>Descartar</Button>}
            {c.activo && <Button variant="outline" onClick={() => void guardar({ activo: false })}>Apagar ya</Button>}
          </div>
          <p className="text-xs text-muted-foreground">Seguridad: nunca llama a quien pidió no ser llamado, ni a contactos que un agente tocó en los últimos 3 días, ni a más de {c.max_intentos} veces por contacto. Si fallan 3 llamadas seguidas, se apaga solo.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Llamada de prueba</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Input className="w-56" value={prueba} onChange={(e) => setPrueba(e.target.value)} placeholder="+34 600 000 000" />
          <Button variant="outline" disabled={!d.bolna_listo || !prueba.trim()} onClick={() => void llamadaPrueba()}>Llamar a este número</Button>
          <span className="text-xs text-muted-foreground">Llama de verdad con el agente de salida y no toca ninguna ficha. Úsalo con tu propio número.</span>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Últimas llamadas</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2">Cuándo</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Resultado</th><th className="px-3 py-2">Duración</th><th className="px-3 py-2">Resumen</th></tr>
            </thead>
            <tbody>
              {d.recientes.map((f) => {
                const r = f.estado === "en_curso" ? { t: "Llamando…", c: "bg-sky-500/10 text-sky-700" } : RES[f.resultado || ""] || { t: f.resultado || "—", c: "bg-slate-500/10 text-slate-600" };
                return (
                  <tr key={f.id} className="border-b align-top last:border-0">
                    <td className="px-3 py-2 whitespace-nowrap text-xs">{hora(f.creada_en)}<div className="text-muted-foreground">{f.modo === "real" ? `intento ${f.intento}` : f.modo}</div></td>
                    <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{f.empresa || "(prueba)"}</div><div className="truncate text-xs text-muted-foreground">{f.contacto}</div></td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs">{f.telefono}</td>
                    <td className="px-3 py-2"><span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", r.c)}>{r.t}</span></td>
                    <td className="px-3 py-2 text-xs tabular-nums">{f.duracion_seg ? `${f.duracion_seg} s` : "—"}{f.coste ? <div className="text-muted-foreground">{f.coste.toFixed(1)} c</div> : null}</td>
                    <td className="max-w-96 px-3 py-2 text-xs text-muted-foreground">{f.resumen || ""}</td>
                  </tr>
                );
              })}
              {!d.recientes.length && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">Todavía no ha hecho ninguna llamada.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

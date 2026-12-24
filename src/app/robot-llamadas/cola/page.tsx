"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { fechaHora } from "../compartido";

interface Fila { id: string; empresa: string; contacto: string | null; cargo: string | null; telefono: string; sector: string | null; ciudad: string | null; estado: string; intentos: number; lista: string; ultima_llamada: string | null; disponible_desde?: string | null }
interface Cola {
  config: { activo: boolean; modo: string; desde: string; hasta: string; max_dia: number; pausa_seg: number; max_intentos: number; reintento_horas: number };
  modo_real: boolean; dentro_de_horario: boolean; llamadas_hoy: number; quedan_hoy: number; en_curso: number; espera_seg: number;
  total_listos: number; total_espera: number; cola: Fila[]; esperando: Fila[];
}

const faltaPara = (iso: string | null | undefined) => {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "ya";
  const m = Math.round(ms / 60000);
  if (m < 60) return `en ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `en ${h} h` : `en ${Math.round(h / 24)} días`;
};

function Aviso({ c }: { c: Cola }) {
  let texto = "El robot está llamando por turnos."; let tono = "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
  if (!c.config.activo) { texto = "El robot está APAGADO: esta es la lista a la que llamaría cuando se encienda."; tono = "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300"; }
  else if (!c.dentro_de_horario) { texto = `Fuera de horario: llama de ${c.config.desde} a ${c.config.hasta} los días configurados.`; tono = "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"; }
  else if (c.quedan_hoy <= 0) { texto = "Ha llegado al máximo de llamadas de hoy. Sigue mañana."; tono = "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"; }
  else if (c.config.modo !== "real") { texto = "Modo simulación: no se marca ningún número de verdad."; tono = "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300"; }
  return <div className={cn("rounded-xl border px-3 py-2 text-sm", tono)}>{texto}{c.config.activo && c.dentro_de_horario && c.quedan_hoy > 0 && c.total_listos > 0 ? ` Siguiente llamada ${c.en_curso ? "cuando termine la actual" : c.espera_seg > 0 ? `en ${c.espera_seg} s` : "en unos segundos"}.` : ""}</div>;
}

export default function ColaRobotPage() {
  const [d, setD] = useState<Cola | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try { setD(await apiComercial<Cola>("robot/cola")); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); const t = setInterval(() => void cargar(), 15000); return () => clearInterval(t); }, [cargar]);

  if (error) return <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>;
  if (!d) return <Skeleton className="h-64 w-full" />;
  const aprox = (n: number) => { const s = n * Math.max(d.config.pausa_seg, 150) ; const m = Math.round(s / 60); return m < 90 ? `${m} min` : `${(m / 60).toFixed(1)} h`; };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Cola de llamadas</h1>
        <p className="text-sm text-muted-foreground">A quién llamará el robot a continuación y a quién volverá a llamar más tarde. Se actualiza sola cada 15 segundos.</p>
      </div>
      <Aviso c={d} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Listos para llamar", d.total_listos, d.total_listos ? `≈ ${aprox(d.total_listos)} de trabajo` : ""], ["En espera / reintento", d.total_espera, "aún no toca llamarles"], ["Llamadas hoy", `${d.llamadas_hoy} / ${d.config.max_dia}`, `quedan ${d.quedan_hoy}`], ["En curso ahora", d.en_curso, `pausa entre llamadas ${d.config.pausa_seg} s`]].map(([t, v, s]) => (
          <div key={String(t)} className="rounded-xl border bg-card px-3 py-2 shadow-sm"><div className="text-xs text-muted-foreground">{t}</div><div className="text-xl font-semibold tabular-nums">{v}</div><div className="text-xs text-muted-foreground">{s}</div></div>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Siguientes en llamar {d.total_listos > 100 ? `(primeros 100 de ${d.total_listos})` : ""}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Sector · ciudad</th><th className="px-3 py-2">Lista</th><th className="px-3 py-2">Intentos</th></tr></thead>
            <tbody>
              {d.cola.map((x, i) => (
                <tr key={x.id} className="border-b last:border-0">
                  <td className="px-3 py-2 text-xs text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{[x.contacto, x.cargo].filter(Boolean).join(" · ")}</div></td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                  <td className="px-3 py-2 text-xs">{[x.sector, x.ciudad].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-3 py-2 text-xs">{x.lista}</td>
                  <td className="px-3 py-2 text-xs">{x.intentos ? `${x.intentos} (${x.estado === "no_contesta" ? "no contestó" : x.estado})` : "primera vez"}</td>
                </tr>
              ))}
              {!d.cola.length && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">{d.config.activo || d.total_espera ? "No hay nadie listo para llamar ahora mismo." : "No hay contactos listos. Elige las listas en Ajustes."}</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">En espera: se vuelve a llamar más tarde {d.total_espera > 100 ? `(primeros 100 de ${d.total_espera})` : ""}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Última llamada</th><th className="px-3 py-2">Vuelve a la cola</th></tr></thead>
            <tbody>
              {d.esperando.map((x) => (
                <tr key={x.id} className="border-b last:border-0">
                  <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{x.lista}</div></td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                  <td className="px-3 py-2 text-xs">{x.ultima_llamada ? fechaHora(x.ultima_llamada) : "—"}</td>
                  <td className="px-3 py-2 text-xs">{x.disponible_desde ? `${faltaPara(x.disponible_desde)} · ${fechaHora(x.disponible_desde)}` : "—"}</td>
                </tr>
              ))}
              {!d.esperando.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Nadie en espera.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

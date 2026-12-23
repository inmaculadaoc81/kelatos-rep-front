"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../negocio-demo";
import { hoyIso, useAgendaDemo, type Cita } from "../agenda-datos";

const ESTADO = { confirmada: { t: "Confirmada", c: "bg-emerald-500/10 text-emerald-700" }, pendiente: { t: "Pendiente de confirmar", c: "bg-amber-500/10 text-amber-700" }, completada: { t: "Atendida", c: "bg-slate-500/10 text-slate-600" } } as const;
const diaLargo = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** Agenda de citas del negocio de la demo. Las citas que cierra el asistente en el WhatsApp aparecen aquí al momento. */
export default function DemoAgendaPage() {
  const { negocio } = useNegocioDemo();
  const { citas, reiniciar } = useAgendaDemo();
  const [vista, setVista] = useState<"hoy" | "semana">("hoy");
  const hoy = hoyIso();
  const todas = citas(negocio.clave).filter((c) => c.fecha >= hoy).sort((a, b) => (a.fecha + a.hora < b.fecha + b.hora ? -1 : 1));
  const visibles = vista === "hoy" ? todas.filter((c) => c.fecha === hoy) : todas;
  const dias = [...new Set(visibles.map((c) => c.fecha))];
  const deHoy = todas.filter((c) => c.fecha === hoy);
  const nuevas = todas.filter((c) => c.origen === "asistente");
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Agenda de citas</h1>
          <p className="text-sm text-muted-foreground">Las citas que el asistente cierra por WhatsApp se apuntan aquí solas, sin que nadie las teclee.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={vista === "hoy" ? "default" : "outline"} onClick={() => setVista("hoy")}>Hoy</Button>
          <Button size="sm" variant={vista === "semana" ? "default" : "outline"} onClick={() => setVista("semana")}>Próximos días</Button>
          <Button size="sm" variant="outline" onClick={() => { if (window.confirm("Se borran las citas y contactos creados en esta demo. ¿Seguro?")) reiniciar(negocio.clave); }}>Vaciar lo creado en la demo</Button>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 text-center text-sm sm:grid-cols-4">
        {[["Citas de hoy", deHoy.length], ["Confirmadas hoy", deHoy.filter((c) => c.estado === "confirmada").length], ["Pendientes de confirmar", todas.filter((c) => c.estado === "pendiente").length], ["Creadas por el asistente", nuevas.length]].map(([t, n]) => (
          <div key={String(t)} className="rounded-lg border p-3"><p className="text-2xl font-semibold">{n}</p><p className="text-xs text-muted-foreground">{t}</p></div>
        ))}
      </div>
      {dias.length === 0 && <p className="text-sm text-muted-foreground">No hay citas en esta vista.</p>}
      <div className="space-y-5">
        {dias.map((d) => (
          <section key={d}>
            <h2 className="mb-2 text-sm font-semibold capitalize">{d === hoy ? `Hoy · ${diaLargo(d)}` : diaLargo(d)}</h2>
            <div className="overflow-hidden rounded-lg border">
              {visibles.filter((c) => c.fecha === d).map((c: Cita) => (
                <div key={c.id} className={cn("flex flex-wrap items-center gap-3 border-b px-3 py-2.5 text-sm last:border-b-0", c.origen === "asistente" && "bg-emerald-500/5")}>
                  <span className="w-14 font-mono font-semibold tabular-nums">{c.hora}</span>
                  <div className="min-w-0 flex-1"><p className="font-medium">{c.nombre}</p><p className="text-xs text-muted-foreground">{c.servicio}</p></div>
                  {c.origen === "asistente" && <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-medium text-white">Nueva · creada por el asistente{c.creada ? ` a las ${c.creada}` : ""}</span>}
                  <span className={cn("rounded px-2 py-0.5 text-xs", ESTADO[c.estado].c)}>{ESTADO[c.estado].t}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

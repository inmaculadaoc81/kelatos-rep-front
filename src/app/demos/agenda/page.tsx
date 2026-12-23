"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar, Clock, Flash, TickCircle } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../negocio-demo";
import { hoyIso, useAgendaDemo, type Cita } from "../agenda-datos";

const ESTADO = {
  confirmada: { t: "Confirmada", c: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" },
  pendiente: { t: "Pendiente de confirmar", c: "border-amber-500/30 bg-amber-500/10 text-amber-700" },
  completada: { t: "Atendida", c: "border-slate-400/30 bg-slate-500/10 text-slate-600" },
  cancelada: { t: "Cancelada", c: "border-red-500/30 bg-red-500/10 text-red-700" },
} as const;
const HUECOS_DIA = 12;
const diaLargo = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const diaCorto = (iso: string) => { const d = new Date(`${iso}T12:00:00Z`); return { sem: d.toLocaleDateString("es-ES", { weekday: "short", timeZone: "UTC" }).replace(".", ""), num: d.getUTCDate() }; };
const iniciales = (n: string) => n.replace(/[·].*$/, "").trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";
const telefonoDe = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 1000; return `+34 6${String(10 + (h % 89))} ••• ${String(100 + ((h * 7) % 899))}`; };

/** Agenda de citas del negocio de la demo. Las citas que cierra el asistente en el WhatsApp aparecen aquí al momento. */
export default function DemoAgendaPage() {
  const { negocio } = useNegocioDemo();
  const { citas, guardarCita, reiniciar } = useAgendaDemo();
  const hoy = hoyIso();
  const [vista, setVista] = useState<"hoy" | "semana">("hoy");
  const [dia, setDia] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);

  const todas = useMemo(() => citas(negocio.clave).filter((c) => c.fecha >= hoy).sort((a, b) => (a.fecha + a.hora < b.fecha + b.hora ? -1 : 1)), [citas, negocio.clave, hoy]);
  const dias = useMemo(() => [...new Set([hoy, ...todas.map((c) => c.fecha)])].sort().slice(0, 7), [todas, hoy]);
  const deHoy = todas.filter((c) => c.fecha === hoy && c.estado !== "cancelada");
  const nuevas = todas.filter((c) => c.origen === "asistente");
  const diaActivo = vista === "hoy" ? hoy : dia ?? dias[0] ?? hoy;
  const visibles = (vista === "hoy" ? todas.filter((c) => c.fecha === hoy) : dia ? todas.filter((c) => c.fecha === dia) : todas).filter((c) => c.estado !== "cancelada" || c.id === abierta);
  const grupos = [...new Set(visibles.map((c) => c.fecha))];
  const ocupacion = Math.min(100, Math.round((deHoy.length / HUECOS_DIA) * 100));
  const c = todas.find((x) => x.id === abierta) ?? null;
  const cambiar = (x: Cita, estado: Cita["estado"]) => guardarCita({ ...x, estado });

  const kpis = [
    { t: "Citas de hoy", n: deHoy.length, i: Calendar, c: "text-sky-600 bg-sky-500/10" },
    { t: "Confirmadas hoy", n: deHoy.filter((x) => x.estado === "confirmada").length, i: TickCircle, c: "text-emerald-600 bg-emerald-500/10" },
    { t: "Por confirmar", n: todas.filter((x) => x.estado === "pendiente").length, i: Clock, c: "text-amber-600 bg-amber-500/10" },
    { t: "Creadas por el asistente", n: nuevas.length, i: Flash, c: "text-violet-600 bg-violet-500/10" },
  ];
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Agenda de citas</h1>
          <p className="text-sm text-muted-foreground">Las citas que el asistente cierra por WhatsApp se apuntan aquí solas, sin que nadie las teclee.</p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={vista} onValueChange={(v) => { setVista(v as "hoy" | "semana"); setDia(null); }}>
            <TabsList><TabsTrigger value="hoy">Hoy</TabsTrigger><TabsTrigger value="semana">Próximos días</TabsTrigger></TabsList>
          </Tabs>
          <Button size="sm" variant="ghost" onClick={() => { if (window.confirm("Se borran las citas y contactos creados en esta demo. ¿Seguro?")) reiniciar(negocio.clave); }}>Vaciar lo creado</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.t} size="sm">
            <CardContent className="flex items-center gap-3">
              <span className={cn("flex size-10 items-center justify-center rounded-xl", k.c)}><k.i className="size-5" /></span>
              <div><p className="text-2xl font-semibold leading-none">{k.n}</p><p className="mt-1 text-xs text-muted-foreground">{k.t}</p></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card size="sm">
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-sm"><span className="font-medium">Ocupación de hoy</span><span className="text-muted-foreground">{deHoy.length} de {HUECOS_DIA} huecos</span></div>
          <Progress value={ocupacion} />
        </CardContent>
      </Card>

      {vista === "semana" && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => setDia(null)} className={cn("min-w-20 rounded-xl border px-3 py-2 text-center text-xs transition", dia === null ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>
            <span className="block text-sm font-semibold">Todos</span>{todas.length} citas
          </button>
          {dias.map((d) => {
            const k = diaCorto(d); const n = todas.filter((x) => x.fecha === d).length;
            return (
              <button key={d} type="button" onClick={() => setDia(d)} className={cn("min-w-16 rounded-xl border px-3 py-2 text-center text-xs capitalize transition", dia === d ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>
                <span className="block">{d === hoy ? "hoy" : k.sem}</span><span className="block text-lg font-semibold leading-tight">{k.num}</span>{n} citas
              </button>
            );
          })}
        </div>
      )}

      {grupos.length === 0 && <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No hay citas en esta vista.</CardContent></Card>}
      {grupos.map((d) => (
        <Card key={d}>
          <CardHeader>
            <CardTitle className="capitalize">{d === hoy ? `Hoy · ${diaLargo(d)}` : diaLargo(d)}</CardTitle>
            <CardDescription>{visibles.filter((x) => x.fecha === d).length} citas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {visibles.filter((x) => x.fecha === d).map((x) => (
              <button key={x.id} type="button" onClick={() => setAbierta(x.id)}
                className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-primary hover:bg-muted/40", x.origen === "asistente" && "border-emerald-500/50 bg-emerald-500/5 ring-1 ring-emerald-500/30")}>
                <span className="w-14 shrink-0 font-mono text-sm font-semibold tabular-nums">{x.hora}</span>
                <Avatar><AvatarFallback>{iniciales(x.nombre)}</AvatarFallback></Avatar>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{x.nombre}</p><p className="truncate text-xs text-muted-foreground">{x.servicio}</p></div>
                {x.origen === "asistente" && (
                  <Tooltip><TooltipTrigger render={<span />}><Badge className="gap-1 bg-emerald-600 text-white"><Flash className="size-3" /> Nueva · asistente</Badge></TooltipTrigger><TooltipContent>La creó el asistente de WhatsApp{x.creada ? ` a las ${x.creada}` : ""}</TooltipContent></Tooltip>
                )}
                <Badge variant="outline" className={ESTADO[x.estado].c}>{ESTADO[x.estado].t}</Badge>
              </button>
            ))}
          </CardContent>
        </Card>
      ))}
      <p className="sr-only">{diaActivo}</p>

      <Sheet open={!!c} onOpenChange={(o) => { if (!o) setAbierta(null); }}>
        <SheetContent className="w-full sm:max-w-md">
          {c && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <Avatar size="lg"><AvatarFallback>{iniciales(c.nombre)}</AvatarFallback></Avatar>
                  <div><SheetTitle>{c.nombre}</SheetTitle><SheetDescription>{c.servicio}</SheetDescription></div>
                </div>
              </SheetHeader>
              <div className="space-y-4 px-4 text-sm">
                <Badge variant="outline" className={ESTADO[c.estado].c}>{ESTADO[c.estado].t}</Badge>
                <dl className="grid grid-cols-[7rem_1fr] gap-y-2">
                  <dt className="text-muted-foreground">Cuándo</dt><dd className="font-medium capitalize">{diaLargo(c.fecha)} · {c.hora}</dd>
                  <dt className="text-muted-foreground">Teléfono</dt><dd>{telefonoDe(c.id)}</dd>
                  <dt className="text-muted-foreground">Cómo llegó</dt><dd>{c.origen === "asistente" ? `La reservó el asistente por WhatsApp${c.creada ? ` a las ${c.creada}` : ""}` : "Cita ya existente en la agenda"}</dd>
                  <dt className="text-muted-foreground">Recordatorio</dt><dd>{c.estado === "completada" ? "Ya enviado" : "Se enviará por WhatsApp 24 h antes"}</dd>
                </dl>
                <div className="flex flex-wrap gap-2 pt-2">
                  {c.estado === "pendiente" && <Button size="sm" onClick={() => cambiar(c, "confirmada")}>Confirmar cita</Button>}
                  {(c.estado === "confirmada" || c.estado === "pendiente") && <Button size="sm" variant="outline" onClick={() => cambiar(c, "completada")}>Marcar como atendida</Button>}
                  {c.estado !== "cancelada" && c.estado !== "completada" && <Button size="sm" variant="outline" onClick={() => { cambiar(c, "cancelada"); setAbierta(null); }}>Cancelar cita</Button>}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

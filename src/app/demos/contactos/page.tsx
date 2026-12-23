"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Flash, Profile2User, Star1 } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../negocio-demo";
import { useAgendaDemo } from "../agenda-datos";

const INTERES = {
  sin_datos: { t: "Sin datos", c: "border-slate-400/30 bg-slate-500/10 text-slate-600" },
  frio: { t: "Frío", c: "border-sky-500/30 bg-sky-500/10 text-sky-700" },
  tibio: { t: "Tibio", c: "border-amber-500/30 bg-amber-500/10 text-amber-700" },
  caliente: { t: "Caliente 🔥", c: "border-red-500/30 bg-red-500/10 text-red-700" },
} as const;
const iniciales = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";

/** Contactos (CRM) de la demo: cada persona que escribe al WhatsApp queda guardada con su interés, servicio y cita. */
export default function DemoContactosPage() {
  const { negocio } = useNegocioDemo();
  const { leads } = useAgendaDemo();
  const [filtro, setFiltro] = useState<"todos" | "calientes" | "cita">("todos");
  const [abierto, setAbierto] = useState<string | null>(null);
  const todos = leads(negocio.clave);
  const lista = todos.filter((l) => (filtro === "calientes" ? l.ficha.interes === "caliente" : filtro === "cita" ? !!l.cita : true));
  const l = todos.find((x) => x.id === abierto) ?? null;
  const kpis = [
    { t: "Contactos nuevos", n: todos.length, i: Profile2User, c: "text-sky-600 bg-sky-500/10" },
    { t: "Calientes", n: todos.filter((x) => x.ficha.interes === "caliente").length, i: Flash, c: "text-red-600 bg-red-500/10" },
    { t: "Con cita", n: todos.filter((x) => !!x.cita).length, i: Calendar, c: "text-emerald-600 bg-emerald-500/10" },
    { t: "Conversión a cita", n: todos.length ? `${Math.round((todos.filter((x) => !!x.cita).length / todos.length) * 100)} %` : "—", i: Star1, c: "text-violet-600 bg-violet-500/10" },
  ];
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Contactos (CRM)</h1>
        <p className="text-sm text-muted-foreground">Cada persona que escribe a {negocio.nombre} se guarda sola con lo que quiere, su nivel de interés y si ya tiene cita.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.t} size="sm"><CardContent className="flex items-center gap-3">
            <span className={cn("flex size-10 items-center justify-center rounded-xl", k.c)}><k.i className="size-5" /></span>
            <div><p className="text-2xl font-semibold leading-none">{k.n}</p><p className="mt-1 text-xs text-muted-foreground">{k.t}</p></div>
          </CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Conversaciones convertidas en contactos</CardTitle>
          <CardDescription>Se rellena sola mientras el cliente habla con el asistente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
            <TabsList><TabsTrigger value="todos">Todos ({todos.length})</TabsTrigger><TabsTrigger value="calientes">Calientes</TabsTrigger><TabsTrigger value="cita">Con cita</TabsTrigger></TabsList>
          </Tabs>
          {lista.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay contactos. Abre el «Chat en vivo», escribe como si fueras un cliente y aparecerá aquí.</p>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Contacto</TableHead><TableHead>Interés</TableHead><TableHead>Servicio</TableHead><TableHead>Cita</TableHead><TableHead>Siguiente paso</TableHead></TableRow></TableHeader>
              <TableBody>
                {lista.map((x) => (
                  <TableRow key={x.id} className="cursor-pointer" onClick={() => setAbierto(x.id)}>
                    <TableCell><div className="flex items-center gap-2.5"><Avatar><AvatarFallback>{iniciales(x.ficha.nombre || "CN")}</AvatarFallback></Avatar><div><p className="font-medium">{x.ficha.nombre || "Cliente nuevo"}</p><p className="text-xs text-muted-foreground">{x.telefono}</p></div></div></TableCell>
                    <TableCell><Badge variant="outline" className={INTERES[x.ficha.interes].c}>{INTERES[x.ficha.interes].t}</Badge></TableCell>
                    <TableCell className="max-w-[10rem] whitespace-normal text-sm">{x.ficha.servicio || "—"}</TableCell>
                    <TableCell className="text-sm">{x.cita ? <span className="font-medium text-emerald-700">{x.cita}</span> : <span className="text-muted-foreground">Sin cita</span>}</TableCell>
                    <TableCell className="max-w-[14rem] whitespace-normal text-xs text-muted-foreground">{x.ficha.siguiente_paso || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={!!l} onOpenChange={(o) => { if (!o) setAbierto(null); }}>
        <SheetContent className="w-full sm:max-w-md">
          {l && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <Avatar size="lg"><AvatarFallback>{iniciales(l.ficha.nombre || "CN")}</AvatarFallback></Avatar>
                  <div><SheetTitle>{l.ficha.nombre || "Cliente nuevo"}</SheetTitle><SheetDescription>{l.telefono} · WhatsApp</SheetDescription></div>
                </div>
              </SheetHeader>
              <div className="space-y-4 px-4 text-sm">
                <Badge variant="outline" className={INTERES[l.ficha.interes].c}>{INTERES[l.ficha.interes].t}</Badge>
                <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
                  <dt className="text-muted-foreground">Primer mensaje</dt><dd>{l.primerMensaje}</dd>
                  <dt className="text-muted-foreground">Servicio</dt><dd>{l.ficha.servicio || "—"}</dd>
                  <dt className="text-muted-foreground">Por qué le interesa</dt><dd>{l.ficha.motivo_interes || "—"}</dd>
                  <dt className="text-muted-foreground">Cita</dt><dd className={cn(l.cita && "font-medium text-emerald-700")}>{l.cita || "Todavía sin cita"}</dd>
                  <dt className="text-muted-foreground">Datos clave</dt><dd>{l.ficha.datos_clave || "—"}</dd>
                  <dt className="text-muted-foreground">Siguiente paso</dt><dd>{l.ficha.siguiente_paso || "—"}</dd>
                  <dt className="text-muted-foreground">Actualizado</dt><dd>{l.actualizada}</dd>
                </dl>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

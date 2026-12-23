"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Message, Chart, Flash, Calendar, Profile2User } from "@/lib/icons";
import { NEGOCIOS } from "./datos";
import { useNegocioDemo } from "./negocio-demo";

const EMOJI: Record<string, string> = { veterinaria: "🐶", clinica: "💆", inmobiliaria: "🏠", taller: "🔧" };
const DEGRADADO: Record<string, string> = {
  veterinaria: "from-emerald-500/15 to-teal-500/5", clinica: "from-fuchsia-500/15 to-pink-500/5", inmobiliaria: "from-sky-500/15 to-indigo-500/5", taller: "from-amber-500/15 to-orange-500/5",
};
const MAS = [
  { t: "Agenda de citas", d: "Donde caen las citas que cierra el asistente", h: "/demos/agenda", i: Calendar },
  { t: "Contactos (CRM)", d: "Cada cliente guardado con su interés", h: "/demos/contactos", i: Profile2User },
  { t: "Avisos automáticos", d: "Recordatorios que confirman y reprograman", h: "/demos/recordatorios", i: Flash },
  { t: "Bandeja de conversaciones", d: "Todas las conversaciones atendidas", h: "/demos/whatsapp/bandeja", i: Message },
  { t: "Panel de resultados", d: "Tiempo de respuesta, citas y horas ahorradas", h: "/demos/whatsapp/resultados", i: Chart },
];

/** Inicio de las demos: el agente elige el caso del cliente y se abre el WhatsApp con ese negocio. */
export default function DemosIndex() {
  const { elegir } = useNegocioDemo();
  const router = useRouter();
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">¿Qué quiere ver el cliente?</h1>
        <p className="text-sm text-muted-foreground">Elige su tipo de negocio. Se abre un WhatsApp de ejemplo donde el cliente escribe y el asistente le contesta solo, con IA real; la cita aparece en la agenda. Todo son datos inventados.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {NEGOCIOS.map((n) => (
          <button key={n.clave} type="button" onClick={() => { elegir(n.clave); router.push("/demos/whatsapp/chat-en-vivo"); }} className="group text-left">
            <Card className={`h-full bg-gradient-to-br ${DEGRADADO[n.clave] ?? ""} transition group-hover:-translate-y-0.5 group-hover:shadow-md group-hover:ring-primary`}>
              <CardHeader>
                <span className="text-4xl">{EMOJI[n.clave] ?? "💬"}</span>
                <CardTitle className="pt-2 group-hover:text-primary">{n.sector}</CardTitle>
                <CardDescription>{n.nombre}</CardDescription>
              </CardHeader>
              <CardContent><Badge variant="secondary" className="gap-1"><Flash className="size-3" /> WhatsApp en vivo</Badge></CardContent>
            </Card>
          </button>
        ))}
      </div>
      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">También se puede enseñar</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MAS.map((m) => (
            <Link key={m.h} href={m.h}>
              <Card size="sm" className="h-full transition hover:ring-primary">
                <CardContent className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><m.i className="size-5" /></span>
                  <div><p className="text-sm font-medium">{m.t}</p><p className="text-xs text-muted-foreground">{m.d}</p></div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

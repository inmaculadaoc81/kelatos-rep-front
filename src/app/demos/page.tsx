"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Message, Chart, Flash } from "@/lib/icons";
import { NEGOCIOS } from "./datos";
import { useNegocioDemo } from "./negocio-demo";

const EMOJI: Record<string, string> = { veterinaria: "🐶", clinica: "💆", inmobiliaria: "🏠", taller: "🔧" };

/** Inicio de las demos: el agente elige el caso del cliente y se abre el WhatsApp con ese negocio. */
export default function DemosIndex() {
  const { elegir } = useNegocioDemo();
  const router = useRouter();
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-xl font-semibold">¿Qué quiere ver el cliente?</h1>
      <p className="mb-5 text-sm text-muted-foreground">Elige el tipo de negocio. Se abre un WhatsApp de ejemplo donde el cliente puede escribir y el asistente le contesta solo, con IA real. Todo son datos inventados.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NEGOCIOS.map((n) => (
          <button key={n.clave} type="button" onClick={() => { elegir(n.clave); router.push("/demos/whatsapp/chat-en-vivo"); }}
            className="group rounded-xl border bg-card p-4 text-left shadow-sm transition hover:border-primary hover:shadow-md">
            <span className="text-3xl">{EMOJI[n.clave] ?? "💬"}</span>
            <p className="mt-2 font-semibold group-hover:text-primary">{n.sector}</p>
            <p className="text-xs text-muted-foreground">{n.nombre}</p>
            <p className="mt-2 flex items-center gap-1 text-xs text-primary"><Flash className="size-3.5" /> Abrir WhatsApp en vivo</p>
          </button>
        ))}
      </div>
      <h2 className="mb-2 mt-8 text-sm font-semibold">Más para enseñar</h2>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/demos/whatsapp/bandeja" className="flex items-center gap-2 rounded-lg border px-3 py-2 hover:border-primary"><Message className="size-4" /> Bandeja de conversaciones</Link>
        <Link href="/demos/recordatorios" className="flex items-center gap-2 rounded-lg border px-3 py-2 hover:border-primary"><Flash className="size-4" /> Recordatorios automáticos de citas</Link>
        <Link href="/demos/whatsapp/resultados" className="flex items-center gap-2 rounded-lg border px-3 py-2 hover:border-primary"><Chart className="size-4" /> Panel de resultados</Link>
      </div>
    </div>
  );
}

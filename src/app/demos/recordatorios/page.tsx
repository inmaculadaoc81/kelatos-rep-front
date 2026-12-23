"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Cpu, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../negocio-demo";

type Linea = { de: "bot" | "cliente"; texto: string };
type Caso = { nombre: string; detalle: string; cuando: string; resultado: "confirmada" | "reprogramada" | "sin_respuesta"; chat: Linea[]; log: string[] };

// Casos inventados por tipo de negocio: el sistema revisa la agenda, avisa a cada cliente y gestiona lo que contesta (o no).
const CASOS: Record<string, Caso[]> = {
  veterinaria: [
    { nombre: "Lucía Marín", detalle: "Toby · refuerzo de vacunas", cuando: "mañana 18:30", resultado: "confirmada",
      chat: [{ de: "bot", texto: "Hola Lucía 🐶 Mañana a las 18:30 tenéis cita en Huellas para el refuerzo de vacunas de Toby. ¿Confirmas?" }, { de: "cliente", texto: "Sí, allí estaremos" }, { de: "bot", texto: "Perfecto ✅ Os esperamos. Recuerda traer su cartilla." }],
      log: ["Cita de mañana localizada en la agenda", "Recordatorio enviado por WhatsApp", "Respuesta del cliente: confirma", "Cita marcada como confirmada"] },
    { nombre: "Pablo Ríos", detalle: "Mía · desparasitación", cuando: "mañana 10:00", resultado: "reprogramada",
      chat: [{ de: "bot", texto: "Hola Pablo 🐱 Mañana a las 10:00 toca la desparasitación de Mía. ¿Confirmas?" }, { de: "cliente", texto: "Mañana no puedo, ¿puede ser el viernes por la tarde?" }, { de: "bot", texto: "Claro. Tengo el viernes a las 17:30 libre. ¿Te lo reservo?" }, { de: "cliente", texto: "Sí, perfecto" }, { de: "bot", texto: "Hecho ✅ Viernes 17:30. Ya he liberado el hueco de mañana." }],
      log: ["Recordatorio enviado por WhatsApp", "Respuesta del cliente: quiere cambiar de día", "Hueco libre comprobado: viernes 17:30", "Cita movida y hueco anterior liberado en la agenda"] },
    { nombre: "Marta Gil", detalle: "Rocky · revisión anual", cuando: "mañana 12:15", resultado: "sin_respuesta",
      chat: [{ de: "bot", texto: "Hola Marta 🐾 Mañana a las 12:15 tenéis la revisión anual de Rocky. ¿Confirmas?" }, { de: "bot", texto: "Te escribo de nuevo por si se te pasó el mensaje. ¿Confirmamos la cita de mañana a las 12:15?" }],
      log: ["Recordatorio enviado por WhatsApp", "Sin respuesta tras 3 horas: segundo aviso", "Sigue sin respuesta: se avisa a recepción para llamar"] },
  ],
  clinica: [
    { nombre: "Marta López", detalle: "Valoración depilación láser", cuando: "mañana 17:30", resultado: "confirmada",
      chat: [{ de: "bot", texto: "Hola Marta 💆 Mañana a las 17:30 tienes tu valoración en Clínica Aura. ¿Confirmas?" }, { de: "cliente", texto: "Confirmo, gracias" }, { de: "bot", texto: "Perfecto ✅ Te esperamos. Si necesitas cambiarla, avísame con 24 h." }],
      log: ["Cita de mañana localizada", "Recordatorio enviado por WhatsApp", "Respuesta: confirma", "Cita confirmada"] },
    { nombre: "Paula Martín", detalle: "Limpieza facial", cuando: "mañana 10:00", resultado: "reprogramada",
      chat: [{ de: "bot", texto: "Hola Paula ✨ Mañana a las 10:00 tienes tu limpieza facial. ¿Confirmas?" }, { de: "cliente", texto: "Se me complica, ¿la paso al jueves?" }, { de: "bot", texto: "Sin problema. El jueves tengo a las 11:00 o a las 16:00. ¿Cuál te va mejor?" }, { de: "cliente", texto: "A las 16:00" }, { de: "bot", texto: "Hecho ✅ Jueves 16:00." }],
      log: ["Recordatorio enviado", "Respuesta: pide otro día", "Huecos libres comprobados", "Cita movida al jueves 16:00"] },
    { nombre: "Lucía Fernández", detalle: "Bótox · revisión", cuando: "mañana 12:30", resultado: "sin_respuesta",
      chat: [{ de: "bot", texto: "Hola Lucía 💫 Mañana a las 12:30 tienes tu revisión. ¿Confirmas?" }, { de: "bot", texto: "Un recordatorio más por si se te pasó. ¿Te esperamos mañana a las 12:30?" }],
      log: ["Recordatorio enviado", "Sin respuesta: segundo aviso", "Se avisa a recepción para llamar"] },
  ],
  inmobiliaria: [
    { nombre: "Isabel Soto", detalle: "Visita · piso calle Sol", cuando: "mañana 18:00", resultado: "confirmada",
      chat: [{ de: "bot", texto: "Hola Isabel 🏠 Mañana a las 18:00 tienes la visita del piso de calle Sol con Carlos. ¿Confirmas?" }, { de: "cliente", texto: "Confirmado" }, { de: "bot", texto: "Genial ✅ Carlos te esperará en el portal. Te dejo la ubicación." }],
      log: ["Visita de mañana localizada", "Recordatorio enviado", "Respuesta: confirma", "Ubicación enviada y agente avisado"] },
    { nombre: "Raúl Pérez", detalle: "Visita · ático Chamberí", cuando: "mañana 11:00", resultado: "reprogramada",
      chat: [{ de: "bot", texto: "Hola Raúl 🏠 Mañana a las 11:00 tienes la visita del ático de Chamberí. ¿Confirmas?" }, { de: "cliente", texto: "¿Se puede por la tarde?" }, { de: "bot", texto: "Claro, a las 17:00 el agente está libre. ¿Te va bien?" }, { de: "cliente", texto: "Sí" }, { de: "bot", texto: "Hecho ✅ Mañana 17:00." }],
      log: ["Recordatorio enviado", "Respuesta: pide otra hora", "Agenda del agente consultada", "Visita movida a las 17:00"] },
    { nombre: "Ana Ruiz", detalle: "Visita · estudio Malasaña", cuando: "mañana 13:00", resultado: "sin_respuesta",
      chat: [{ de: "bot", texto: "Hola Ana 🏠 Mañana a las 13:00 tienes la visita del estudio de Malasaña. ¿Confirmas?" }, { de: "bot", texto: "Te escribo otra vez por si se te pasó. ¿Confirmamos la visita de mañana a las 13:00?" }],
      log: ["Recordatorio enviado", "Sin respuesta: segundo aviso", "Se avisa al agente para llamar"] },
  ],
  taller: [
    { nombre: "Elena Vidal", detalle: "Recogida de portátil", cuando: "mañana mañana", resultado: "confirmada",
      chat: [{ de: "bot", texto: "Hola Elena 🔧 Mañana por la mañana pasamos a recoger tu portátil en Calle Mayor 12. ¿Confirmas?" }, { de: "cliente", texto: "Sí, estaré en casa" }, { de: "bot", texto: "Perfecto ✅ Te avisamos cuando estemos de camino." }],
      log: ["Recogida de mañana localizada en la ruta", "Aviso enviado", "Respuesta: confirma", "Ruta marcada como confirmada"] },
    { nombre: "Diego Herrera", detalle: "Entrega de equipo reparado", cuando: "mañana 18:00", resultado: "reprogramada",
      chat: [{ de: "bot", texto: "Hola Diego 🔧 Tu portátil está reparado. Mañana a las 18:00 te lo llevamos. ¿Confirmas?" }, { de: "cliente", texto: "Mejor pasado mañana por la mañana" }, { de: "bot", texto: "Sin problema. Pasado mañana por la mañana entre 10 y 12. ¿Te va bien?" }, { de: "cliente", texto: "Sí" }, { de: "bot", texto: "Hecho ✅" }],
      log: ["Aviso enviado", "Respuesta: pide otro día", "Entrega movida en la ruta"] },
    { nombre: "Marcos Gil", detalle: "Presupuesto pendiente", cuando: "hace 3 días", resultado: "sin_respuesta",
      chat: [{ de: "bot", texto: "Hola Marcos 🔧 Te recordamos que tu presupuesto sigue pendiente de respuesta. ¿Quieres que lo preparemos?" }, { de: "bot", texto: "Última nota: el presupuesto caduca en 2 días. Responde «ACEPTO» para seguir adelante." }],
      log: ["Presupuesto sin respuesta detectado", "Segundo aviso enviado", "Se avisa al técnico"] },
  ],
};

const COLOR = { confirmada: "bg-emerald-500/10 text-emerald-700", reprogramada: "bg-sky-500/10 text-sky-700", sin_respuesta: "bg-amber-500/10 text-amber-700" } as const;
const TEXTO = { confirmada: "Confirmada", reprogramada: "Reprogramada", sin_respuesta: "Sin respuesta → llama el equipo" } as const;
const hora = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Recordatorios automáticos de citas: el sistema avisa a cada cliente, gestiona lo que contesta y llama a quien no responde. Todo inventado. */
export default function DemoRecordatoriosPage() {
  const { negocio } = useNegocioDemo();
  const casos = CASOS[negocio.clave] ?? CASOS.taller;
  const [sel, setSel] = useState(0);
  const [chat, setChat] = useState<(Linea & { hora: string })[]>([]);
  const [escribiendo, setEscribiendo] = useState(false);
  const [eventos, setEventos] = useState<{ texto: string; hora: string }[]>([]);
  const [hechos, setHechos] = useState<Record<number, Caso["resultado"]>>({});
  const [ocupado, setOcupado] = useState(false);
  const cancelar = useRef(0);
  const fin = useRef<HTMLDivElement>(null);

  const reiniciar = useCallback(() => {
    cancelar.current += 1;
    setChat([]); setEventos([]); setHechos({}); setEscribiendo(false); setOcupado(false); setSel(0);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reiniciar(); }, [negocio, reiniciar]);
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [chat, escribiendo]);

  async function lanzar(i: number) {
    if (ocupado) return;
    const id = ++cancelar.current;
    const c = casos[i];
    setSel(i); setChat([]); setOcupado(true);
    setEventos((e) => [...e, { texto: `Revisa la agenda: ${c.nombre} · ${c.detalle} (${c.cuando})`, hora: hora() }]);
    for (let k = 0; k < c.chat.length; k++) {
      const l = c.chat[k];
      if (l.de === "bot") { setEscribiendo(true); await espera(900); if (id !== cancelar.current) return; setEscribiendo(false); }
      else { await espera(1100); if (id !== cancelar.current) return; }
      setChat((x) => [...x, { ...l, hora: hora() }]);
      const paso = c.log[Math.min(k, c.log.length - 1)];
      if (paso) setEventos((e) => [...e, { texto: paso, hora: hora() }]);
      await espera(500); if (id !== cancelar.current) return;
    }
    for (const p of c.log.slice(c.chat.length)) { await espera(500); if (id !== cancelar.current) return; setEventos((e) => [...e, { texto: p, hora: hora() }]); }
    setHechos((h) => ({ ...h, [i]: c.resultado }));
    setOcupado(false);
  }
  async function todos() {
    for (let i = 0; i < casos.length; i++) { await lanzar(i); await espera(300); }
  }
  const n = Object.values(hechos);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Recordatorios automáticos de citas</h1>
          <p className="text-sm text-muted-foreground">Cada día el sistema revisa la agenda de {negocio.nombre}, avisa a los clientes por WhatsApp, atiende lo que contestan y avisa al equipo si alguien no responde.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={reiniciar}><Refresh2 className="size-4" /> Reiniciar</Button>
          <Button size="sm" disabled={ocupado} onClick={() => void todos()}>Enviar los avisos de mañana</Button>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-3 gap-3 text-center text-sm">
        {(["confirmada", "reprogramada", "sin_respuesta"] as const).map((k) => (
          <div key={k} className="rounded-lg border p-3"><p className="text-2xl font-semibold">{n.filter((x) => x === k).length}</p><p className="text-xs text-muted-foreground">{k === "confirmada" ? "Confirmadas" : k === "reprogramada" ? "Reprogramadas solas" : "Sin respuesta (llama el equipo)"}</p></div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,24rem)_1fr]">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Agenda de mañana</p>
          {casos.map((c, i) => (
            <button key={c.nombre} type="button" disabled={ocupado} onClick={() => void lanzar(i)} className={cn("w-full rounded-lg border p-3 text-left text-sm transition hover:border-primary", sel === i && "border-primary bg-primary/5")}>
              <p className="font-medium">{c.nombre}</p>
              <p className="text-xs text-muted-foreground">{c.detalle} · {c.cuando}</p>
              {hechos[i] && <span className={cn("mt-1 inline-block rounded px-1.5 py-0.5 text-[11px]", COLOR[hechos[i]])}>{TEXTO[hechos[i]]}</span>}
            </button>
          ))}
        </div>
        <div className="mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border-4 border-neutral-800 bg-[#efeae2] shadow-xl">
          <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">{negocio.logoIniciales}</span>
            <div><p className="text-sm font-semibold">{negocio.nombre}</p><p className="text-[11px] text-white/80">{escribiendo ? "escribiendo…" : "en línea"}</p></div>
          </div>
          <div className="h-[26rem] space-y-2 overflow-y-auto px-3 py-3">
            {chat.length === 0 && <p className="mt-16 text-center text-xs text-neutral-500">Pulsa un cliente de la agenda o «Enviar los avisos de mañana»</p>}
            {chat.map((l, i) => (
              <div key={i} className={cn("flex", l.de === "cliente" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[82%] rounded-xl px-3 py-1.5 text-sm text-neutral-900 shadow-sm", l.de === "cliente" ? "rounded-tr-sm bg-[#d9fdd3]" : "rounded-tl-sm bg-white")}>
                  <p className="break-words whitespace-pre-wrap">{l.texto}</p>
                  <p className="mt-0.5 text-right text-[10px] text-neutral-500">{l.hora}</p>
                </div>
              </div>
            ))}
            {escribiendo && <div className="flex justify-start"><div className="rounded-xl rounded-tl-sm bg-white px-3 py-2 text-sm text-neutral-500 shadow-sm">· · ·</div></div>}
            <div ref={fin} />
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Cpu className="size-4" /> Lo que hace el sistema</p>
          {eventos.length === 0 && <p className="text-xs text-muted-foreground">Todavía no ha pasado nada.</p>}
          <ol className="space-y-1.5">
            {eventos.map((e, i) => (
              <li key={i} className="flex items-start gap-2 rounded-md border bg-muted/30 px-3 py-1.5 text-xs">
                <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-emerald-500" /><span className="flex-1">{e.texto}</span><span className="shrink-0 text-muted-foreground tabular-nums">{e.hora}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

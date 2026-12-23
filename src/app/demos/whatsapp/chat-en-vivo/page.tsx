"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Cpu, Flash, Refresh2, Send2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../../negocio-demo";
import { FICHA_VACIA, hoyIso, useAgendaDemo, type FichaCrm } from "../../agenda-datos";

type Burbuja = { de: "cliente" | "bot"; texto: string; hora: string; leido?: boolean };
type Evento = { texto: string; hora: string };
type Tiempos = { primerMensaje?: string; primeraRespuestaSeg?: number; citaHora?: string; actualizada?: string };
const INTERES = { sin_datos: { t: "Sin datos", c: "bg-slate-500/10 text-slate-600" }, frio: { t: "Frío", c: "bg-sky-500/10 text-sky-700" }, tibio: { t: "Tibio", c: "bg-amber-500/10 text-amber-700" }, caliente: { t: "Caliente 🔥", c: "bg-red-500/10 text-red-700" } } as const;

const hora = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const quitarTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Chat en vivo SIMULADO: un cliente inventado escribe (guion o texto libre) y el asistente contesta mientras se ve qué hace el sistema. */
export default function DemoChatEnVivoPage() {
  const { negocio } = useNegocioDemo();
  const [burbujas, setBurbujas] = useState<Burbuja[]>([]);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [paso, setPaso] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [auto, setAuto] = useState(false);
  const { citas: citasDe, guardarCita, guardarLead } = useAgendaDemo();
  const convId = useRef("conv-inicial");
  const telefono = useRef("");
  const [ficha, setFicha] = useState<FichaCrm>(FICHA_VACIA);
  const [tiempos, setTiempos] = useState<Tiempos>({});
  const [ia, setIa] = useState(true); // IA real: el texto libre lo contesta la IA con los datos del negocio (si falla, vuelve al guion)
  const cancelar = useRef(0);
  const finChat = useRef<HTMLDivElement>(null);

  const reiniciar = useCallback(() => {
    cancelar.current += 1;
    convId.current = `conv-${Date.now()}`; telefono.current = `+34 6${Math.floor(10 + Math.random() * 89)} ••• ${Math.floor(100 + Math.random() * 899)}`;
    setBurbujas([]); setEventos([]); setFicha(FICHA_VACIA); setTiempos({}); setEscribiendo(false); setTexto(""); setPaso(0); setOcupado(false); setAuto(false);
  }, []);
  // Al cambiar de negocio se vuelve a empezar la conversación.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reiniciar(); }, [negocio, reiniciar]);
  useEffect(() => { finChat.current?.scrollIntoView({ block: "end" }); }, [burbujas, escribiendo]);

  /** El cliente dice algo y el asistente responde, registrando los pasos internos uno a uno. */
  const turno = useCallback(async (cliente: string, respuesta: string, log: string[]) => {
    const id = cancelar.current;
    setOcupado(true);
    setBurbujas((b) => [...b, { de: "cliente", texto: cliente, hora: hora() }]);
    for (const paso of log) {
      await espera(650);
      if (id !== cancelar.current) return;
      setEventos((e) => [...e, { texto: paso, hora: hora() }]);
    }
    setEscribiendo(true);
    await espera(900);
    if (id !== cancelar.current) return;
    setEscribiendo(false);
    setBurbujas((b) => [...b.map((x) => ({ ...x, leido: true })), { de: "bot", texto: respuesta, hora: hora() }]);
    setEventos((e) => [...e, { texto: "Respuesta enviada al cliente", hora: hora() }]);
    setOcupado(false);
  }, []);

  const siguiente = useCallback(async () => {
    if (ocupado || paso >= negocio.guion.length) return;
    const p = negocio.guion[paso];
    setPaso((n) => n + 1);
    const t0 = Date.now();
    setTiempos((x) => (x.primerMensaje ? x : { ...x, primerMensaje: hora() }));
    await turno(p.cliente, p.bot, p.log);
    const ultimo = paso + 1 >= negocio.guion.length;
    setTiempos((x) => ({ ...x, primeraRespuestaSeg: x.primeraRespuestaSeg ?? Math.max(1, Math.round((Date.now() - t0) / 1000)), citaHora: x.citaHora ?? (ultimo ? hora() : undefined), actualizada: hora() }));
    setFicha((f) => ({ ...f, servicio: f.servicio || negocio.sector, interes: ultimo ? "caliente" : "tibio", motivo_interes: ultimo ? "Ha aceptado y cerrado el siguiente paso" : "Pregunta y da datos para avanzar",
      cita: ultimo ? "Cerrada en la conversación (ver el último mensaje)" : "", siguiente_paso: ultimo ? "Recordatorio automático antes de la cita" : "Seguir la conversación hasta cerrar" }));
  }, [ocupado, paso, negocio, turno]);

  // Modo automático: encadena el guion completo (útil para grabar el vídeo).
  useEffect(() => {
    if (!auto || ocupado) return;
    if (paso >= negocio.guion.length) { // eslint-disable-next-line react-hooks/set-state-in-effect
      setAuto(false); return;
    }
    const t = setTimeout(() => { void siguiente(); }, paso === 0 ? 400 : 1400);
    return () => clearTimeout(t);
  }, [auto, ocupado, paso, negocio, siguiente]);

  const enviarLibre = async () => {
    const t = texto.trim();
    if (!t || ocupado) return;
    setTexto("");
    if (ia) {
      const id = cancelar.current;
      setOcupado(true);
      const previas = burbujas.map((b) => ({ rol: b.de, texto: b.texto }));
      const t0 = Date.now();
      setTiempos((x) => (x.primerMensaje ? x : { ...x, primerMensaje: hora() }));
      setBurbujas((b) => [...b, { de: "cliente", texto: t, hora: hora() }]);
      setEventos((e) => [...e, { texto: "Mensaje recibido por WhatsApp", hora: hora() }]);
      setEscribiendo(true);
      try {
        const res = await fetch("/api/demos/chat", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
          body: JSON.stringify({ ficha: negocio.ficha, nombre: negocio.nombre, botNombre: negocio.botNombre, mensajes: [...previas, { rol: "cliente", texto: t }], fichaPrevia: ficha, ocupados: citasDe(negocio.clave).filter((c) => c.fecha >= hoyIso()).map((c) => `${c.fecha} ${c.hora}`) }) });
        const d = (await res.json().catch(() => ({}))) as { ok?: boolean; respuesta?: string; pasos?: string[]; ficha?: FichaCrm | null };
        if (id !== cancelar.current) return;
        if (!res.ok || !d.ok || !d.respuesta) throw new Error("sin IA");
        for (const p of d.pasos ?? []) {
          await espera(550);
          if (id !== cancelar.current) return;
          setEventos((e) => [...e, { texto: p, hora: hora() }]);
        }
        await espera(Math.min(2200, 500 + d.respuesta.length * 18)); // «escribiendo…» proporcional a lo que contesta
        if (id !== cancelar.current) return;
        setEscribiendo(false);
        if (d.ficha) {
          const nueva = d.ficha;
          setFicha(nueva);
          setTiempos((x) => ({ ...x, primeraRespuestaSeg: x.primeraRespuestaSeg ?? Math.round((Date.now() - t0) / 1000), citaHora: x.citaHora ?? (nueva.cita ? hora() : undefined), actualizada: hora() }));
          guardarLead({ id: convId.current, negocio: negocio.clave, telefono: telefono.current, ficha: nueva, primerMensaje: tiempos.primerMensaje ?? hora(), actualizada: hora(), cita: nueva.cita || undefined });
          if (nueva.cita_fecha && /^\d{4}-\d{2}-\d{2}$/.test(nueva.cita_fecha) && /^\d{2}:\d{2}$/.test(nueva.cita_hora ?? "") && nueva.cita_fecha >= hoyIso()) {
            const nueva_ = !ficha.cita_fecha;
            guardarCita({ id: convId.current, negocio: negocio.clave, fecha: nueva.cita_fecha, hora: nueva.cita_hora!, nombre: nueva.nombre || "Cliente nuevo (WhatsApp)", servicio: nueva.cita_servicio || nueva.servicio || "Cita", estado: "confirmada", origen: "asistente", creada: hora().slice(0, 5) });
            setEventos((e) => [...e, { texto: nueva_ ? `Cita creada en la agenda: ${nueva.cita_fecha} a las ${nueva.cita_hora}` : `Cita actualizada en la agenda: ${nueva.cita_fecha} a las ${nueva.cita_hora}`, hora: hora() }]);
          }
        }
        setBurbujas((b) => [...b.map((x) => ({ ...x, leido: true })), { de: "bot", texto: d.respuesta!, hora: hora() }]);
        setEventos((e) => [...e, { texto: "Respuesta enviada al cliente", hora: hora() }]);
        setOcupado(false);
        return;
      } catch {
        if (id !== cancelar.current) return;
        // Sin IA (sin conexión o fallo): contesta con las reglas del negocio para que la reunión no se pare.
        setEscribiendo(false);
        setBurbujas((b) => b.slice(0, -1)); setEventos((e) => e.slice(0, -1)); setOcupado(false);
      }
    }
    const q = quitarTildes(t);
    const r = negocio.respuestas.find((x) => x.claves.some((c) => q.includes(quitarTildes(c))));
    await turno(t, r ? r.texto : negocio.fallback, r ? r.log : ["Intención no reconocida", "Conversación pasada al equipo", "Aviso enviado al responsable"]);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold"><Flash className="size-5" /> Chat en vivo</h1>
          <p className="text-sm text-muted-foreground">Escribe como cliente de {negocio.nombre}: {negocio.botNombre} te atiende solo, apunta la cita en la Agenda y guarda el contacto en el CRM. A la derecha, lo que hace el sistema por detrás.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={ia ? "default" : "outline"} size="sm" className="gap-1.5" onClick={() => setIa((v) => !v)} title="Con IA real, el bot contesta de verdad lo que escriba el cliente">{ia ? "IA real: activada" : "IA real: apagada"}</Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={reiniciar}><Refresh2 className="size-4" /> Reiniciar</Button>

        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_1fr]">
        {/* Móvil simulado */}
        <div className="mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border-4 border-neutral-800 bg-[#efeae2] shadow-xl">
          <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">{negocio.logoIniciales}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{negocio.nombre}</p>
              <p className="text-[11px] text-white/80">{escribiendo ? "escribiendo…" : "en línea"}</p>
            </div>
          </div>
          <div className="h-[28rem] space-y-2 overflow-y-auto px-3 py-3">
            {burbujas.length > 0 && <div className="flex justify-center"><span className="rounded-md bg-[#e1f2fb] px-2.5 py-1 text-[11px] text-neutral-600 shadow-sm">HOY</span></div>}
            {burbujas.length === 0 && <p className="mt-16 text-center text-xs text-neutral-500">Escribe como si fueras un cliente del negocio</p>}
            {burbujas.map((b, i) => (
              <div key={i} className={cn("flex", b.de === "cliente" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[82%] rounded-xl px-3 py-1.5 text-sm text-neutral-900 shadow-sm", b.de === "cliente" ? "rounded-tr-sm bg-[#d9fdd3]" : "rounded-tl-sm bg-white")}>
                  <p className="break-words whitespace-pre-wrap">{b.texto}</p>
                  <p className="mt-0.5 text-right text-[10px] text-neutral-500">{b.hora.slice(0, 5)}{b.de === "cliente" && <span className={cn("ml-1 font-bold tracking-[-0.2em]", b.leido ? "text-sky-500" : "text-neutral-400")}>✓✓</span>}</p>
                </div>
              </div>
            ))}
            {escribiendo && <div className="flex justify-start"><div className="rounded-xl rounded-tl-sm bg-white px-3 py-2 text-sm text-neutral-500 shadow-sm">· · ·</div></div>}
            <div ref={finChat} />
          </div>
          <div className="flex items-center gap-2 bg-[#f0f0f0] px-3 py-2">
            <Input className="h-9 rounded-full border-0 bg-white" placeholder={ocupado ? "Atendiendo…" : "Escribe como si fueras el cliente…"} autoFocus value={texto} disabled={ocupado}
              onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void enviarLibre(); }} />
            <Button size="icon" className="size-9 shrink-0 rounded-full bg-[#075e54] hover:bg-[#054c44]" disabled={!texto.trim() || ocupado} onClick={() => void enviarLibre()} aria-label="Enviar"><Send2 className="size-4" /></Button>
          </div>
        </div>

        {/* Qué hace el sistema */}
        <div>
          <div className="mb-4 rounded-lg border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Ficha del contacto en el CRM</p>
              <Badge variant="outline" className={cn("border-transparent", INTERES[ficha.interes].c)}>{INTERES[ficha.interes].t}</Badge>
            </div>
            <Progress value={{ sin_datos: 0, frio: 25, tibio: 60, caliente: 100 }[ficha.interes]} className="mb-3" />
            {ficha.interes === "sin_datos" && !tiempos.primerMensaje ? <p className="text-xs text-muted-foreground">Se rellena sola a medida que el cliente escribe: quién es, qué quiere, si está interesado y cuándo queda.</p> : (
              <dl className="grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-1 text-xs">
                {([
                  ["Primer mensaje", tiempos.primerMensaje ? `${tiempos.primerMensaje}${tiempos.primeraRespuestaSeg !== undefined ? ` · respondido en ${tiempos.primeraRespuestaSeg} s` : ""}` : ""],
                  ["Nombre", ficha.nombre], ["Servicio que quiere", ficha.servicio], ["Por qué está interesado", ficha.motivo_interes],
                  ["Cita / visita", ficha.cita ? `${ficha.cita}${tiempos.citaHora ? ` · aceptada a las ${tiempos.citaHora}` : ""}` : "Todavía sin cita"],
                  ["Datos clave", ficha.datos_clave], ["Siguiente paso", ficha.siguiente_paso], ["Última actualización", tiempos.actualizada ?? ""],
                ] as const).map(([k, v]) => v ? (<Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className={cn("font-medium", k === "Cita / visita" && ficha.cita && "text-emerald-700")}>{v}</dd></Fragment>) : null)}
              </dl>
            )}
          </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Cpu className="size-4" /> Lo que hace el sistema</p>
          <p className="mb-3 text-xs text-muted-foreground">Cada mensaje activa un flujo automático: entiende al cliente, consulta datos del negocio y actúa.</p>
          {eventos.length === 0 && <p className="text-xs text-muted-foreground">Todavía no ha pasado nada.</p>}
          <ol className="space-y-1.5">
            {eventos.map((e, i) => (
              <li key={i} className="flex items-start gap-2 rounded-md border bg-muted/30 px-3 py-1.5 text-xs animate-in fade-in slide-in-from-bottom-1">
                <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="flex-1">{e.texto}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{e.hora}</span>
              </li>
            ))}
          </ol>
        </div>
        </div>
      </div>
    </div>
  );
}

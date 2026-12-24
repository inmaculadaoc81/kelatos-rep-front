"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

export const RES: Record<string, { t: string; c: string }> = {
  reunion: { t: "Reunión", c: "bg-violet-500/10 text-violet-700 dark:text-violet-400" },
  interesado: { t: "Interesado", c: "bg-green-500/10 text-green-700 dark:text-green-400" },
  pide_informacion: { t: "Pide información", c: "bg-teal-500/10 text-teal-700 dark:text-teal-400" },
  derivado: { t: "Le derivan a otra persona", c: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400" },
  volver_a_llamar: { t: "Volver a llamar", c: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  no_interesa: { t: "No le interesa", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  colgo: { t: "Contestó y colgó", c: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  sin_respuesta: { t: "No contestó", c: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  buzon: { t: "Buzón de voz", c: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  no_es_la_persona: { t: "No es la persona", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  numero_erroneo: { t: "Número erróneo", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  fallida: { t: "Falló", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  sin_clasificar: { t: "Revisar", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
};
export const resultadoDe = (estado: string, resultado: string | null) =>
  estado === "en_curso" ? { t: "En curso", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400" } : RES[resultado || ""] || { t: resultado || "—", c: "bg-slate-500/10 text-slate-600" };

export const TEMP: Record<string, { t: string; c: string; e: string }> = {
  caliente: { t: "Caliente", c: "bg-red-500/10 text-red-700 dark:text-red-400", e: "🔥" },
  tibio: { t: "Tibio", c: "bg-amber-500/10 text-amber-700 dark:text-amber-400", e: "🌤️" },
  frio: { t: "Frío", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400", e: "❄️" },
  descartado: { t: "Descartado", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300", e: "⛔" },
};
export const SENT: Record<string, { t: string; c: string; e: string }> = {
  positivo: { t: "Positivo", c: "text-green-700 dark:text-green-400", e: "😊" },
  neutral: { t: "Neutral", c: "text-slate-600 dark:text-slate-300", e: "😐" },
  negativo: { t: "Negativo", c: "text-red-700 dark:text-red-400", e: "😠" },
};
export function Puntuacion({ n }: { n: number | null | undefined }) {
  if (n == null) return <span className="text-xs text-muted-foreground">—</span>;
  const color = n >= 70 ? "bg-red-500" : n >= 40 ? "bg-amber-500" : n >= 15 ? "bg-sky-500" : "bg-slate-400";
  return (
    <div className="flex items-center gap-1.5" title={`Puntuación ${n}/100`}>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", color)} style={{ width: `${n}%` }} /></div>
      <span className="text-xs tabular-nums">{n}</span>
    </div>
  );
}

export const ESTADO_BOLNA: Record<string, string> = {
  queued: "Preparando la llamada…", prepared: "Preparando la llamada…", scheduled: "Programada", initiated: "Marcando…", ringing: "Sonando…",
  "in-progress": "En conversación", completed: "Terminada", "call-disconnected": "Colgó",
};

export const fechaHora = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "");
export const duracion = (s: number | null | undefined) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—");

export interface FilaLlamada {
  id: number; contacto_id: string | null; modo: string; estado: string; resultado: string | null; intento: number; telefono: string; duracion_seg: number | null;
  coste: number | null; resumen: string | null; creada_en: string; terminada_en?: string | null; empresa: string | null; contacto: string | null;
  temperatura?: string | null; sentimiento?: string | null; puntuacion?: number | null; objecion?: string | null; siguiente_paso?: string | null; revisado?: boolean | null;
}

/** «assistant: …\nuser: …» → globos de chat (el robot a la izquierda, la persona a la derecha). */
export function Transcripcion({ texto, seguir = false }: { texto: string; seguir?: boolean }) {
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { if (seguir) fin.current?.scrollIntoView({ block: "end" }); }, [texto, seguir]);
  const turnos: { quien: "robot" | "persona"; t: string }[] = [];
  for (const linea of String(texto || "").split(/\n/)) {
    const m = linea.match(/^\s*(assistant|user)\s*:\s?(.*)$/i);
    if (m) turnos.push({ quien: m[1].toLowerCase() === "assistant" ? "robot" : "persona", t: m[2] });
    else if (linea.trim() && turnos.length) turnos[turnos.length - 1].t += ` ${linea.trim()}`;
  }
  if (!turnos.length) return <p className="text-sm text-muted-foreground">Todavía no hay conversación.</p>;
  return (
    <div className="space-y-2">
      {turnos.map((x, i) => (
        <div key={i} className={cn("flex", x.quien === "robot" ? "justify-start" : "justify-end")}>
          <div className={cn("max-w-[85%] rounded-2xl px-3 py-1.5 text-sm", x.quien === "robot" ? "rounded-bl-sm bg-muted" : "rounded-br-sm bg-primary text-primary-foreground")}>
            <p className={cn("text-[10px] font-medium tracking-wide uppercase", x.quien === "robot" ? "text-muted-foreground" : "text-primary-foreground/70")}>{x.quien === "robot" ? "Robot" : "Persona"}</p>
            {x.t}
          </div>
        </div>
      ))}
      <div ref={fin} />
    </div>
  );
}

interface Detalle { llamada: FilaLlamada & { transcripcion: string | null; bolna_id?: string | null; datos: Record<string, string | null>; cargo?: string | null; sector?: string | null; ciudad?: string | null }; vivo: { estado: string; segundos: number; transcripcion: string } | null }

export function DetalleLlamada({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [d, setD] = useState<Detalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (id == null) return;
    let vivo = true;
    const cargar = () => apiComercial<Detalle>(`robot/llamadas/${id}`).then((x) => { if (vivo) { setD(x); setError(null); } }).catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    void cargar();
    const t = setInterval(() => { if (!d || d.llamada.estado === "en_curso") void cargar(); }, 3000);
    return () => { vivo = false; clearInterval(t); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [audio, setAudio] = useState<string | null>(null);
  const [sinAudio, setSinAudio] = useState(false);
  const bolnaId = d?.llamada.bolna_id;
  const terminada = d?.llamada.estado === "terminada";
  useEffect(() => {
    setAudio(null); setSinAudio(false);
    if (id == null || !bolnaId || !terminada) return;
    let vivo = true;
    apiComercial<{ url: string }>(`robot/llamadas/${id}/grabacion`).then((x) => { if (vivo) setAudio(x.url); }).catch(() => { if (vivo) setSinAudio(true); });
    return () => { vivo = false; };
  }, [id, bolnaId, terminada]);
  const l = d?.llamada;
  const r = l ? resultadoDe(l.estado, l.resultado) : null;
  const texto = l ? (l.estado === "en_curso" ? d?.vivo?.transcripcion || "" : l.transcripcion || "") : "";
  const datos = l?.datos || {};
  return (
    <Dialog open={id != null} onOpenChange={(o) => { if (!o) { setD(null); onClose(); } }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!l && !error && <Skeleton className="h-48 w-full" />}
        {l && r && (
          <>
            <DialogTitle>{l.empresa || "Llamada de prueba"}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <span>{l.contacto ? `${l.contacto} · ` : ""}{l.telefono}</span>
              <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", r.c)}>{r.t}</span>
              <span>{fechaHora(l.creada_en)} · {duracion(l.duracion_seg)}{l.coste ? ` · ${l.coste.toFixed(1)} c` : ""}</span>
            </DialogDescription>
            {l.resumen && <p className="rounded-lg border bg-muted/30 p-3 text-sm"><span className="text-xs font-medium text-muted-foreground">Resumen · </span>{l.resumen}</p>}
            {datos.puntuacion != null && (
              <div className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Evaluación</span>
                  {datos.temperatura && TEMP[datos.temperatura] && <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", TEMP[datos.temperatura].c)}>{TEMP[datos.temperatura].e} {TEMP[datos.temperatura].t}</span>}
                  {datos.sentimiento && SENT[datos.sentimiento] && <span className={cn("text-xs font-medium", SENT[datos.sentimiento].c)}>{SENT[datos.sentimiento].e} Tono {SENT[datos.sentimiento].t.toLowerCase()}</span>}
                  <Puntuacion n={Number(datos.puntuacion)} />
                  {datos.interes != null && <span className="text-xs text-muted-foreground">Interés declarado {datos.interes}/100</span>}
                </div>
                {datos.necesidad && <p className="text-xs"><span className="text-muted-foreground">Necesidad: </span>{datos.necesidad}</p>}
                {datos.objecion && <p className="text-xs"><span className="text-muted-foreground">Objeción: </span>{datos.objecion}</p>}
                {datos.siguiente_paso && <p className="text-xs"><span className="text-muted-foreground">Siguiente paso sugerido: </span>{datos.siguiente_paso}</p>}
              </div>
            )}
            {datos.fecha_reunion && <p className="text-sm"><span className="text-xs font-medium text-muted-foreground">Reunión acordada · </span>{datos.fecha_reunion}</p>}
            {audio && <audio controls preload="metadata" className="w-full" src={audio} />}
            {!audio && !sinAudio && terminada && bolnaId && <p className="text-xs text-muted-foreground">Cargando la grabación…</p>}
            {sinAudio && <p className="text-xs text-muted-foreground">La grabación no está disponible (todavía se está procesando o esta llamada no la tiene).</p>}
            <div><h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Conversación</h3><Transcripcion texto={texto} seguir={l.estado === "en_curso"} /></div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

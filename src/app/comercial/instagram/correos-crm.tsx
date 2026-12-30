"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Mensaje { id: string; e: "enviado" | "respuesta"; f: string; a: string | null; c: string | null; t: string | null; h?: string | null; de?: string | null; para: string }
interface Datos {
  mensajes: Mensaje[];
  resumen: { estado: string | null; enviados: number; aperturas: number; clics: number; primer_envio_en: string | null; respuesta_en: string | null; ultimo_evento: string | null; ultimo_evento_en: string | null; campana: string | null };
  eventos: { e: string; f: string; a?: string; c?: string }[];
}
const fecha = (iso: string) => new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const ETIQ: Record<string, string> = { enviado: "Enviado", abierto: "Abierto", clic: "Clic en un enlace", rebote: "Rebotó", baja: "Se dio de baja", respuesta: "Respondió" };

/** Historial de los correos que el CRM de correos envió a este lead (texto, fechas, aperturas, clics y respuesta). Solo lectura. */
export function CorreosCrm({ cuenta, nombre }: { cuenta: string; nombre?: string }) {
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void apiComercial<Datos>(`leads-instagram/${encodeURIComponent(cuenta.replace(/^@/, ""))}/correos-crm`).then((x) => { if (vivo) setD(x); }).catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, [cuenta]);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!d) return <Skeleton className="h-32 w-full" />;
  const r = d.resumen;
  const sinTexto = d.eventos.filter((e) => (e.e === "enviado" || e.e === "respuesta") && !d.mensajes.some((m) => m.f === e.f && m.e === e.e));
  const otros = d.eventos.filter((e) => e.e !== "enviado" && e.e !== "respuesta");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="outline" className="font-normal">{r.enviados} envío(s)</Badge>
        <Badge variant="outline" className="font-normal">{r.aperturas} apertura(s)</Badge>
        <Badge variant="outline" className="font-normal">{r.clics} clic(s)</Badge>
        {r.respuesta_en ? <Badge className="bg-green-500/15 font-normal text-green-700 dark:text-green-400">Respondió el {fecha(r.respuesta_en)}</Badge> : r.enviados > 0 ? <Badge variant="outline" className="font-normal">Sin respuesta</Badge> : null}
        {r.estado === "rebotado" && <Badge className="bg-red-500/15 font-normal text-red-700">Rebotó</Badge>}
        {r.estado === "baja" && <Badge className="bg-red-500/15 font-normal text-red-700">Se dio de baja</Badge>}
        {r.campana && <span className="text-muted-foreground">Campaña: {r.campana}</span>}
      </div>
      {d.mensajes.length === 0 && sinTexto.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">El CRM de correos todavía no ha enviado nada a este lead (o no nos ha mandado el texto).</p>
      ) : (
        <ul className="space-y-2">
          {d.mensajes.map((m, idx) => <TarjetaCorreo key={m.id} m={m} nombre={nombre} abierto={abierto === m.id || (abierto === null && idx === 0)} onAlternar={() => setAbierto(abierto === m.id || (abierto === null && idx === 0) ? "-" : m.id)} />)}
          {sinTexto.map((e, i) => (
            <li key={"s" + i} className="rounded-lg border border-dashed p-2.5 text-sm">
              <div className="flex items-center gap-2 text-xs"><span className="rounded bg-indigo-100 px-1.5 py-0.5 font-medium text-indigo-800">{e.e === "respuesta" ? "Respondió" : "Enviado por el CRM"}</span><span className="ml-auto text-muted-foreground">{fecha(e.f)}</span></div>
              <p className="mt-1 font-medium">{e.a || "(sin asunto)"}</p>
              <p className="text-xs text-muted-foreground">Sin el texto del correo (solo llegó el aviso).</p>
            </li>
          ))}
        </ul>
      )}
      {otros.length > 0 && (
        <div className="rounded-lg border p-2.5">
          <p className="mb-1 text-xs font-medium text-muted-foreground">ACTIVIDAD</p>
          <ul className="space-y-0.5 text-xs">{otros.slice(0, 15).map((e, i) => <li key={i}><span className="font-medium">{ETIQ[e.e] || e.e}</span> · <span className="text-muted-foreground">{fecha(e.f)}</span>{e.a ? <span className="text-muted-foreground"> · {e.a}</span> : null}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

const PIE = { empresa: "N8n Labs — Automatización de procesos para empresas", datos: "+34 696 66 05 98 · soporte@automatizacionesn8n.com · https://automatizacionesn8n.com", direccion: "Calle Blasco de Garay 63, Local 2, 28015 Madrid" };

/** Un correo con aspecto de correo: asunto, de / para / fecha, cuerpo y pie con los datos de la empresa y la baja. Si el CRM mandó el HTML real se muestra tal cual (sin imágenes externas, para no contar aperturas falsas). */
function TarjetaCorreo({ m, nombre, abierto, onAlternar }: { m: Mensaje; nombre?: string; abierto: boolean; onAlternar: () => void }) {
  const resp = m.e === "respuesta";
  const html = m.h ? `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><base target="_blank"><style>body{font-family:Arial,sans-serif;font-size:14px;color:#222;margin:12px}</style></head><body>${m.h.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\shref\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, " data-enlace-desactivado")}</body></html>` : null;
  return (
    <li className={cn("overflow-hidden rounded-xl border", resp ? "border-green-500/40" : "")}>
      <button type="button" onClick={onAlternar} className={cn("block w-full px-4 py-3 text-left", resp ? "bg-green-500/5" : "bg-muted/30")}>
        <div className="flex items-center gap-2 text-[11px]">
          <span className={cn("rounded px-1.5 py-0.5 font-medium", resp ? "bg-green-100 text-green-800" : "bg-indigo-100 text-indigo-800")}>{resp ? "Respuesta del lead" : "Enviado por el CRM"}</span>
          <span className="ml-auto text-muted-foreground">{fecha(m.f)}</span>
        </div>
        <p className="mt-1.5 text-base font-semibold leading-snug">{m.a || "(sin asunto)"}</p>
        <dl className="mt-1.5 grid grid-cols-[3rem_1fr] gap-x-2 gap-y-0.5 text-xs">
          <dt className="text-muted-foreground">De</dt><dd className="truncate">{resp ? `${nombre || m.para} <${m.para}>` : m.de || "Equipo de N8n Labs"}</dd>
          <dt className="text-muted-foreground">Para</dt><dd className="truncate">{resp ? "Equipo de N8n Labs" : `${nombre ? nombre + " " : ""}<${m.para}>`}</dd>
          <dt className="text-muted-foreground">Fecha</dt><dd>{fecha(m.f)}</dd>
        </dl>
      </button>
      {abierto && (
        <div className="border-t bg-background">
          {html ? (
            <><iframe title={m.a || "correo"} sandbox="" srcDoc={html} className="h-80 w-full bg-white" />
            <p className="border-t bg-amber-50 px-4 py-1.5 text-[11px] text-amber-800">Los enlaces están desactivados aquí (incluido «Darme de baja») para no dar de baja al lead por error.</p></>
          ) : (
            <>
              <p className="whitespace-pre-wrap px-4 py-3 text-sm">{m.t || "El CRM no ha enviado el texto de este correo."}</p>
              {!resp && (
                <div className="mx-4 mb-4 rounded-lg bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
                  <p className="font-medium text-foreground">{PIE.empresa}</p>
                  <p>{PIE.datos}</p>
                  <p>{PIE.direccion}</p>
                  <p className="mt-1">Si no desea recibir más correos, puede darse de baja con el enlace «Darme de baja» del correo.</p>
                  <p className="mt-1 italic">Pie estándar de N8n Labs: el CRM todavía no ha enviado el correo exacto con su pie.</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Mensaje { id: string; e: "enviado" | "respuesta"; f: string; a: string | null; c: string | null; t: string | null; para: string }
interface Datos {
  mensajes: Mensaje[];
  resumen: { estado: string | null; enviados: number; aperturas: number; clics: number; primer_envio_en: string | null; respuesta_en: string | null; ultimo_evento: string | null; ultimo_evento_en: string | null; campana: string | null };
  eventos: { e: string; f: string; a?: string; c?: string }[];
}
const fecha = (iso: string) => new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const ETIQ: Record<string, string> = { enviado: "Enviado", abierto: "Abierto", clic: "Clic en un enlace", rebote: "Rebotó", baja: "Se dio de baja", respuesta: "Respondió" };

/** Historial de los correos que el CRM de correos envió a este lead (texto, fechas, aperturas, clics y respuesta). Solo lectura. */
export function CorreosCrm({ cuenta }: { cuenta: string }) {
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
          {d.mensajes.map((m) => (
            <li key={m.id} className={cn("rounded-lg border p-2.5 text-sm", m.e === "respuesta" ? "border-green-500/40 bg-green-500/5" : "bg-muted/20")}>
              <button type="button" className="block w-full text-left" onClick={() => setAbierto(abierto === m.id ? null : m.id)}>
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn("rounded px-1.5 py-0.5 font-medium", m.e === "respuesta" ? "bg-green-100 text-green-800" : "bg-indigo-100 text-indigo-800")}>{m.e === "respuesta" ? "Respondió" : "Enviado por el CRM"}</span>
                  <span className="truncate text-muted-foreground">{m.para}</span>
                  <span className="ml-auto shrink-0 text-muted-foreground">{fecha(m.f)}</span>
                </div>
                <p className="mt-1 font-medium">{m.a || "(sin asunto)"}</p>
              </button>
              {abierto === m.id && <p className="mt-2 whitespace-pre-wrap border-t pt-2 text-xs text-muted-foreground">{m.t || "El CRM no ha enviado el texto de este correo."}</p>}
            </li>
          ))}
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

"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { useComercial } from "../contexto";
import { TablaEnvios, useResumenEnvios } from "../resumen-envios";

type Fila = { canal: "correo" | "whatsapp" | "dm"; origen: "contactos" | "maps" | "instagram" | "bandeja"; quien_email: string; quien: string; fecha: string; destino: string; detalle: string };
type Resp = { total: number; por_origen: Record<string, number>; por_persona: { email: string; nombre: string; n: number }[]; personas: { email: string; nombre: string }[]; filas: Fila[] };

const PERIODOS = [["hoy", "Hoy"], ["7d", "Últimos 7 días"], ["30d", "Últimos 30 días"], ["todo", "Todo"]] as const;
const ORIGENES: Record<string, string> = { contactos: "Contactos", maps: "Google Maps", instagram: "Instagram", bandeja: "Bandeja de correo" };
const CANALES = [["correo", "Correos"], ["whatsapp", "WhatsApp"], ["dm", "Mensajes de Instagram"], ["todos", "Todos los envíos"]] as const;
const CLASE = "h-9 rounded-md border bg-background px-2 text-sm";

/** Todos los correos enviados, juntando contactos, Google Maps e Instagram (a mano y automáticos del CRM de correos). */
export function CorreosEnviadosDialog({ onCerrar }: { onCerrar: () => void }) {
  const { admin } = useComercial();
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number][0]>("hoy");
  const [persona, setPersona] = useState("");
  const [origen, setOrigen] = useState("");
  const [canal, setCanal] = useState<(typeof CANALES)[number][0]>("correo");
  const resumen = useResumenEnvios();
  const [datos, setDatos] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  // Las opciones de la lista de personas se guardan la primera vez para que no desaparezcan al filtrar.
  const [opciones, setOpciones] = useState<Resp["personas"]>([]);

  useEffect(() => {
    let vivo = true;
    setCargando(true); setError(null);
    apiComercial<Resp>("correos-enviados", { params: { periodo, agente: persona, canal } })
      .then((d) => { if (!vivo) return; setDatos(d); setOpciones((o) => (o.length ? o : d.personas)); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [periodo, persona, canal]);

  const filas = (datos?.filas ?? []).filter((f) => !origen || f.origen === origen);
  const hora = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

  return (
    <Dialog open onOpenChange={(a) => { if (!a) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogTitle>Envíos: correos y WhatsApp</DialogTitle>
        <DialogDescription>Quién envió qué. Junta Contactos, Google Maps, Instagram, la bandeja de correo y los automáticos del CRM. Cada envío se cuenta una sola vez.</DialogDescription>
        <TablaEnvios datos={resumen} />
        <div className="flex flex-wrap items-center gap-2">
          <select className={CLASE} value={canal} onChange={(e) => setCanal(e.target.value as typeof canal)} aria-label="Tipo de envío">
            {CANALES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <select className={CLASE} value={periodo} onChange={(e) => setPeriodo(e.target.value as typeof periodo)} aria-label="Periodo">
            {PERIODOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          {admin && (
            <select className={CLASE} value={persona} onChange={(e) => setPersona(e.target.value)} aria-label="Enviado por">
              <option value="">Enviado por: todos</option>
              {opciones.map((p) => <option key={p.email} value={p.email}>{p.email === "crm-correos" ? "CRM de correos (automático)" : p.nombre}</option>)}
            </select>
          )}
          <select className={CLASE} value={origen} onChange={(e) => setOrigen(e.target.value)} aria-label="Origen">
            <option value="">Todos los orígenes</option>
            {Object.entries(ORIGENES).map(([k, t]) => <option key={k} value={k}>{t}{datos?.por_origen?.[k] ? ` (${datos.por_origen[k]})` : ""}</option>)}
          </select>
          {datos && <span className="ml-auto rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">{filas.length} envíos</span>}
        </div>
        {admin && datos && datos.por_persona.length > 0 && (
          <p className="text-xs text-muted-foreground">{datos.por_persona.map((p) => `${p.nombre} ${p.n}`).join(" · ")}</p>
        )}
        {error && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        {cargando && !datos ? <Skeleton className="h-48 w-full" /> : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr><th className="p-2">Fecha</th><th className="p-2">Enviado por</th><th className="p-2">Tipo</th><th className="p-2">Origen</th><th className="p-2">Para</th><th className="p-2">Detalle</th></tr>
              </thead>
              <tbody>
                {filas.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No hay envíos con esos filtros.</td></tr>}
                {filas.map((f, i) => (
                  <tr key={i} className="border-t align-top">
                    <td className="p-2 whitespace-nowrap text-xs tabular-nums">{hora(f.fecha)}</td>
                    <td className="p-2 whitespace-nowrap">{f.quien}</td>
                    <td className="p-2 whitespace-nowrap text-xs">{f.canal === "correo" ? "Correo" : f.canal === "whatsapp" ? "WhatsApp" : "Mensaje IG"}</td>
                    <td className="p-2 whitespace-nowrap text-xs">{ORIGENES[f.origen]}</td>
                    <td className="p-2">{f.destino}</td>
                    <td className="p-2 text-xs text-muted-foreground">{f.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {datos && datos.total > datos.filas.length && <p className="text-xs text-muted-foreground">Se muestran los {datos.filas.length} más recientes de {datos.total}.</p>}
      </DialogContent>
    </Dialog>
  );
}

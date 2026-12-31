"use client";

import { useEffect, useState } from "react";
import { apiComercial } from "@/lib/comercial";
import { useComercial } from "./contexto";

type Cifra = { hoy: number; s7: number; total: number };
export type PersonaEnvios = { email: string; nombre: string; correo: Cifra; whatsapp: Cifra; dm: Cifra };
export type ResumenEnvios = { personas: PersonaEnvios[]; total: { correo: Cifra; whatsapp: Cifra; dm: Cifra } };

/** Cifras de envíos (correo, WhatsApp, mensaje de Instagram) por persona. Es la ÚNICA fuente: todas las vistas deben mostrar estos números. */
export function useResumenEnvios(refrescarCada = 60000) {
  const [d, setD] = useState<ResumenEnvios | null>(null);
  useEffect(() => {
    let vivo = true;
    const cargar = () => apiComercial<ResumenEnvios>("envios-resumen").then((x) => { if (vivo) setD(x); }).catch(() => {});
    void cargar();
    const t = setInterval(cargar, refrescarCada);
    return () => { vivo = false; clearInterval(t); };
  }, [refrescarCada]);
  return d;
}

type N = { correo: number; whatsapp: number; dm: number };
type Rango = { desde: string; hasta: string; personas: (N & { email: string; nombre: string })[]; dias: (N & { dia: string })[]; total: N };
const madrid = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const haceDias = (n: number) => madrid(new Date(Date.now() - n * 86400000));
const PERIODOS = [["hoy", "Hoy"], ["ayer", "Ayer"], ["7d", "Últimos 7 días"], ["30d", "Últimos 30 días"], ["mes", "Este mes"], ["todo", "Todo"], ["rango", "Elegir fechas"]] as const;
type Periodo = (typeof PERIODOS)[number][0];
function limites(p: Periodo, d1: string, d2: string): [string, string] {
  const hoy = haceDias(0);
  switch (p) {
    case "hoy": return [hoy, hoy];
    case "ayer": return [haceDias(1), haceDias(1)];
    case "7d": return [haceDias(6), hoy];
    case "30d": return [haceDias(29), hoy];
    case "mes": return [hoy.slice(0, 8) + "01", hoy];
    case "rango": return [d1, d2];
    default: return ["2000-01-01", hoy];
  }
}
const fechaLarga = (dia: string) => new Date(dia + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const CLASE = "h-8 rounded-md border bg-background px-2 text-sm";
const num = (n: number) => <td className="p-2 text-center text-base tabular-nums">{n ? <span className="font-semibold">{n}</span> : <span className="text-muted-foreground">0</span>}</td>;

/** «Quién envió qué» con filtros: periodo (hoy, ayer, 7 días, 30 días, este mes, todo o fechas a elegir), persona y vista por persona o por día.
 *  Cada envío cuenta una sola vez, aunque aparezca en varias vistas. */
export function PanelEnvios() {
  const { admin } = useComercial();
  const [periodo, setPeriodo] = useState<Periodo>("7d");
  const [d1, setD1] = useState(haceDias(6));
  const [d2, setD2] = useState(haceDias(0));
  const [persona, setPersona] = useState("");
  const [vista, setVista] = useState<"persona" | "dia">("persona");
  const [datos, setDatos] = useState<Rango | null>(null);
  const [opciones, setOpciones] = useState<{ email: string; nombre: string }[]>([]);
  const [cargando, setCargando] = useState(true);
  const [desde, hasta] = limites(periodo, d1, d2);

  useEffect(() => {
    if (!desde || !hasta || desde > hasta) return;
    let vivo = true;
    setCargando(true);
    const cargar = () => apiComercial<{ rango: Rango | null; personas: PersonaEnvios[] }>("envios-resumen", { params: { desde, hasta, agente: persona } })
      .then((x) => { if (!vivo) return; setDatos(x.rango); if (!persona) setOpciones(x.personas.map((p) => ({ email: p.email, nombre: p.nombre }))); })
      .catch(() => {}).finally(() => { if (vivo) setCargando(false); });
    void cargar();
    const t = setInterval(cargar, 60000);
    return () => { vivo = false; clearInterval(t); };
  }, [desde, hasta, persona]);

  const etiquetaPeriodo = periodo === "todo" ? "todo el tiempo" : desde === hasta ? fechaLarga(desde) : `del ${fechaLarga(desde)} al ${fechaLarga(hasta)}`;
  const total = datos?.total;
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 text-sm font-semibold">Quién envió qué</h2>
        <select className={CLASE} value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} aria-label="Periodo">
          {PERIODOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        {periodo === "rango" && (
          <>
            <input type="date" className={CLASE} value={d1} max={d2} onChange={(e) => setD1(e.target.value)} aria-label="Desde" />
            <span className="text-xs text-muted-foreground">a</span>
            <input type="date" className={CLASE} value={d2} min={d1} onChange={(e) => setD2(e.target.value)} aria-label="Hasta" />
          </>
        )}
        {admin && (
          <select className={CLASE} value={persona} onChange={(e) => setPersona(e.target.value)} aria-label="Persona">
            <option value="">Todas las personas</option>
            {opciones.map((o) => <option key={o.email} value={o.email}>{o.email === "crm-correos" ? "CRM de correos (automático)" : o.nombre}</option>)}
          </select>
        )}
        <div className="ml-auto inline-flex overflow-hidden rounded-md border text-sm">
          {([["persona", "Por persona"], ["dia", "Por día"]] as const).map(([k, t]) => (
            <button key={k} type="button" onClick={() => setVista(k)} className={vista === k ? "bg-primary px-3 py-1 text-primary-foreground" : "px-3 py-1 hover:bg-muted"}>{t}</button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Envíos {etiquetaPeriodo}. Cada envío se cuenta una sola vez. «CRM de correos» son los correos automáticos.{cargando ? " Actualizando…" : ""}</p>
      {periodo === "rango" && desde > hasta && <p className="text-xs text-destructive">La fecha «desde» no puede ser posterior a «hasta».</p>}
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-2">{vista === "persona" ? "Persona" : "Día"}</th>
              <th className="p-2 text-center">Correos</th><th className="p-2 text-center">WhatsApp</th><th className="p-2 text-center">Mensajes de Instagram</th><th className="p-2 text-center">Total</th>
            </tr>
          </thead>
          <tbody>
            {!datos && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Cargando…</td></tr>}
            {datos && (vista === "persona" ? datos.personas : datos.dias).length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No hay envíos en este periodo.</td></tr>}
            {datos && vista === "persona" && datos.personas.map((p) => (
              <tr key={p.email} className="border-t"><td className="p-2 font-medium whitespace-nowrap">{p.email === "crm-correos" ? "CRM de correos (automático)" : p.nombre}</td>{num(p.correo)}{num(p.whatsapp)}{num(p.dm)}{num(p.correo + p.whatsapp + p.dm)}</tr>
            ))}
            {datos && vista === "dia" && datos.dias.map((d) => (
              <tr key={d.dia} className="border-t"><td className="p-2 font-medium whitespace-nowrap capitalize">{fechaLarga(d.dia)}</td>{num(d.correo)}{num(d.whatsapp)}{num(d.dm)}{num(d.correo + d.whatsapp + d.dm)}</tr>
            ))}
            {total && (
              <tr className="border-t bg-muted/40 font-medium"><td className="p-2">Total</td>{num(total.correo)}{num(total.whatsapp)}{num(total.dm)}{num(total.correo + total.whatsapp + total.dm)}</tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

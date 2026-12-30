"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Refresh2, Sms } from "@/lib/icons";

export interface AnalisisNegocio {
  version?: number; investigacion?: { paginas_leidas: string[]; redes: Record<string, string>; datos_clave: string[]; gancho: number; maps: { valoracion: number | string | null; resenas: number | null } };
  generado_en: string; estado_web: "ok" | "no_accesible" | "sin_web"; motivo_web?: string | null; resumen: string; ya_tiene: string[];
  faltan: { n: number; nombre: string; area: string; motivo: string }[];
  seo: { puntuacion: number | null; nivel: string | null; resumen: string; mejoras: string[]; hallazgos: { gravedad: string; titulo: string }[] };
  correo: { asunto: string; cuerpo: string; para: string | null; avisos?: string[] };
  reutilizado?: boolean;
}

const COLOR_SEO: Record<string, string> = { bueno: "bg-green-500/10 text-green-700 dark:text-green-400", mejorable: "bg-amber-500/10 text-amber-700 dark:text-amber-400", deficiente: "bg-red-500/10 text-red-700 dark:text-red-400" };

/** Análisis de un negocio de Google Maps: qué herramientas ya usa, SEO, qué automatizaciones le encajan y un correo personalizado para revisar y enviar. No envía nada. */
export const ESTADOS_CORREO: { v: string; t: string }[] = [{ v: "borrador", t: "Borrador" }, { v: "enviado", t: "Correo enviado" }, { v: "respondio", t: "Respondió" }, { v: "reunion", t: "Reunión" }, { v: "no_interesa", t: "No le interesa" }];

export function PanelAnalisis({ negocioId, inicial, correoNegocio, estadoCorreo, onCambio }: { negocioId: number; inicial?: AnalisisNegocio; correoNegocio?: string; estadoCorreo?: string; onCambio?: () => void }) {
  const [envioActivo, setEnvioActivo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { void apiComercial<{ activo: boolean }>("maps/envio-activo").then((d) => setEnvioActivo(!!d.activo)).catch(() => {}); }, []);
  async function marcar(estado: string) {
    try { await apiComercial(`maps/negocios/${negocioId}/correo-estado`, { metodo: "POST", cuerpo: { estado } }); toast.success("Estado guardado"); onCambio?.(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo guardar"); }
  }
  async function enviar() {
    if (!window.confirm(`¿Enviar este correo a ${para}?`)) return;
    setEnviando(true);
    try { await apiComercial(`maps/negocios/${negocioId}/enviar-correo`, { metodo: "POST", cuerpo: { para, asunto, texto: cuerpo } }); toast.success("Correo enviado"); onCambio?.(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo enviar"); } finally { setEnviando(false); }
  }
  const [a, setA] = useState<AnalisisNegocio | null>(inicial ?? null);
  const [cargando, setCargando] = useState(false);
  const [asunto, setAsunto] = useState(inicial?.correo.asunto ?? "");
  const [cuerpo, setCuerpo] = useState(inicial?.correo.cuerpo ?? "");
  const [para, setPara] = useState(inicial?.correo.para || correoNegocio || "");

  async function analizar(forzar: boolean) {
    setCargando(true);
    try {
      const d = await apiComercial<{ analisis: AnalisisNegocio }>(`maps/negocios/${negocioId}/analizar`, { metodo: "POST", cuerpo: { forzar } });
      setA(d.analisis); setAsunto(d.analisis.correo.asunto); setCuerpo(d.analisis.correo.cuerpo); setPara(d.analisis.correo.para || correoNegocio || "");
      toast.success(forzar ? "Análisis actualizado" : "Análisis listo");
      onCambio?.();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo analizar"); } finally { setCargando(false); }
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(`Asunto: ${asunto}\n\n${cuerpo}`); toast.success("Correo copiado"); } catch { toast.error("No se pudo copiar"); }
  }

  if (!a) {
    return (
      <div className="rounded-lg border border-dashed p-3 text-sm">
        <p className="font-medium">Análisis para vender automatizaciones</p>
        <p className="mb-2 text-xs text-muted-foreground">Miro su web (qué herramientas ya usa y su SEO), propongo qué automatizaciones le encajan y te dejo un correo personalizado para revisar. No se envía nada.</p>
        <Button size="sm" disabled={cargando} onClick={() => void analizar(false)}>{cargando ? "Analizando… (10-20 s)" : "Analizar este negocio"}</Button>
      </div>
    );
  }
  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">Análisis para vender automatizaciones</p>
        <span className="text-xs text-muted-foreground">{new Date(a.generado_en).toLocaleDateString("es-ES")}</span>
        <Button size="sm" variant="ghost" className="ml-auto h-7 gap-1" disabled={cargando} onClick={() => void analizar(true)}><Refresh2 className="size-3.5" />{cargando ? "Analizando…" : "Volver a analizar"}</Button>
      </div>
      {a.resumen && <p className="text-muted-foreground">{a.resumen}</p>}
      {a.estado_web !== "ok" && <p className="rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">{a.estado_web === "sin_web" ? "No tiene web: la propuesta se basa en su ficha de Google." : a.motivo_web || "No se pudo leer su web."}</p>}
      {a.investigacion && (a.investigacion.datos_clave.length > 0 || a.investigacion.paginas_leidas.length > 0) && (
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">LO QUE HE AVERIGUADO{a.investigacion.paginas_leidas.length > 0 ? ` · ${a.investigacion.paginas_leidas.length} páginas de su web leídas` : ""}</p>
          <ul className="space-y-1">
            {a.investigacion.datos_clave.map((d, i) => (
              <li key={d} className={cn("rounded-md border px-2 py-1 text-xs", i === a.investigacion!.gancho && "border-violet-500/40 bg-violet-500/5")}>
                {d}{i === a.investigacion!.gancho && <Badge className="ml-1.5 h-4 bg-violet-500/10 px-1.5 text-[10px] font-normal text-violet-700 dark:text-violet-400">Gancho del correo</Badge>}
              </li>
            ))}
          </ul>
          {Object.keys(a.investigacion.redes).length > 0 && <p className="mt-1 text-xs text-muted-foreground">Redes: {Object.entries(a.investigacion.redes).map(([r, u]) => `${r} @${u}`).join(" · ")}</p>}
        </div>
      )}
      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">YA USA (visto en su web)</p>
        {a.ya_tiene.length ? <div className="flex flex-wrap gap-1.5">{a.ya_tiene.map((t) => <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>)}</div> : <p className="text-xs text-muted-foreground">No se vio ninguna herramienta de automatización.</p>}
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">LE ENCAJARÍAN</p>
        <ul className="space-y-1.5">
          {a.faltan.map((f) => (
            <li key={f.n} className="rounded-md border p-2"><span className="font-medium">{f.nombre}</span> <span className="text-xs text-muted-foreground">· {f.area} · nº {f.n}</span><p className="text-xs text-muted-foreground">{f.motivo}</p></li>
          ))}
        </ul>
      </div>
      {(a.seo.puntuacion !== null || a.seo.resumen) && (
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">SEO DE SU WEB</p>
          <div className="flex flex-wrap items-start gap-2">
            {a.seo.puntuacion !== null && <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", COLOR_SEO[a.seo.nivel || ""] || "bg-muted")}>{a.seo.puntuacion}/100 · {a.seo.nivel}</span>}
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">{a.seo.resumen}</p>
          </div>
          {a.seo.mejoras.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">{a.seo.mejoras.map((m) => <li key={m}>{m}</li>)}</ul>}
        </div>
      )}
      <div className="space-y-2 rounded-md bg-muted/40 p-2.5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Sms className="size-3.5" /> CORREO PROPUESTO · revísalo y edítalo antes de enviarlo</p>
        <Input value={para} onChange={(e) => setPara(e.target.value)} placeholder="Para (correo del negocio)" />
        <Input value={asunto} onChange={(e) => setAsunto(e.target.value)} placeholder="Asunto" />
        {a.correo.avisos && a.correo.avisos.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">Revisa: {a.correo.avisos.join("; ")}.</p>}
        <Textarea rows={11} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <select className="h-8 rounded-md border bg-background px-2 text-xs" value={estadoCorreo || ""} onChange={(e) => e.target.value && void marcar(e.target.value)}>
            <option value="">Estado del correo…</option>
            {ESTADOS_CORREO.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={() => void copiar()}>Copiar</Button>
          <Button size="sm" variant="secondary" disabled={!envioActivo || enviando || !para || !asunto || !cuerpo} title={envioActivo ? "Enviar con el formato de Comercial" : "Envío desactivado: de momento solo borradores"} onClick={() => void enviar()}>{enviando ? "Enviando…" : envioActivo ? "Enviar" : "Enviar (desactivado)"}</Button>
          <Button size="sm" disabled={!para} onClick={() => window.open(`mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`, "_blank")}>Abrir en mi correo</Button>
        </div>
      </div>
    </div>
  );
}

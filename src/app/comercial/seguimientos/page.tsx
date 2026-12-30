"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiComercial, fechaHoraCorta } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Calendar, Call, Clock, TickCircle } from "@/lib/icons";
import { FichaDialog } from "../componentes";
import { useComercial } from "../contexto";

interface CalNoPresentado { cal_id: string; nombre: string | null; email: string | null; telefono: string | null; inicio: string; notas: string | null; proxima: string | null; nota: string; marcado_por: string | null; intentos: number }
interface PlanAuto { activo: boolean; cada_dias: number; hasta: string; max_envios: number; enviados: number; proximo: string; motivo_fin: string | null }
interface PorMarcar { clave: string; cal_id?: string; contacto_id: string | null; empresa: string | null; contacto: string | null; telefono: string | null; email: string | null; asignado_a: string | null; cuando: string; origen: "panel" | "cal" }
type Datos = { por_marcar: PorMarcar[]; no_presentados: NoPresentado[]; cal_no_presentados: CalNoPresentado[] };
interface NoPresentado { contacto_id: string; empresa: string | null; contacto: string | null; telefono: string | null; email: string | null; asignado_a: string | null; estado: string; proxima_llamada: string | null; no_asistio_en: string; intentos: number; dias: number }
type Vista = "no_presentados" | "por_marcar" | "vencidos";

interface Borrador { asunto: string; texto: string; para: string | null; cuando: string; automatizaciones: { n: number; nombre: string; motivo: string }[]; avisos: string[] }

/** Correo para quien no se presentó, redactado por la IA con los datos de su reserva. Solo se prepara: se copia o se abre en tu correo; aquí no se envía. */
function BorradorCorreo({ calId, nombre, onCerrar, onEnviado }: { calId: string; nombre: string; onCerrar: () => void; onEnviado: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const [b, setB] = useState<Borrador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [para, setPara] = useState("");
  const [asunto, setAsunto] = useState("");
  const [texto, setTexto] = useState("");
  useEffect(() => {
    let vivo = true;
    void apiComercial<{ borrador: Borrador }>(`reuniones-cal/${calId}/correo-borrador`, { metodo: "POST" }).then((d) => { if (!vivo) return; setB(d.borrador); setPara(d.borrador.para || ""); setAsunto(d.borrador.asunto); setTexto(d.borrador.texto); }).catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo redactar"); });
    return () => { vivo = false; };
  }, [calId]);
  async function enviar() {
    if (!window.confirm(`¿Enviar este correo a ${para}? Saldrá con el pie de N8n Labs y el enlace de baja.`)) return;
    setEnviando(true);
    try { await apiComercial(`reuniones-cal/${calId}/correo-enviar`, { metodo: "POST", cuerpo: { para, asunto, texto } }); toast.success("Correo enviado. Volverá a aparecer en 3 días"); onEnviado(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo enviar"); } finally { setEnviando(false); }
  }
  async function copiar() { try { await navigator.clipboard.writeText(`Asunto: ${asunto}\n\n${texto}`); toast.success("Correo copiado"); } catch { toast.error("No se pudo copiar"); } }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Correo para {nombre}</DialogTitle>
        <DialogDescription>Redactado con los datos de su reserva. Revísalo y edítalo: solo sale cuando pulses «Enviar».</DialogDescription>
        {error ? <p className="text-sm text-red-600">{error}</p> : !b ? <Skeleton className="h-48 w-full" /> : (
          <div className="space-y-2">
            {b.automatizaciones.length > 0 && <div className="rounded-md bg-muted/40 p-2 text-xs"><p className="mb-1 font-medium text-muted-foreground">AUTOMATIZACIONES QUE LE PROPONE</p><ul className="list-disc space-y-0.5 pl-4">{b.automatizaciones.map((a) => <li key={a.n}><b>{a.nombre}</b>: {a.motivo}</li>)}</ul></div>}
            <Input value={para} onChange={(e) => setPara(e.target.value)} placeholder="Para" />
            <Input value={asunto} onChange={(e) => setAsunto(e.target.value)} placeholder="Asunto" />
            {b.avisos.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">Revisa: {b.avisos.join("; ")}.</p>}
            <Textarea rows={13} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => void copiar()}>Copiar</Button>
              <Button size="sm" variant="outline" disabled={!para} onClick={() => window.open(`mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`, "_blank")}>Abrir en mi correo</Button>
              <Button size="sm" disabled={!para || !asunto.trim() || !texto.trim() || enviando} onClick={() => void enviar()}>{enviando ? "Enviando…" : "Enviar"}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface HistorialDatos {
  persona: { nombre: string | null; email: string; reunion: string };
  asistencia: { resultado: string; estado_seg: string | null; por: string | null; en: string; historial: { accion: string; nota: string; por: string; en: string }[] } | null;
  plan: PlanAuto | null;
  mensajes: { id: string; fecha: string; direccion: "entrada" | "salida"; asunto: string | null; remitente: string; remitente_nombre: string | null; cuerpo: string }[];
  respondio: boolean;
}
const ACCION: Record<string, string> = { no_asistio: "Marcado: no se presentó", asistio: "Marcado: se presentó", contactado: "Contactado", cerrar: "Seguimiento cerrado", reabrir: "Seguimiento reabierto" };

/** Historial de una persona que no se presentó: correos enviados, si respondió y las anotaciones del equipo. */
function HistorialDialog({ calId, onCerrar }: { calId: string; onCerrar: () => void }) {
  const [h, setH] = useState<HistorialDatos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void apiComercial<HistorialDatos>(`reuniones-cal/${calId}/historial`).then((d) => { if (vivo) setH(d); }).catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, [calId]);
  type Ev = { k: string; en: string; mail?: HistorialDatos["mensajes"][number]; nota?: { accion: string; nota: string; por: string; en: string } };
  const eventos: Ev[] = h ? [
    ...h.mensajes.map((m) => ({ k: "m-" + m.id, en: m.fecha, mail: m })),
    ...(h.asistencia?.historial || []).map((n, i) => ({ k: "n-" + i, en: n.en, nota: n })),
  ].sort((a, b) => new Date(b.en).getTime() - new Date(a.en).getTime()) : [];
  const enviados = h?.mensajes.filter((m) => m.direccion === "salida").length || 0;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>{h?.persona.nombre || "Historial"}</DialogTitle>
        <DialogDescription>{h ? `${h.persona.email || "Sin correo"} · reunión del ${fechaHoraCorta(h.persona.reunion)}` : "Cargando…"}</DialogDescription>
        {error ? <p className="text-sm text-red-600">{error}</p> : !h ? <Skeleton className="h-48 w-full" /> : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="font-normal">{enviados} correo(s) enviado(s)</Badge>
              {h.respondio ? <Badge className="bg-green-500/15 font-normal text-green-700 dark:text-green-400">Respondió</Badge> : <Badge variant="outline" className="font-normal">Sin respuesta</Badge>}
              {h.plan && <Badge variant="outline" className="font-normal">{h.plan.activo ? `Automático ${h.plan.enviados}/${h.plan.max_envios} · cada ${h.plan.cada_dias} d` : `Automático terminado: ${h.plan.motivo_fin || "—"}`}</Badge>}
            </div>
            {eventos.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Todavía no hay nada en el historial.</p> : (
              <ul className="space-y-2">
                {eventos.map((e) => e.mail ? (
                  <li key={e.k} className={cn("rounded-lg border p-2.5 text-sm", e.mail.direccion === "entrada" ? "border-green-500/40 bg-green-500/5" : "bg-muted/20")}>
                    <button type="button" className="block w-full text-left" onClick={() => setAbierto(abierto === e.k ? null : e.k)}>
                      <div className="flex items-center gap-2 text-xs"><span className={cn("rounded px-1.5 py-0.5 font-medium", e.mail.direccion === "entrada" ? "bg-green-100 text-green-800" : "bg-emerald-100 text-emerald-800")}>{e.mail.direccion === "entrada" ? "Respondió" : "Enviado"}</span><span className="ml-auto text-muted-foreground">{fechaHoraCorta(e.en)}</span></div>
                      <p className="mt-1 font-medium">{e.mail.asunto || "(sin asunto)"}</p>
                    </button>
                    {abierto === e.k && <p className="mt-2 whitespace-pre-wrap border-t pt-2 text-xs text-muted-foreground">{e.mail.cuerpo || "(vacío)"}</p>}
                  </li>
                ) : (
                  <li key={e.k} className="rounded-lg border border-dashed p-2.5 text-sm">
                    <div className="flex items-center gap-2 text-xs"><span className="rounded bg-sky-100 px-1.5 py-0.5 font-medium text-sky-800">Nota</span><span className="ml-auto text-muted-foreground">{fechaHoraCorta(e.en)}</span></div>
                    <p className="mt-1">{ACCION[e.nota!.accion] || e.nota!.accion}{e.nota!.nota ? `: ${e.nota!.nota}` : ""} <span className="text-xs text-muted-foreground">· {(e.nota!.por || "").split("@")[0]}</span></p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Seguimiento de reuniones: las que pasaron sin anotar resultado y los que no se presentaron. Las acciones se hacen en la ficha (asistió / no se presentó / reprogramar). */
export default function SeguimientosPage() {
  const { admin } = useComercial();
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("no_presentados");
  const [ficha, setFicha] = useState<string | null>(null);
  const [auto, setAuto] = useState<{ activo: boolean; planes: Record<string, PlanAuto> }>({ activo: false, planes: {} });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [dlgAuto, setDlgAuto] = useState(false);
  const [cada, setCada] = useState(3);
  const [durante, setDurante] = useState(14);
  const [guardando, setGuardando] = useState(false);
  const [historial, setHistorial] = useState<string | null>(null);
  const [redactar, setRedactar] = useState<{ id: string; nombre: string } | null>(null);
  const [texto, setTexto] = useState("");

  const cargar = useCallback(async () => {
    try { setD(await apiComercial<Datos>("seguimientos-reunion")); apiComercial<{ activo: boolean; planes: Record<string, PlanAuto> }>("reuniones-cal/auto-estado").then(setAuto).catch(() => {}); setError(null); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  async function marcarCal(calId: string, resultado: "asistio" | "no_asistio") {
    try { await apiComercial(`reuniones-cal/${calId}/asistencia`, { metodo: "POST", cuerpo: { resultado } }); toast.success(resultado === "no_asistio" ? "Anotado: no se presentó" : "Anotado: se presentó"); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo anotar"); }
  }
  async function seguirCal(calId: string, accion: "contactado" | "cerrar") {
    const nota = accion === "contactado" ? window.prompt("¿Cómo le contactaste y qué dijo? (opcional)") : "";
    if (nota === null) return;
    try { await apiComercial(`reuniones-cal/${calId}/seguimiento`, { metodo: "POST", cuerpo: { accion, nota } }); toast.success(accion === "cerrar" ? "Seguimiento cerrado" : "Anotado: se volverá a mostrar en 3 días"); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo anotar"); }
  }

  async function guardarPlan(parar = false) {
    setGuardando(true);
    try {
      const r = await apiComercial<{ activados?: number; omitidos?: unknown[]; paradas?: number; max_envios?: number }>("reuniones-cal/automatizar", { metodo: "POST", cuerpo: parar ? { ids: [...sel], accion: "parar" } : { ids: [...sel], cada_dias: cada, durante_dias: durante } });
      toast.success(parar ? `Envío automático parado en ${r.paradas}` : `Plan guardado para ${r.activados} (hasta ${r.max_envios} correos cada uno)${(r.omitidos?.length || 0) ? `. Omitidos: ${r.omitidos!.length}` : ""}`);
      setDlgAuto(false); setSel(new Set()); await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo guardar"); } finally { setGuardando(false); }
  }
  const alternar = (id: string) => setSel((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const ahora = Date.now();
  const venc = (n: NoPresentado) => !n.proxima_llamada || new Date(n.proxima_llamada).getTime() <= ahora;
  const np = d?.no_presentados || [];
  const pm = d?.por_marcar || [];
  const cnp = d?.cal_no_presentados || [];
  const cvenc = cnp.filter((c) => !c.proxima || new Date(c.proxima).getTime() <= ahora);
  const vencidos = np.filter(venc);
  const q = texto.trim().toLowerCase();
  const coincide = (x: { empresa: string | null; contacto: string | null; telefono: string | null; email: string | null }) => !q || `${x.empresa || ""} ${x.contacto || ""} ${x.telefono || ""} ${x.email || ""}`.toLowerCase().includes(q);
  const filas = (vista === "por_marcar" ? [] : (vista === "vencidos" ? vencidos : np)).filter(coincide);
  const filasCal = (vista === "por_marcar" ? [] : (vista === "vencidos" ? cvenc : cnp)).filter((c) => coincide({ empresa: c.nombre, contacto: null, telefono: c.telefono, email: c.email }));
  const filasPm = vista === "por_marcar" ? pm.filter(coincide) : [];

  const tarjetas: { k: Vista; t: string; v: number; Ic: typeof Calendar; c: string }[] = [
    { k: "no_presentados", t: "No se presentaron", v: np.length + cnp.length, Ic: Calendar, c: "bg-rose-500/10 text-rose-600" },
    { k: "vencidos", t: "Toca contactar hoy", v: vencidos.length + cvenc.length, Ic: Clock, c: "bg-amber-500/10 text-amber-600" },
    { k: "por_marcar", t: "Reuniones sin anotar", v: pm.length, Ic: TickCircle, c: "bg-sky-500/10 text-sky-600" },
  ];
  const nombre = (x: { empresa: string | null; contacto: string | null }) => x.empresa || x.contacto || "Sin nombre";

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-xl font-semibold">Seguimientos de reuniones</h1>
        <p className="text-sm text-muted-foreground">Quién no se presentó y a quién hay que volver a escribir o llamar. Cada día aparecen aquí los que tocan. Abre la ficha para anotar qué pasó.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tarjetas.map(({ k, t, v, Ic, c }) => (
          <button key={k} type="button" onClick={() => setVista(k)} className={cn("rounded-xl text-left transition", vista === k && "ring-2 ring-primary/50")}>
            <Card size="sm"><CardContent className="flex items-center gap-3"><div className={cn("flex size-9 items-center justify-center rounded-lg", c)}><Ic className="size-4" /></div><div><p className="text-xl font-semibold leading-none tabular-nums">{d ? v : "—"}</p><p className="mt-1 text-xs text-muted-foreground">{t}</p></div></CardContent></Card>
          </button>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3">
          <Input className="h-8 w-72" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por empresa, nombre, teléfono o correo" />
          {!d ? <Skeleton className="h-24 w-full" /> : vista === "por_marcar" ? (
            filasPm.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No hay reuniones pasadas sin anotar. Todo al día.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Contacto</TableHead><TableHead>Reunión</TableHead><TableHead>Origen</TableHead>{admin && <TableHead>Agente</TableHead>}<TableHead /></TableRow></TableHeader>
                <TableBody>
                  {filasPm.map((m) => (
                    <TableRow key={m.clave}>
                      <TableCell><p className="font-medium">{nombre(m)}</p><p className="text-xs text-muted-foreground">{m.contacto && m.empresa ? m.contacto : ""} {m.telefono || m.email || ""}</p></TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fechaHoraCorta(m.cuando)}</TableCell>
                      <TableCell><Badge variant="outline" className="font-normal">{m.origen === "cal" ? "Cal.com" : "Panel"}</Badge></TableCell>
                      {admin && <TableCell className="text-xs text-muted-foreground">{(m.asignado_a || "").split("@")[0]}</TableCell>}
                      <TableCell className="text-right"><div className="flex flex-wrap justify-end gap-1.5">
                        {m.cal_id && <><Button size="sm" variant="outline" onClick={() => void marcarCal(m.cal_id!, "asistio")}>Se presentó</Button><Button size="sm" variant="destructive" onClick={() => void marcarCal(m.cal_id!, "no_asistio")}>No se presentó</Button></>}
                        {m.contacto_id && <Button size="sm" variant={m.cal_id ? "ghost" : "default"} onClick={() => setFicha(m.contacto_id!)}>{m.cal_id ? "Ficha" : "Anotar qué pasó"}</Button>}
                      </div></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : filas.length === 0 ? (filasCal.length > 0 ? null : <p className="py-6 text-center text-sm text-muted-foreground">{vista === "vencidos" ? "Hoy no toca contactar a nadie." : "Nadie pendiente: cuando marques «No asistió» en una reunión, aparecerá aquí."}</p>) : (
            <Table>
              <TableHeader><TableRow><TableHead>Contacto</TableHead><TableHead>No se presentó</TableHead><TableHead>Volver a contactar</TableHead><TableHead className="text-right">Intentos</TableHead>{admin && <TableHead>Agente</TableHead>}<TableHead /></TableRow></TableHeader>
              <TableBody>
                {filas.map((n) => (
                  <TableRow key={n.contacto_id}>
                    <TableCell><p className="font-medium">{nombre(n)}</p><p className="text-xs text-muted-foreground">{n.contacto && n.empresa ? n.contacto + " · " : ""}{n.telefono || n.email || ""}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fechaHoraCorta(n.no_asistio_en)}<span className="ml-1 text-xs text-muted-foreground">(hace {n.dias} d)</span></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{n.proxima_llamada ? fechaHoraCorta(n.proxima_llamada) : <span className="text-muted-foreground">Sin fecha</span>}{venc(n) && <Badge className="ml-2 bg-amber-500/15 font-normal text-amber-700 dark:text-amber-400">Toca ya</Badge>}</TableCell>
                    <TableCell className="text-right tabular-nums">{n.intentos}{n.intentos >= 3 && <span className="ml-1 text-xs text-muted-foreground">· valorar cerrar</span>}</TableCell>
                    {admin && <TableCell className="text-xs text-muted-foreground">{(n.asignado_a || "").split("@")[0]}</TableCell>}
                    <TableCell className="text-right"><Button size="sm" className="gap-1" onClick={() => setFicha(n.contacto_id)}><Call className="size-3.5" /> Abrir ficha</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {vista !== "por_marcar" && filasCal.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-muted-foreground">RESERVAS DE CAL.COM QUE NO SE PRESENTARON</p>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {sel.size > 0 && <span className="text-xs text-muted-foreground">{sel.size} elegidos</span>}
                  <Button size="sm" disabled={sel.size === 0} onClick={() => setDlgAuto(true)}>Automatizar envíos</Button>
                  <Button size="sm" variant="outline" disabled={sel.size === 0 || guardando} onClick={() => void guardarPlan(true)}>Parar automático</Button>
                </div>
              </div>
              {!auto.activo && <p className="rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300">El envío automático está desactivado en el servidor: puedes preparar los planes, pero no saldrá ningún correo hasta que se active.</p>}
              <Table>
                <TableHeader><TableRow><TableHead className="w-8"><Checkbox checked={filasCal.length > 0 && filasCal.every((c) => sel.has(c.cal_id))} onCheckedChange={(v) => setSel(v ? new Set(filasCal.map((c) => c.cal_id)) : new Set())} aria-label="Elegir todos" /></TableHead><TableHead>Contacto</TableHead><TableHead>Reunión</TableHead><TableHead>Volver a contactar</TableHead><TableHead>Automático</TableHead><TableHead className="text-right">Intentos</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {filasCal.map((c) => {
                    const toca = !c.proxima || new Date(c.proxima).getTime() <= ahora;
                    return (
                      <TableRow key={c.cal_id} className="cursor-pointer" onClick={() => setHistorial(c.cal_id)}>
                        <TableCell onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(c.cal_id)} onCheckedChange={() => alternar(c.cal_id)} aria-label="Elegir" /></TableCell>
                        <TableCell><p className="font-medium">{c.nombre || c.email || "Sin nombre"}</p><p className="text-xs text-muted-foreground">{[c.telefono, c.email].filter(Boolean).join(" · ")}</p>{c.notas && <p className="max-w-xs truncate text-xs italic text-muted-foreground" title={c.notas}>&quot;{c.notas}&quot;</p>}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm">{fechaHoraCorta(c.inicio)}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm">{c.proxima ? fechaHoraCorta(c.proxima) : "—"}{toca && <Badge className="ml-2 bg-amber-500/15 font-normal text-amber-700 dark:text-amber-400">Toca ya</Badge>}</TableCell>
                        <TableCell className="text-xs">{(() => { const p = auto.planes[c.cal_id]; if (!p) return <span className="text-muted-foreground">—</span>; if (p.activo) return <span>{p.enviados}/{p.max_envios} · cada {p.cada_dias} d<br /><span className="text-muted-foreground">hasta {fechaHoraCorta(p.hasta).split(",")[0]}{auto.activo ? "" : " · en pausa"}</span></span>; return <span className="text-muted-foreground">Terminado: {p.motivo_fin || "—"}</span>; })()}</TableCell>
                        <TableCell className="text-right tabular-nums">{c.intentos}{c.intentos >= 3 && <span className="ml-1 text-xs text-muted-foreground">· valorar cerrar</span>}</TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}><div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setRedactar({ id: c.cal_id, nombre: c.nombre || c.email || "este contacto" })}>Redactar correo</Button>
                          <Button size="sm" onClick={() => void seguirCal(c.cal_id, "contactado")}>Ya le contacté</Button>
                          <Button size="sm" variant="ghost" onClick={() => void seguirCal(c.cal_id, "cerrar")}>Cerrar</Button>
                        </div></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog open={dlgAuto} onOpenChange={setDlgAuto}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Automatizar envíos</DialogTitle>
          <DialogDescription>{sel.size} persona(s) elegida(s). Se les enviará un correo y luego recordatorios más cortos, redactados con su reserva.</DialogDescription>
          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between gap-3">Enviar un correo cada
              <select className="h-8 rounded-md border bg-background px-2" value={cada} onChange={(e) => setCada(Number(e.target.value))}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n} día{n > 1 ? "s" : ""}</option>)}</select>
            </label>
            <label className="flex items-center justify-between gap-3">Durante
              <select className="h-8 rounded-md border bg-background px-2" value={durante} onChange={(e) => setDurante(Number(e.target.value))}>{[3, 7, 14, 21, 30].map((n) => <option key={n} value={n}>{n} días</option>)}</select>
            </label>
            <p className="rounded-md bg-muted/40 p-2 text-xs">Saldrán como máximo <b>{Math.min(6, Math.floor(durante / cada) + 1)}</b> correos a cada persona, solo de lunes a viernes entre las 9:00 y las 19:00. Se para solo si responde, reagenda, pide la baja o cierras el seguimiento.</p>
            {!auto.activo && <p className="text-xs text-amber-700 dark:text-amber-400">Ahora mismo el envío automático está desactivado en el servidor: el plan se guarda pero no sale nada.</p>}
            <div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => setDlgAuto(false)}>Cancelar</Button><Button size="sm" disabled={guardando} onClick={() => void guardarPlan(false)}>{guardando ? "Guardando…" : "Guardar plan"}</Button></div>
          </div>
        </DialogContent>
      </Dialog>
      {historial && <HistorialDialog calId={historial} onCerrar={() => setHistorial(null)} />}
      {redactar && <BorradorCorreo calId={redactar.id} nombre={redactar.nombre} onCerrar={() => setRedactar(null)} onEnviado={() => { setRedactar(null); void cargar(); }} />}
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDown2, Message, SearchNormal1, Sms } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PanelMensajes } from "./panel-mensajes";
import { CorreosCrm } from "./correos-crm";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnadirDato, BotonLlamar, FichaContacto, type InfoContacto, type TipoDato } from "../ficha-contacto";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial } from "@/lib/comercial";
import { TablaEnvios, useResumenEnvios } from "../resumen-envios";
import { cn } from "@/lib/utils";

interface LeadInstagram {
  n: number;
  nota: number;
  usuario: string;
  nombre: string;
  tipo?: string;
  nicho?: string;
  pais?: string;
  email?: string;
  telefono?: string;
  whatsapp?: string;
  web?: string;
  direccion?: string;
  comentario?: string;
  comentario_url?: string;
  reel?: string;
  creador?: string;
  mensaje?: string;
  contactar?: string;
  seguidores?: string;
  oficio?: string;
  bio?: string;
  otros_emails?: string;
  info?: InfoContacto | null;
  otros_telefonos?: string;
  pidio_palabra?: string;
  fecha_comentario?: string;
  perfil?: string;
  origen?: string;
}
interface EntradaEstado { estado: string; nota?: string; por?: string; en?: string; historial?: { estado: string; nota?: string; por?: string; en?: string }[] }
interface Respuesta { ok: boolean; origen: string | null; importado: string | null; actualizado_en: string | null; leads: LeadInstagram[]; estados: Record<string, EntradaEstado> }

const ESTADOS_IG: { k: string; t: string; color: string }[] = [
  { k: "pendiente", t: "Pendiente", color: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  { k: "contactado", t: "Ya contactado", color: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  { k: "dm_enviado", t: "Mensaje de Instagram enviado", color: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-400" },
  { k: "whatsapp_enviado", t: "WhatsApp enviado", color: "bg-teal-500/10 text-teal-700 dark:text-teal-400" },
  { k: "correo_enviado", t: "Correo enviado", color: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400" },
  { k: "no_contesta", t: "No contesta", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  { k: "volver_a_llamar", t: "Volver a contactar", color: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  { k: "interesado", t: "Interesado", color: "bg-green-500/10 text-green-700 dark:text-green-400" },
  { k: "reunion", t: "Reunión agendada", color: "bg-violet-500/10 text-violet-700 dark:text-violet-400" },
  { k: "ganado", t: "Venta cerrada", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  { k: "no_interesa", t: "No le interesa", color: "bg-red-500/10 text-red-700 dark:text-red-400" },
  { k: "perdido", t: "Perdido", color: "bg-red-500/10 text-red-700 dark:text-red-400" },
];
const infoEstado = (k?: string) => ESTADOS_IG.find((e) => e.k === (k || "pendiente")) ?? ESTADOS_IG[0];
const tieneContacto = (l: LeadInstagram) => !!(l.email || l.telefono || l.whatsapp || l.info?.email || l.info?.telefono || l.info?.whatsapp || l.info?.emails?.length || l.info?.telefonos?.length || l.info?.manual?.email?.length || l.info?.manual?.telefono?.length || l.info?.manual?.whatsapp?.length);
const DATOS_FILTRO = [
  { k: "email", t: "Email" }, { k: "telefono", t: "Teléfono" }, { k: "whatsapp", t: "WhatsApp" }, { k: "web", t: "Web" }, { k: "direccion", t: "Dirección" },
] as const;
type DatoK = (typeof DATOS_FILTRO)[number]["k"];
const tieneDato = (l: LeadInstagram, k: DatoK): boolean => {
  const i = l.info; const m = i?.manual;
  switch (k) {
    case "email": return !!(l.email || i?.email || i?.emails?.length || m?.email?.length);
    case "telefono": return !!(l.telefono || i?.telefono || i?.telefonos?.length || m?.telefono?.length);
    case "whatsapp": return !!(l.whatsapp || i?.whatsapp || m?.whatsapp?.length);
    case "web": return !!(l.web || i?.web || m?.web?.length);
    case "direccion": return !!(l.direccion || i?.direccion || i?.ciudad);
  }
};
/** Marca del correo automático (lo avisa el CRM de correos al enviar): «Correo enviado», aperturas, rebote, baja o respuesta. */
function InsigniaCorreo({ c }: { c?: InfoContacto["correo_crm"] }) {
  if (!c?.estado) return null;
  const mapa: Record<string, { t: string; color: string }> = {
    enviado: { t: "Correo enviado", color: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400" },
    "respondió": { t: "Respondió al correo", color: "bg-green-500/10 text-green-700 dark:text-green-400" },
    rebotado: { t: "Correo rebotó", color: "bg-red-500/10 text-red-700 dark:text-red-400" },
    baja: { t: "Se dio de baja", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  };
  const m = mapa[c.estado] ?? { t: `Correo: ${c.estado}`, color: "bg-slate-500/10 text-slate-600" };
  const extra = [c.aperturas ? `${c.aperturas} ${c.aperturas === 1 ? "apertura" : "aperturas"}` : "", c.clics ? `${c.clics} ${c.clics === 1 ? "clic" : "clics"}` : ""].filter(Boolean).join(" · ");
  const detalle = [c.asunto ? `Asunto: ${c.asunto}` : "", c.ultimo_envio_en ? `Enviado: ${new Date(c.ultimo_envio_en).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}` : "", c.enviados && c.enviados > 1 ? `${c.enviados} correos enviados` : "", extra, c.campana ? `Campaña: ${c.campana}` : ""].filter(Boolean).join("\n");
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", m.color)} title={detalle || undefined}>✉ {m.t}{extra ? ` · ${extra}` : ""}</span>;
}
const fechaCorta = (iso?: string) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

const colorNota = (n: number) => (n >= 60 ? "bg-green-500/10 text-green-700 dark:text-green-400" : n >= 30 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300");

function Dato({ etiqueta, valor }: { etiqueta: string; valor?: string }) {
  if (!valor) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm break-words">{valor}</dd>
    </div>
  );
}

function fechaOrden(f?: string): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/.exec(f || "");
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0;
}

const numSeguidores = (s?: string) => parseInt((s || "").replace(/\./g, "").replace(/,.*$/, ""), 10) || 0;
const fmtMiles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

type Col = "nota" | "estado" | "cuenta" | "tipo" | "pais" | "contacto" | "comento" | "reel" | "seguidores" | "fecha";
const COLUMNAS: { k: Col; t: string }[] = [
  { k: "nota", t: "Nota" }, { k: "cuenta", t: "Cuenta" }, { k: "estado", t: "Estado" }, { k: "tipo", t: "Tipo / nicho" }, { k: "pais", t: "País" },
  { k: "contacto", t: "Contacto" }, { k: "comento", t: "Comentó" }, { k: "reel", t: "Reel" }, { k: "seguidores", t: "Seguidores" }, { k: "fecha", t: "Fecha" },
];
const valorCol = (l: LeadInstagram, k: Col, estado: string): string | number => {
  switch (k) {
    case "estado": return ESTADOS_IG.findIndex((e) => e.k === estado);
    case "nota": return l.nota;
    case "cuenta": return (l.nombre || l.usuario).toLowerCase();
    case "tipo": return (l.tipo || "").toLowerCase();
    case "pais": return (l.pais || "").toLowerCase();
    case "contacto": return (l.email || l.telefono || "").toLowerCase();
    case "comento": return (l.comentario || "").toLowerCase();
    case "reel": return (l.creador || "").toLowerCase();
    case "seguidores": return numSeguidores(l.seguidores);
    case "fecha": return fechaOrden(l.fecha_comentario);
  }
};

/** Cuentas de Instagram que comentaron una palabra en los reels de las marcas de automatizaciones (creados desde «Reels virales»). */
const CANAL_K = { whatsapp_enviado: "whatsapp", correo_enviado: "correo", dm_enviado: "dm" } as const;

export function LeadsInstagramVista({ vista }: { vista: "con" | "sin" }) {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscar, setBuscar] = useState("");
  const [creador, setCreador] = useState("");
  const [pais, setPais] = useState("");
  const [tipo, setTipo] = useState("");
  const [datosSel, setDatosSel] = useState<DatoK[]>([]);
  const [soloPalabra, setSoloPalabra] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("");
  const [enviadoPor, setEnviadoPor] = useState("");
  const [filtroEnvio, setFiltroEnvio] = useState<"" | "whatsapp_enviado" | "correo_enviado" | "dm_enviado">("");
  const [estados, setEstados] = useState<Record<string, EntradaEstado>>({});
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [orden, setOrden] = useState<{ col: Col; asc: boolean }>({ col: "nota", asc: false });
  const [porPagina, setPorPagina] = useState(25);
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState<LeadInstagram | null>(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () => apiComercial<Respuesta>("leads-instagram")
      .then((d) => { if (vivo) { setDatos(d); setEstados(d.estados || {}); setError(null); } })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    cargar();
    const t = setInterval(cargar, 5 * 60 * 1000); // se vuelve a leer por si otro agente crea leads
    return () => { vivo = false; clearInterval(t); };
  }, []);

  const estadoDe = (l: LeadInstagram) => estados[l.usuario]?.estado || "pendiente";
  const unicos = (f: (l: LeadInstagram) => string | undefined) => [...new Set((datos?.leads ?? []).map(f).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "es"));
  const creadores = useMemo(() => unicos((l) => l.creador), [datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const paises = useMemo(() => unicos((l) => l.pais), [datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const tipos = useMemo(() => unicos((l) => l.tipo), [datos]); // eslint-disable-line react-hooks/exhaustive-deps

  // Envíos: cuántos leads han recibido cada tipo de mensaje ALGUNA VEZ (aunque después cambiaran de estado), cuántos hoy / últimos 7 días y quién los marcó.
  // WhatsApp y mensaje de Instagram los marca una persona a mano; el correo lo marca el CRM de correos al enviar (o también a mano).
  const resumenEnvios = useResumenEnvios();
  const envios = useMemo(() => {
    const hoyMadrid = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
    const hace7 = Date.now() - 7 * 86400000;
    const tipos = ["whatsapp_enviado", "correo_enviado", "dm_enviado"] as const;
    const r = Object.fromEntries(tipos.map((k) => [k, { total: 0, hoy: 0, semana: 0, porPersona: {} as Record<string, number>, quienes: new Set<string>(), nombrePorLead: {} as Record<string, string> }])) as Record<(typeof tipos)[number], { total: number; hoy: number; semana: number; porPersona: Record<string, number>; quienes: Set<string>; nombrePorLead: Record<string, string> }>;
    for (const l of datos?.leads ?? []) {
      const e = estados[l.usuario];
      const entradas = e ? [{ estado: e.estado, por: e.por, en: e.en }, ...(e.historial || [])] : [];
      for (const k of tipos) {
        const marcas = entradas.filter((x) => x.estado === k);
        const crm = k === "correo_enviado" && (l.info?.correo_crm?.enviados ?? 0) > 0 ? l.info?.correo_crm?.primer_envio_en : undefined;
        if (!marcas.length && !crm) continue;
        const primera = marcas.map((x) => x.en).filter((x): x is string => !!x).sort()[0] || crm;
        const quien = marcas.find((x) => x.por)?.por || (crm ? "CRM de correos" : "");
        r[k].total += 1;
        r[k].quienes.add(l.usuario);
        const evCrm = k === "correo_enviado" ? (l.info?.correo_crm?.eventos || []).filter((x) => x.e === "enviado") : [];
        if (evCrm.length) {
          for (const ev of evCrm) {
            if (new Date(ev.f).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) === hoyMadrid) r[k].hoy += 1;
            if (new Date(ev.f).getTime() >= hace7) r[k].semana += 1;
          }
        } else if (primera) {
          if (new Date(primera).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) === hoyMadrid) r[k].hoy += 1;
          if (new Date(primera).getTime() >= hace7) r[k].semana += 1;
        }
        const nombre = quien ? quien.replace(/@.*/, "") : "sin indicar";
        r[k].nombrePorLead[l.usuario] = nombre;
        r[k].porPersona[nombre] = (r[k].porPersona[nombre] || 0) + 1;
      }
    }
    return r;
  }, [datos, estados]);

  const personasEnvio = useMemo(() => [...new Set(Object.values(envios).flatMap((x) => Object.keys(x.porPersona)))].sort((a, b) => a.localeCompare(b, "es")), [envios]);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const f = (datos?.leads ?? []).filter((l) => {
      if (creador && l.creador !== creador) return false;
      if (pais && l.pais !== pais) return false;
      if (tipo && l.tipo !== tipo) return false;
      if (filtroEstado && estadoDe(l) !== filtroEstado) return false;
      if (filtroEnvio && !envios[filtroEnvio].quienes.has(l.usuario)) return false;
      if (enviadoPor && !(filtroEnvio ? [filtroEnvio] : (["whatsapp_enviado", "correo_enviado", "dm_enviado"] as const)).some((k) => envios[k].nombrePorLead[l.usuario] === enviadoPor)) return false;
      if (datosSel.some((k) => !tieneDato(l, k))) return false;
      if (soloPalabra && l.pidio_palabra !== "sí") return false;
      if (!q) return true;
      return [l.usuario, l.nombre, l.pais, l.nicho, l.tipo, l.comentario, l.email, l.telefono, l.bio].some((v) => (v || "").toLowerCase().includes(q));
    });
    const dir = orden.asc ? 1 : -1;
    return f.sort((a, b) => {
      const x = valorCol(a, orden.col, estadoDe(a)), y = valorCol(b, orden.col, estadoDe(b));
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es");
      return c * dir || a.n - b.n;
    });
  }, [datos, estados, envios, filtroEnvio, enviadoPor, buscar, creador, pais, tipo, filtroEstado, vista, datosSel, soloPalabra, orden]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setPagina(1); }, [buscar, creador, pais, tipo, filtroEstado, filtroEnvio, enviadoPor, vista, datosSel, soloPalabra, orden, porPagina]);
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const lista = filtrados.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);
  const ordenarPor = (col: Col) => setOrden((o) => (o.col === col ? { col, asc: !o.asc } : { col, asc: col !== "nota" && col !== "seguidores" && col !== "fecha" }));

  async function guardarEstado(l: LeadInstagram, estado: string, notaTexto = "") {
    setGuardando(true);
    try {
      const d = await apiComercial<{ estado: EntradaEstado }>("leads-instagram/estado", { metodo: "POST", cuerpo: { cuenta: l.usuario, estado, nota: notaTexto } });
      setEstados((e) => ({ ...e, [l.usuario]: d.estado }));
      setNota("");
      toast.success(`${l.usuario}: ${infoEstado(estado).t}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function recargarLeads(usuario: string) {
    const d = await apiComercial<Respuesta>("leads-instagram");
    setDatos(d); setEstados(d.estados || {});
    const l = d.leads.find((x) => x.usuario === usuario);
    if (l) setAbierto(l);
  }
  async function anadirDato(usuario: string, tipo: TipoDato, valor: string, etiqueta: string): Promise<boolean> {
    try {
      await apiComercial("ig/leads/dato", { metodo: "POST", cuerpo: { usuario, tipo, valor, etiqueta } });
      toast.success("Dato añadido");
      await recargarLeads(usuario);
      return true;
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo añadir"); return false; }
  }
  async function eliminarLead(l: LeadInstagram) {
    if (!window.confirm(`¿Eliminar el lead ${l.usuario}?`) || !window.confirm("¿Seguro? Se borra el lead y su historial de mensajes y no se puede deshacer.")) return;
    try {
      await apiComercial("leads-instagram/eliminar", { metodo: "POST", cuerpo: { cuenta: l.usuario } });
      toast.success("Lead eliminado");
      setAbierto(null);
      setDatos((d) => (d ? { ...d, leads: d.leads.filter((x) => x.usuario !== l.usuario) } : d));
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo eliminar"); }
  }
  async function quitarDato(usuario: string, tipo: TipoDato, valor: string) {
    try {
      await apiComercial("ig/leads/dato-quitar", { metodo: "POST", cuerpo: { usuario, tipo, valor } });
      await recargarLeads(usuario);
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo quitar"); }
  }

  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); toast.success("Copiado"); } catch { toast.error("No se pudo copiar"); }
  }

  const conContacto = (datos?.leads ?? []).filter(tieneContacto).length;


  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Leads de Instagram</h1>
        <p className="text-sm text-muted-foreground">Contactos que has pasado a lead desde «Reels virales». Aquí les haces el seguimiento: ya contactado, interesado, reunión…</p>
      </div>

      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!datos && !error && <Skeleton className="h-64 w-full" />}

      {datos && (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {([
              ["whatsapp_enviado", "WhatsApp enviados", "marcados a mano", "bg-teal-500/10 text-teal-600 dark:text-teal-400", Message],
              ["correo_enviado", "Correos enviados", "CRM de correos", "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400", Sms],
              ["dm_enviado", "Mensajes de Instagram", "marcados a mano", "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400", Message],
            ] as const).map(([k, t, sub, color, Icono]) => (
              <button
                key={k}
                type="button"
                aria-pressed={filtroEnvio === k}
                title={filtroEnvio === k ? "Quitar el filtro" : "Ver solo estos leads"}
                onClick={() => setFiltroEnvio(filtroEnvio === k ? "" : k)}
                className={cn("flex items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/40", filtroEnvio === k && "ring-2 ring-primary/50")}
              >
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-md", color)}><Icono className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-xs text-muted-foreground">{t}</span>
                  <span className="block text-2xl leading-tight font-semibold tabular-nums">{resumenEnvios ? resumenEnvios.total[CANAL_K[k]].total : "…"}</span>
                  <span className="block text-xs text-muted-foreground">Hoy {resumenEnvios ? resumenEnvios.total[CANAL_K[k]].hoy : "…"} · últimos 7 días {resumenEnvios ? resumenEnvios.total[CANAL_K[k]].s7 : "…"}</span>
                  <span className="block text-[11px] text-muted-foreground">{envios[k].total} leads distintos · pulsa para verlos</span>
                </span>
              </button>
            ))}
          </div>
          <TablaEnvios datos={resumenEnvios} />
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <SearchNormal1 className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar por usuario, nombre, país…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
            </div>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} aria-label="Estado">
              <option value="">Todos los estados</option>
              {ESTADOS_IG.map((x) => <option key={x.k} value={x.k}>{x.t}</option>)}
            </select>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={creador} onChange={(e) => setCreador(e.target.value)} aria-label="Reel">
              <option value="">Todos los reels</option>
              {creadores.map((c) => <option key={c} value={c}>@{c}</option>)}
            </select>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={pais} onChange={(e) => setPais(e.target.value)} aria-label="País">
              <option value="">Todos los países</option>
              {paises.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="h-9 max-w-52 rounded-md border border-input bg-background px-2 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de cuenta">
              <option value="">Todos los tipos</option>
              {tipos.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={enviadoPor} onChange={(e) => setEnviadoPor(e.target.value)} aria-label="Enviado por" title="Ver solo lo enviado por esa persona o por el CRM de correos">
              <option value="">Enviado por: todos</option>
              {personasEnvio.map((p) => <option key={p} value={p}>{p === "CRM de correos" ? "CRM de correos (automático)" : p}</option>)}
            </select>
            <span className="flex flex-wrap items-center gap-1 text-sm"><span className="text-xs text-muted-foreground">Que tengan:</span>
              {DATOS_FILTRO.map((d) => (
                <Button key={d.k} size="sm" variant={datosSel.includes(d.k) ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setDatosSel((x) => (x.includes(d.k) ? x.filter((y) => y !== d.k) : [...x, d.k]))}>{d.t}</Button>
              ))}
              {datosSel.length > 0 && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setDatosSel([])}>Quitar</Button>}
            </span>
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={soloPalabra} onChange={(e) => setSoloPalabra(e.target.checked)} /> Pidió la palabra</label>
            <span className="ml-auto text-xs text-muted-foreground">{filtrados.length} de {datos.leads.length} · {conContacto} con email o teléfono{datos.actualizado_en ? ` · actualizado ${new Date(datos.actualizado_en).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (se actualiza sola cada 30 min)` : ""}</span>
          </div>

          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  {COLUMNAS.map(({ k, t }) => (
                    <th key={k} className="px-3 py-2" aria-sort={orden.col === k ? (orden.asc ? "ascending" : "descending") : "none"}>
                      <button type="button" className={cn("inline-flex items-center gap-1 hover:text-foreground", orden.col === k && "font-semibold text-foreground")} onClick={() => ordenarPor(k)}>
                        {t}
                        {orden.col === k ? (orden.asc ? <ArrowDown2 className="size-3 rotate-180" /> : <ArrowDown2 className="size-3" />) : <span className="inline-flex flex-col opacity-40"><ArrowDown2 className="-mb-1 size-2.5 rotate-180" /><ArrowDown2 className="size-2.5" /></span>}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.map((l) => (
                  <tr key={l.usuario} className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => setAbierto(l)}>
                    <td className="px-3 py-2"><span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(l.nota))}>{l.nota}</span></td>
                    <td className="max-w-56 px-3 py-2"><div className="truncate font-medium" title={l.nombre}>{l.nombre}</div><div className="text-xs text-muted-foreground">{l.usuario}</div></td>
                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", infoEstado(estadoDe(l)).color)} title={estados[l.usuario]?.por ? `${estados[l.usuario]?.por} · ${fechaCorta(estados[l.usuario]?.en)}` : undefined}>{infoEstado(estadoDe(l)).t}</span>
                        <InsigniaCorreo c={l.info?.correo_crm} />
                      </div>
                    </td>
                    <td className="max-w-44 px-3 py-2"><div className="truncate">{l.tipo || "—"}</div><div className="truncate text-xs text-muted-foreground">{l.nicho || ""}</div></td>
                    <td className="whitespace-nowrap px-3 py-2">{l.pais || "—"}</td>
                    <td className="max-w-52 px-3 py-2"><div className="truncate">{l.email || "—"}</div><div className="text-xs text-muted-foreground">{l.telefono || ""}{(l.telefono || l.whatsapp) && <BotonLlamar tel={l.telefono || l.whatsapp!} i={{ ...(l.info || {}), whatsapp: l.whatsapp || l.info?.whatsapp, web: l.web || l.info?.web }} nombre={l.nombre} />}</div></td>
                    <td className="px-3 py-2">{l.comentario || "—"}{l.pidio_palabra === "sí" && <span className="ml-1 text-xs text-green-600">✓ palabra</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2">{l.creador ? `@${l.creador}` : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{l.seguidores ? fmtMiles(numSeguidores(l.seguidores)) : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs">{l.fecha_comentario || "—"}</td>
                  </tr>
                ))}
                {!lista.length && <tr><td colSpan={10} className="px-3 py-8 text-center text-muted-foreground">No hay leads con esos filtros. Los leads nuevos se crean desde «Reels virales» (botón «Crear lead»).</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <label className="flex items-center gap-2 text-muted-foreground">
              Mostrar
              <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))}>
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              por página
            </label>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">{filtrados.length ? `${(paginaActual - 1) * porPagina + 1}–${Math.min(paginaActual * porPagina, filtrados.length)} de ${filtrados.length}` : "0 resultados"}</span>
              <Button size="sm" variant="outline" disabled={paginaActual <= 1} onClick={() => setPagina(paginaActual - 1)}>Anterior</Button>
              <span className="tabular-nums text-muted-foreground">Página {paginaActual} de {totalPaginas}</span>
              <Button size="sm" variant="outline" disabled={paginaActual >= totalPaginas} onClick={() => setPagina(paginaActual + 1)}>Siguiente</Button>
            </div>
          </div>
        </>
      )}

      <Dialog open={abierto != null} onOpenChange={(o) => { if (!o) setAbierto(null); }}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          {abierto && (
            <>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2 pr-8">
                <div className="min-w-0 flex-1">
                  <DialogTitle className="text-lg leading-tight">{abierto.nombre}</DialogTitle>
                  <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{abierto.usuario}</span>
                    <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(abierto.nota))}>Nota {abierto.nota}</span>
                    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", infoEstado(estadoDe(abierto)).color)}>{infoEstado(estadoDe(abierto)).t}</span>
                    <InsigniaCorreo c={abierto.info?.correo_crm} />
                  </DialogDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {abierto.perfil && <Button size="sm" nativeButton={false} render={<a href={abierto.perfil} target="_blank" rel="noreferrer" />}>Abrir perfil</Button>}
                  {abierto.comentario_url && <Button size="sm" variant="outline" nativeButton={false} render={<a href={abierto.comentario_url} target="_blank" rel="noreferrer" />}>Ver comentario</Button>}
                  {abierto.reel && <Button size="sm" variant="outline" nativeButton={false} render={<a href={abierto.reel} target="_blank" rel="noreferrer" />}>Ver reel</Button>}
                </div>
              </div>

              <Tabs defaultValue="informacion" className="mt-1">
                <TabsList>
                  <TabsTrigger value="informacion">Información</TabsTrigger>
                  <TabsTrigger value="mensajes" className="gap-1.5"><Message className="size-4" /> Mensajes</TabsTrigger>
                  <TabsTrigger value="correos" className="gap-1.5"><Sms className="size-4" /> Correos del CRM</TabsTrigger>
                  <TabsTrigger value="seguimiento">Seguimiento</TabsTrigger>
                </TabsList>
                <TabsContent value="informacion" className="@container pt-4">
                  <div className="grid gap-4 @2xl:grid-cols-2">
                    <div className="min-w-0 space-y-4">
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Sobre la cuenta</h3>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border bg-muted/20 p-3">
                      <Dato etiqueta="Tipo de cuenta" valor={abierto.tipo} />
                      <Dato etiqueta="Nicho" valor={abierto.nicho} />
                      <Dato etiqueta="Oficio" valor={abierto.oficio} />
                      <Dato etiqueta="País" valor={abierto.pais} />
                      <Dato etiqueta="Seguidores" valor={abierto.seguidores ? fmtMiles(numSeguidores(abierto.seguidores)) : undefined} />
                      <Dato etiqueta="Cómo contactar" valor={abierto.contactar} />
                      <Dato etiqueta="Reel de" valor={abierto.creador ? `@${abierto.creador}` : undefined} />
                      <Dato etiqueta="Fecha del comentario" valor={abierto.fecha_comentario} />
                    </dl>
                    {abierto.bio && <p className="rounded-xl border bg-muted/20 p-3 text-sm whitespace-pre-line">{abierto.bio}</p>}
                  </section>

                  {abierto.comentario && (
                    <section className="space-y-2">
                      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Lo que comentó</h3>
                      <blockquote className="rounded-xl border-l-4 border-primary/40 bg-muted/20 p-3 text-sm italic">“{abierto.comentario}”</blockquote>
                    </section>
                  )}

                    </div>
                    <div className="min-w-0 space-y-4">
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Datos de contacto</h3>
                    {abierto.info
                      ? <FichaContacto i={abierto.info} quitar={(tp, v) => void quitarDato(abierto.usuario, tp, v)} />
                      : (
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border bg-muted/20 p-3">
                          <Dato etiqueta="Email" valor={abierto.email} />
                          <Dato etiqueta="Teléfono" valor={abierto.telefono} />
                          <Dato etiqueta="WhatsApp" valor={abierto.whatsapp} />
                          <Dato etiqueta="Web" valor={abierto.web} />
                          <Dato etiqueta="Dirección" valor={abierto.direccion} />
                          <Dato etiqueta="Otros emails" valor={abierto.otros_emails} />
                          <Dato etiqueta="Otros teléfonos" valor={abierto.otros_telefonos} />
                        </dl>
                      )}
                    <div className="text-xs"><AnadirDato onAnadir={(tp, v, et) => anadirDato(abierto.usuario, tp, v, et)} /></div>
                  </section>
                      {abierto.origen === "reel" && (
                        <div className="rounded-xl border border-destructive/30 p-3">
                          <p className="mb-2 text-xs text-muted-foreground">Si este lead no sirve, puedes quitarlo de la lista.</p>
                          <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => void eliminarLead(abierto)}>Eliminar lead</Button>
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="mensajes" className="pt-4">
                  <PanelMensajes key={abierto.usuario} cuenta={abierto.usuario} mensajeBase={abierto.mensaje} perfil={abierto.perfil}
                    emailsLead={[...new Set([abierto.email, ...((abierto.info?.emails as Array<{ email?: string } | string> | undefined) ?? []).map((x) => (typeof x === "string" ? x : x?.email)), ...(abierto.info?.email ? [abierto.info.email] : [])].filter((x): x is string => !!x && x.includes("@")))]}
                    telefonosLead={[...new Set([abierto.whatsapp, abierto.telefono, abierto.info?.whatsapp, abierto.info?.telefono].filter((x): x is string => !!x))]}
                    onEnviado={(e) => setEstados((x) => ({ ...x, [abierto.usuario]: e as EntradaEstado }))}
                    onMarcar={(k, n) => void guardarEstado(abierto, k, n)} />
                </TabsContent>
                <TabsContent value="correos" className="pt-4">
                  <CorreosCrm key={abierto.usuario} cuenta={abierto.usuario} nombre={abierto.nombre} />
                </TabsContent>
                <TabsContent value="seguimiento" className="pt-4">
                  <section className="space-y-3 rounded-xl border p-3">
                    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Seguimiento</h3>
                    {[{ t: "Envíos", ks: ["pendiente", "contactado", "dm_enviado", "whatsapp_enviado", "correo_enviado"] }, { t: "Respuesta del lead", ks: ["no_contesta", "volver_a_llamar", "interesado", "reunion", "ganado", "no_interesa", "perdido"] }].map((g) => (
                      <div key={g.t} className="space-y-1.5">
                        <p className="text-xs text-muted-foreground">{g.t}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {ESTADOS_IG.filter((x) => g.ks.includes(x.k)).map((x) => (
                            <Button key={x.k} size="sm" variant={estadoDe(abierto) === x.k ? "default" : "outline"} className="h-7 px-2 text-xs" disabled={guardando} onClick={() => guardarEstado(abierto, x.k, nota)}>{x.t}</Button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <textarea className="min-h-16 w-full rounded-md border border-input bg-background p-2 text-sm" placeholder="Nota opcional (se guarda al pulsar un estado o con «Guardar nota»)" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} />
                    <Button size="sm" className="h-7 px-3 text-xs" disabled={guardando || !nota.trim()} onClick={() => guardarEstado(abierto, estadoDe(abierto), nota)}>Guardar nota</Button>
                    <div className="border-t pt-2">
                      <p className="mb-1 text-xs text-muted-foreground">Historial</p>
                      {estados[abierto.usuario]?.historial?.length ? (
                        <ul className="space-y-1.5 text-xs text-muted-foreground">
                          {estados[abierto.usuario]!.historial!.slice(0, 6).map((h, i) => (
                            <li key={i}><span className="font-medium text-foreground">{infoEstado(h.estado).t}</span> · {h.por} · {fechaCorta(h.en)}{h.nota ? <span className="block">{h.nota}</span> : null}</li>
                          ))}
                        </ul>
                      ) : <p className="text-xs text-muted-foreground">Todavía sin seguimiento. Lo que marques lo ven todos los agentes.</p>}
                    </div>
                  </section>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

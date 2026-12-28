"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useComercial } from "../contexto";
import { AnadirDato, FichaContacto, type InfoContacto, type TipoDato } from "../ficha-contacto";

interface Trabajo {
  id: number; tipo?: string; url: string; shortcode: string; estado: "pendiente" | "en_curso" | "hecho" | "error" | "cancelado"; progreso: string | null; error: string | null;
  reel: { autor?: string; palabra_clave?: string; palabra_origen?: string; comentarios_reel?: number; leidos?: number };
  creado_por: string; creado_en: string; comentaristas: number; interesantes: number; limite: number;
}
interface Trabajador { visto: string | null; conectado: boolean; ocupado: boolean; pausado?: boolean; perfiles: Record<string, { hechos: number; max: number }> }
interface Comentarista {
  id: number; usuario: string; nombre: string | null; comentario: string | null; n_comentarios: number; fecha: string | null; enlace_comentario: string | null; pidio_clave: boolean;
  privada: boolean; tipo: string | null; pais: string | null; nota: number; interesante: boolean; motivo: string | null; lead_creado: boolean; descartado?: boolean; info_estado: string | null; info_error?: string | null;
  info: InfoContacto;
}

const ESTADO_TXT: Record<string, { t: string; c: string }> = {
  pendiente: { t: "En cola", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  en_curso: { t: "Leyendo…", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  hecho: { t: "Listo", c: "bg-green-500/10 text-green-700 dark:text-green-400" },
  error: { t: "Error", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  cancelado: { t: "Cancelado", c: "bg-slate-500/10 text-slate-600" },
};
const colorNota = (n: number) => (n >= 60 ? "bg-green-500/10 text-green-700 dark:text-green-400" : n >= 35 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300");
const fechaCorta = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "");

export default function ReelsViralesPage() {
  const [enlaces, setEnlaces] = useState("");
  const [limite, setLimite] = useState(400);
  const [nReels, setNReels] = useState(5);
  const [enviando, setEnviando] = useState(false);
  const [trabajos, setTrabajos] = useState<Trabajo[] | null>(null);
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<{ trabajo: Trabajo; comentaristas: Comentarista[] } | null>(null);
  const [filtro, setFiltro] = useState<"interesantes" | "descartados" | "otros" | "todos">("interesantes");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [masa, setMasa] = useState(false);
  const [fichaId, setFichaId] = useState<number | null>(null);
  const [previa, setPrevia] = useState<{ code: string; autor?: string } | null>(null);
  const { admin } = useComercial();
  const [pagina, setPagina] = useState(0);
  const [porPagina, setPorPagina] = useState(20);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ trabajos: Trabajo[]; trabajador: Trabajador }>("ig/trabajos");
      setTrabajos(d.trabajos); setTrabajador(d.trabajador); setError(null);
      if (abierto) {
        try {
          const x = await apiComercial<{ trabajo: Trabajo; comentaristas: Comentarista[] }>(`ig/trabajos/${abierto}`);
          setDetalle(x);
        } catch {
          // el reel ya no existe (cerrado o borrado a los 7 días): se cierra el detalle sin molestar
          setAbierto(null); setDetalle(null);
        }
      }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [abierto]);

  useEffect(() => { cargar(); }, [cargar]);
  const hayActivo = (trabajos ?? []).some((t) => t.estado === "pendiente" || t.estado === "en_curso") || (detalle?.comentaristas ?? []).some((c) => c.info_estado === "pendiente" || c.info_estado === "en_curso");
  useEffect(() => {
    const t = setInterval(cargar, hayActivo ? 4000 : 60000);
    return () => clearInterval(t);
  }, [cargar, hayActivo]);

  async function lanzar() {
    const urls = enlaces.split(/\s+/).map((x) => x.trim()).filter(Boolean);
    if (!urls.length) return toast.error("Pega al menos un enlace de reel");
    setEnviando(true);
    try {
      const d = await apiComercial<{ creados: number[]; omitidos: { url: string; motivo: string }[] }>("ig/trabajos", { metodo: "POST", cuerpo: { urls, limite, reels: nReels, auto_info: 0 } });
      if (d.creados.length) toast.success(`${d.creados.length} reel(s) en cola`);
      d.omitidos.forEach((o) => toast.error(`${o.motivo}: ${o.url.slice(0, 50)}`));
      if (d.creados.length) setEnlaces("");
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo enviar"); }
    finally { setEnviando(false); }
  }

  async function accion(ruta: string, id: number, ok: string, cuerpo?: Record<string, unknown>) {
    setOcupado(id);
    try {
      const d = await apiComercial<{ ya_existia?: boolean }>(ruta, { metodo: "POST", ...(cuerpo ? { cuerpo } : {}) });
      toast.success(d.ya_existia ? "Ese contacto ya estaba en Leads de Instagram" : ok);
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
    finally { setOcupado(null); }
  }

  /** Acción en masa sobre los marcados: hasta 3 a la vez, con progreso, y un resumen al final. */
  async function enMasa(ids: number[], ruta: (id: number) => string, cuerpo: Record<string, unknown> | undefined, verbo: string) {
    if (!ids.length || masa) return;
    setMasa(true);
    const t = toast.loading(`${verbo}… 0 de ${ids.length}`);
    const cola = [...ids];
    let ok = 0, ya = 0, fallos = 0, primerError = "";
    const trabajador = async () => {
      while (cola.length) {
        const id = cola.shift()!;
        try {
          const d = await apiComercial<{ ya_existia?: boolean }>(ruta(id), { metodo: "POST", ...(cuerpo ? { cuerpo } : {}) });
          if (d.ya_existia) ya++; else ok++;
        } catch (e) { fallos++; if (!primerError) primerError = e instanceof Error ? e.message : "Error"; }
        toast.loading(`${verbo}… ${ok + ya + fallos} de ${ids.length}`, { id: t });
      }
    };
    await Promise.all([trabajador(), trabajador(), trabajador()]);
    const partes = [`${ok} hechos`, ya ? `${ya} ya existían` : "", fallos ? `${fallos} con error${primerError ? ` (${primerError})` : ""}` : ""].filter(Boolean).join(" · ");
    if (fallos) toast.error(partes, { id: t, duration: 9000 }); else toast.success(partes, { id: t });
    setSel(new Set());
    await cargar();
    setMasa(false);
  }

  async function anadirDato(id: number, tipo: TipoDato, valor: string, etiqueta: string): Promise<boolean> {
    try {
      await apiComercial(`ig/contactos/${id}/dato`, { metodo: "POST", cuerpo: { tipo, valor, etiqueta } });
      toast.success("Dato añadido");
      await cargar();
      return true;
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo añadir"); return false; }
  }
  async function quitarDato(id: number, tipo: TipoDato, valor: string) {
    try {
      await apiComercial(`ig/contactos/${id}/dato-quitar`, { metodo: "POST", cuerpo: { tipo, valor } });
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo quitar"); }
  }

  async function mandarALlamar(t: Trabajo) {
    setOcupado(t.id);
    try {
      const d = await apiComercial<{ creados: number; ya_estaban: number; sin_telefono: number }>(`ig/trabajos/${t.id}/a-llamadas`, { metodo: "POST" });
      toast.success(`${d.creados} contactos pasaron a la cola de llamadas${d.ya_estaban ? ` (${d.ya_estaban} ya estaban)` : ""}${d.sin_telefono ? ` · ${d.sin_telefono} sin teléfono se quedan aquí` : ""}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo pasar a llamadas"); } finally { setOcupado(null); }
  }

  async function cerrar(t: Trabajo) {
    if (!window.confirm("Se borran los comentarios de este reel. Los contactos que ya hayas pasado a lead se quedan. ¿Cerrar?")) return;
    try {
      await apiComercial(`ig/trabajos/${t.id}/cerrar`, { metodo: "POST" });
      if (abierto === t.id) { setAbierto(null); setDetalle(null); }
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo cerrar"); }
  }

  const restantes = trabajador ? Object.values(trabajador.perfiles).reduce((s, p) => s + Math.max(0, p.max - p.hechos), 0) : null;
  const diaMadrid = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) : "");
  const todos = (detalle?.comentaristas ?? []).filter((c) => {
    if (!desde && !hasta) return true;
    const d = diaMadrid(c.fecha);
    return !!d && (!desde || d >= desde) && (!hasta || d <= hasta);
  });
  const conInfo = (c: Comentarista) => { const i = c.info || {}; return !!(i.web || i.bio || (i.emails && i.emails.length) || i.email || i.telefono || i.whatsapp || i.empresa || i.cif || i.razon_social); };
  // Primero los que ya tienen información, luego los que se están buscando, luego el resto (personales al final); dentro de cada grupo, por nota.
  const rango = (c: Comentarista) => (conInfo(c) ? 0 : c.info_estado === "en_curso" || c.info_estado === "pendiente" ? 1 : c.info?.personal ? 3 : 2);
  // Buscados y sin ningún email/teléfono/WhatsApp: pasan a «Instagram › Sin contacto».
  const sinContacto = (c: Comentarista) => { const i = c.info || {}; const m = i.manual || {}; return (c.info_estado === "hecho" || c.info_estado === "error") && !i.personal && !c.lead_creado && !i.email && !(i.emails && i.emails.length) && !i.telefono && !(i.telefonos && i.telefonos.length) && !i.whatsapp && !(m.email && m.email.length) && !(m.telefono && m.telefono.length) && !(m.whatsapp && m.whatsapp.length); };
  const nSinContacto = todos.filter((c) => c.interesante && !c.descartado && sinContacto(c)).length;
  const filtrada = todos.filter((c) => (filtro === "todos" ? true : filtro === "descartados" ? !!c.descartado : filtro === "interesantes" ? c.interesante && !c.descartado && !sinContacto(c) : !c.interesante && !c.descartado));
  const ordenada = [...filtrada].sort((a, b) => rango(a) - rango(b) || b.nota - a.nota || a.id - b.id);
  const nPaginas = Math.max(1, Math.ceil(ordenada.length / porPagina));
  const paginaOk = Math.min(pagina, nPaginas - 1);
  const lista = ordenada.slice(paginaOk * porPagina, (paginaOk + 1) * porPagina);
  const marcables = ordenada.filter((c) => !c.lead_creado);
  const idsMarcados = marcables.filter((c) => sel.has(c.id)).map((c) => c.id);
  const marcablesPagina = lista.filter((c) => !c.lead_creado);
  const todaLaPaginaMarcada = marcablesPagina.length > 0 && marcablesPagina.every((c) => sel.has(c.id));
  const alternarPagina = () => setSel((a) => { const n = new Set(a); for (const c of marcablesPagina) { if (todaLaPaginaMarcada) n.delete(c.id); else n.add(c.id); } return n; });
  const alternarUno = (id: number) => setSel((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const nBuscando = filtrada.filter((c) => c.info_estado === "en_curso" || c.info_estado === "pendiente").length;
  const nListos = filtrada.filter(conInfo).length;
  const busq = todos.filter((c) => c.info_estado && c.info_estado !== "cancelado");
  const busqHechas = busq.filter((c) => c.info_estado === "hecho" || c.info_estado === "error").length;
  const busqActivas = busq.filter((c) => c.info_estado === "pendiente" || c.info_estado === "en_curso").length;
  const pct = busq.length ? Math.round((busqHechas / busq.length) * 100) : 0;
  const nInt = todos.filter((c) => c.interesante && !c.descartado).length;
  const nDesc = todos.filter((c) => c.descartado).length;

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Reels virales</h1>
        <p className="text-sm text-muted-foreground">Pega el enlace de un reel, o el perfil de una cuenta (@n8nlabs) para usar sus reels más vistos, y se sacan todas las cuentas que comentaron. Se ordenan solas en «interesantes» y «no interesantes». La información (web, teléfono, correo) se busca sola en los negocios y profesionales; en el resto puedes pulsar «Buscar información».</p>
      </div>

      <div className="space-y-2 rounded-xl border bg-card p-3 shadow-sm">
        <Textarea value={enlaces} onChange={(e) => setEnlaces(e.target.value)} rows={3} placeholder={"Enlace de un reel (https://www.instagram.com/reel/…) o un perfil (@n8nlabs)\nUno por línea, hasta 5"} />
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Máximo de comentarios
            <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
              {[100, 200, 400, 700, 1000].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Reels si es un perfil
            <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={nReels} onChange={(e) => setNReels(Number(e.target.value))}>
              {[1, 3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <Button size="sm" onClick={lanzar} disabled={enviando}>{enviando ? "Enviando…" : "Extraer comentarios"}</Button>
          {admin && <Button size="sm" variant={trabajador?.pausado ? "default" : "outline"} className="ml-auto" disabled={!trabajador} onClick={async () => {
            try { await apiComercial("ig/pausa", { metodo: "POST", cuerpo: { pausado: !trabajador?.pausado } }); toast.success(trabajador?.pausado ? "Reanudado" : "En pausa: no coge más trabajos (el actual termina)"); await cargar(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
          }}>{trabajador?.pausado ? "Reanudar" : "Pausar"}</Button>}
          <Button size="sm" variant="outline" onClick={async () => {
            if (!window.confirm("¿Quitar de la cola todas las búsquedas de información que aún no han empezado?")) return;
            try { const d = await apiComercial<{ cancelados: number }>("ig/cola/vaciar-info", { metodo: "POST", cuerpo: {} }); toast.success(`${d.cancelados} quitadas de la cola`); await cargar(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
          }}>Vaciar cola de información</Button>
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", trabajador?.conectado ? "bg-green-500/10 text-green-700 dark:text-green-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400")}>
            {trabajador ? (trabajador.pausado ? "PC de la oficina: EN PAUSA" : trabajador.conectado ? (trabajador.ocupado ? "PC de la oficina: trabajando" : "PC de la oficina: conectado") : "PC de la oficina: sin conexión (los trabajos esperan en cola)") : "…"}
          </span>
        </div>
        {restantes !== null && trabajador && Object.keys(trabajador.perfiles).length > 0 && (
          <p className="text-xs text-muted-foreground">
            Búsquedas de información que quedan hoy: <strong>{restantes}</strong> ({Object.entries(trabajador.perfiles).map(([n, p]) => `@${n} ${Math.max(0, p.max - p.hechos)}`).join(" · ")})
          </p>
        )}
      </div>

      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!trabajos && !error && <Skeleton className="h-40 w-full" />}

      {trabajos && trabajos.length > 0 && (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2">Reel</th><th className="px-3 py-2">Palabra</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Comentarios</th><th className="px-3 py-2">Interesantes</th><th className="px-3 py-2">Quién · cuándo</th><th className="px-3 py-2" /></tr>
            </thead>
            <tbody>
              {trabajos.map((t) => (
                <tr key={t.id} className={cn("border-b last:border-0", t.tipo === "cuenta" ? "" : "cursor-pointer hover:bg-muted/40", abierto === t.id && "bg-muted/50")} onClick={() => { if (t.tipo === "cuenta") return; setAbierto(t.id); setDetalle(null); setFiltro("interesantes"); setPagina(0); }}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      {t.tipo !== "cuenta" && (
                        <button type="button" title="Ver el vídeo aquí" aria-label="Ver el vídeo" onClick={(e) => { e.stopPropagation(); setPrevia({ code: t.shortcode, autor: t.reel.autor }); }}
                          className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 text-white shadow-sm transition hover:scale-105">
                          <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden><path d="M8 5v14l11-7z" /></svg>
                        </button>
                      )}
                      <div>
                        <div className="font-medium">{t.reel.autor ? `@${t.reel.autor}` : t.shortcode}</div>
                        {t.tipo === "cuenta"
                          ? <div className="text-xs text-muted-foreground">Perfil: buscando sus reels más vistos</div>
                          : <a href={`https://www.instagram.com/reel/${t.shortcode}/`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="Abrir en Instagram" className="text-xs text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400">{t.shortcode}</a>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">{t.reel.palabra_clave || "—"}{t.reel.palabra_origen === "la más repetida" && <span className="ml-1 text-xs text-muted-foreground">(la más repetida)</span>}</td>
                  <td className="px-3 py-2">
                    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", ESTADO_TXT[t.estado].c)}>{ESTADO_TXT[t.estado].t}</span>
                    {(t.estado === "en_curso" || t.estado === "error") && <div className="max-w-60 truncate text-xs text-muted-foreground" title={t.error || t.progreso || ""}>{t.error || t.progreso}</div>}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{t.comentaristas}</td>
                  <td className="px-3 py-2 tabular-nums">{t.interesantes}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{(t.creado_por || "").split("@")[0]} · {fechaCorta(t.creado_en)}</td>
                  <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                    {t.estado === "pendiente" && <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => accion(`ig/trabajos/${t.id}/cancelar`, t.id, "Cancelado")}>Cancelar</Button>}
                    {t.estado === "hecho" && t.tipo !== "cuenta" && t.interesantes > 0 && <Button size="sm" className="mr-1 h-6 px-2 text-xs" disabled={ocupado === t.id} onClick={() => void mandarALlamar(t)} title="Pasa a la cola de llamadas los interesantes de este reel que tienen teléfono">Mandar a llamar</Button>}
                    {(t.estado === "hecho" || t.estado === "error" || t.estado === "cancelado") && <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => cerrar(t)}>Cerrar</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {trabajos && trabajos.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Aún no hay reels. Pega un enlace arriba para empezar.</p>}

      {abierto && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">Comentaristas{detalle?.trabajo.reel.autor ? ` del reel de @${detalle.trabajo.reel.autor}` : ""}</h2>
            {(["interesantes", "descartados", "otros", "todos"] as const).map((f) => (
              <Button key={f} size="sm" variant={filtro === f ? "default" : "outline"} className="h-7 text-xs" onClick={() => { setFiltro(f); setPagina(0); }}>
                {f === "interesantes" ? `Interesantes (${nInt})` : f === "descartados" ? `Descartados (${nDesc})` : f === "otros" ? `No interesantes (${todos.length - todos.filter((c) => c.interesante).length - todos.filter((c) => !c.interesante && c.descartado).length})` : "Todos"}
              </Button>
            ))}
            <div className="flex w-full flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">Fecha del comentario:</span>
              <label className="flex items-center gap-1">desde <input type="date" className="h-7 rounded-md border bg-background px-2" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} /></label>
              <label className="flex items-center gap-1">hasta <input type="date" className="h-7 rounded-md border bg-background px-2" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} /></label>
              {[["Hoy", 0], ["Últimos 7 días", 7], ["Últimos 30 días", 30]].map(([t, n]) => (
                <Button key={String(t)} size="sm" variant="outline" className="h-7 text-xs" onClick={() => { const h = new Date(); const d = new Date(); d.setDate(d.getDate() - Number(n)); setDesde(diaMadrid(d.toISOString())); setHasta(diaMadrid(h.toISOString())); }}>{t}</Button>
              ))}
              {(desde || hasta) && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setDesde(""); setHasta(""); }}>Quitar fechas</Button>}
            </div>
          </div>
          {nSinContacto > 0 && <p className="text-xs text-muted-foreground">{nSinContacto} cuenta(s) sin ningún email, teléfono ni WhatsApp se han apartado en <a className="text-blue-600 underline dark:text-blue-400" href="/comercial/instagram/sin-contacto">Instagram › Sin contacto</a>.</p>}
          {detalle && busqActivas > 0 && (
            <div className="space-y-1 rounded-xl border bg-card p-3 shadow-sm">
              <div className="flex items-center justify-between text-xs"><span className="font-medium">Buscando información de los contactos… {busqHechas} de {busq.length}</span><span className="tabular-nums text-muted-foreground">{pct}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-sky-500 transition-all duration-500" style={{ width: `${pct}%` }} /></div>
              <p className="text-xs text-muted-foreground">Cada contacto aparece en la tabla con sus datos en cuanto se completa.</p>
            </div>
          )}
          {!detalle && <Skeleton className="h-40 w-full" />}
          {detalle && marcables.length > 0 && (
            <div className={cn("flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs", idsMarcados.length ? "border-primary/40 bg-primary/5" : "bg-card")}>
              <span className="font-medium">{idsMarcados.length ? `${idsMarcados.length} marcado(s)` : "Marca varios para actuar en masa"}</span>
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={masa} onClick={() => setSel(new Set(marcables.map((c) => c.id)))}>Marcar los {marcables.length} de esta pestaña</Button>
              {idsMarcados.length > 0 && (
                <>
                  <Button size="sm" className="h-7 text-xs" disabled={masa} onClick={() => void enMasa(idsMarcados, (id) => `ig/contactos/${id}/lead`, undefined, "Creando leads")}>Crear {idsMarcados.length} lead(s)</Button>
                  {filtro !== "descartados" && <Button size="sm" variant="outline" className="h-7 text-xs" disabled={masa} onClick={() => void enMasa(idsMarcados, (id) => `ig/contactos/${id}/descartar`, { descartar: true }, "Descartando")}>Descartar {idsMarcados.length}</Button>}
                  <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={masa} onClick={() => setSel(new Set())}>Quitar marcas</Button>
                </>
              )}
            </div>
          )}
          {detalle && (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr><th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Marcar toda la página" className="size-4 cursor-pointer accent-primary" checked={todaLaPaginaMarcada} disabled={masa || marcablesPagina.length === 0} onChange={alternarPagina} /></th><th className="px-3 py-2">Nota</th><th className="px-3 py-2">Usuario</th><th className="px-3 py-2">Comentario</th><th className="px-3 py-2">Tipo · país</th><th className="px-3 py-2">Motivo</th><th className="px-3 py-2">Información</th><th className="px-3 py-2" /></tr>
                </thead>
                <tbody>
                  {lista.map((c) => {
                    const i = c.info || {};
                    const tieneInfo = !!(i.web || i.bio || (i.emails && i.emails.length) || i.email || i.telefono || i.whatsapp || i.empresa || i.cif || i.razon_social);
                    return (
                      <tr key={c.id} className="cursor-pointer border-b align-top last:border-0 hover:bg-muted/30" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) setFichaId(c.id); }}>
                        <td className="px-3 py-2">{!c.lead_creado && <input type="checkbox" aria-label={`Marcar @${c.usuario}`} className="size-4 cursor-pointer accent-primary" checked={sel.has(c.id)} disabled={masa} onChange={() => alternarUno(c.id)} />}</td>
                        <td className="px-3 py-2"><span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(c.nota))}>{c.nota}</span></td>
                        <td className="max-w-52 px-3 py-2">
                          <a className="font-medium hover:underline" href={`https://www.instagram.com/${c.usuario}/`} target="_blank" rel="noreferrer">@{c.usuario}</a>
                          <div className="truncate text-xs text-muted-foreground" title={c.nombre || ""}>{c.nombre}</div>
                        </td>
                        <td className="max-w-64 px-3 py-2"><div className="line-clamp-2" title={c.comentario || ""}>{c.comentario || "—"}</div>{c.n_comentarios > 1 && <span className="text-xs text-muted-foreground">{c.n_comentarios} comentarios</span>}
                          <div className="text-xs text-muted-foreground">{fechaCorta(c.fecha)}{c.enlace_comentario && <> · <a className="hover:underline" href={c.enlace_comentario} target="_blank" rel="noreferrer">abrir</a></>}</div></td>
                        <td className="px-3 py-2 text-xs"><div>{c.tipo || "—"}</div><div className="text-muted-foreground">{c.pais || ""}</div></td>
                        <td className="max-w-56 px-3 py-2 text-xs text-muted-foreground">{c.motivo}</td>
                        <td className="min-w-72 max-w-96 px-3 py-2 text-xs">
                          {i.personal && <span className="text-muted-foreground">{i.aviso || "Cuenta personal"}</span>}
                          {tieneInfo && <FichaContacto i={i} />}
                          {c.info_estado === "pendiente" && <span className="text-muted-foreground">En cola…</span>}
                          {c.info_estado === "en_curso" && <span className="text-sky-600">Buscando…</span>}
                          {c.info_estado === "error" && !tieneInfo && <span className="text-red-600">{c.info_error || "No se pudo"} (puedes reintentar)</span>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col items-end gap-1">
                            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setFichaId(c.id)}>Ver ficha</Button>
                            {!c.lead_creado && (c.descartado
                              ? <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/descartar`, c.id, "Recuperado", { descartar: false })}>Recuperar</Button>
                              : <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-muted-foreground" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/descartar`, c.id, "Descartado: lo encuentras en la pestaña «Descartados»", { descartar: true })}>Descartar</Button>)}
                            {!c.lead_creado && !tieneInfo && !i.personal && c.info_estado !== "pendiente" && c.info_estado !== "en_curso" && (
                              <Button size="sm" variant="outline" className="h-6 px-2 text-xs" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/enriquecer`, c.id, "Buscando información…")}>Buscar información</Button>
                            )}
                            {c.lead_creado
                              ? <a href="/comercial/instagram" className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-700 hover:underline dark:text-green-400">Ya es lead · ver →</a>
                              : <Button size="sm" className="h-6 px-2 text-xs" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/lead`, c.id, "Lead creado: ya está en Leads de Instagram (con su seguimiento)")}>Crear lead</Button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!lista.length && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">{detalle.trabajo.estado === "hecho" ? "No hay contactos en esta pestaña." : "Todavía leyendo comentarios…"}</td></tr>}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
                <span>{ordenada.length ? `${paginaOk * porPagina + 1}–${Math.min(ordenada.length, (paginaOk + 1) * porPagina)} de ${ordenada.length}` : "0"} · con información: {nListos}{nBuscando ? ` · buscando/en cola: ${nBuscando}` : ""}</span>
                <label className="ml-auto flex items-center gap-1">Filas
                  <select className="h-7 rounded-md border border-input bg-background px-1 text-foreground" value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0); }}>
                    {[15, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={paginaOk === 0} onClick={() => setPagina(paginaOk - 1)}>Anterior</Button>
                <span>{paginaOk + 1} / {nPaginas}</span>
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={paginaOk >= nPaginas - 1} onClick={() => setPagina(paginaOk + 1)}>Siguiente</Button>
              </div>
            </div>
          )}
          <Dialog open={!!previa} onOpenChange={(o) => { if (!o) setPrevia(null); }}>
            <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-md">
              {previa && (
                <>
                  <DialogTitle>{previa.autor ? `Reel de @${previa.autor}` : "Reel"}</DialogTitle>
                  <DialogDescription>Vista previa del vídeo. Si no carga, ábrelo directamente en Instagram.</DialogDescription>
                  <iframe key={previa.code} src={`https://www.instagram.com/reel/${previa.code}/embed/`} title="Vista previa del reel" className="h-[560px] w-full rounded-md border bg-white" allow="encrypted-media; fullscreen" allowFullScreen />
                  <Button nativeButton={false} render={<a href={`https://www.instagram.com/reel/${previa.code}/`} target="_blank" rel="noreferrer" />}>Abrir en Instagram</Button>
                </>
              )}
            </DialogContent>
          </Dialog>
          {(() => {
            const c = (detalle?.comentaristas ?? []).find((x) => x.id === fichaId);
            const i = c?.info || {};
            const tieneInfo = !!(i.manual || i.web || i.bio || (i.emails && i.emails.length) || i.email || i.telefono || i.whatsapp || i.empresa || i.cif || i.razon_social);
            return (
              <Dialog open={!!c} onOpenChange={(o) => { if (!o) setFichaId(null); }}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                  {c && (
                    <>
                      <DialogTitle className="flex items-center gap-2">
                        <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(c.nota))}>{c.nota}</span>
                        <a className="hover:underline" href={`https://www.instagram.com/${c.usuario}/`} target="_blank" rel="noreferrer">@{c.usuario}</a>
                      </DialogTitle>
                      <DialogDescription>{[c.nombre, c.tipo, c.pais].filter(Boolean).join(" · ") || "Contacto del reel"}</DialogDescription>
                      <div className="space-y-1 rounded-md border p-3 text-sm">
                        <div className="text-xs font-medium text-muted-foreground">Comentó{c.fecha ? ` · ${fechaCorta(c.fecha)}` : ""}{c.n_comentarios > 1 ? ` · ${c.n_comentarios} comentarios` : ""}</div>
                        <div>{c.comentario || "—"}</div>
                        {c.motivo && <div className="text-xs text-muted-foreground">Por qué: {c.motivo}</div>}
                        {c.enlace_comentario && <a className="text-xs text-blue-600 hover:underline dark:text-blue-400" href={c.enlace_comentario} target="_blank" rel="noreferrer">Abrir el comentario</a>}
                      </div>
                      <div className="text-xs">
                        <div className="mb-1 text-xs font-medium text-muted-foreground">Información del negocio</div>
                        {i.personal && <p className="text-muted-foreground">{i.aviso || "Cuenta personal: no se guarda información."}</p>}
                        {tieneInfo && <FichaContacto i={i} quitar={(tp, v) => void quitarDato(c.id, tp, v)} />}
                        <div className="mt-2"><AnadirDato onAnadir={(tp, v, et) => anadirDato(c.id, tp, v, et)} /></div>
                        {c.info_estado === "pendiente" && <p className="text-muted-foreground">En cola…</p>}
                        {c.info_estado === "en_curso" && <p className="text-sky-600">Buscando…</p>}
                        {!tieneInfo && !i.personal && c.info_estado !== "pendiente" && c.info_estado !== "en_curso" && <p className="text-muted-foreground">Todavía no se ha buscado información de este contacto.</p>}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {!c.lead_creado && (c.descartado
                          ? <Button size="sm" variant="outline" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/descartar`, c.id, "Recuperado", { descartar: false })}>Recuperar</Button>
                          : <Button size="sm" variant="outline" disabled={ocupado === c.id} onClick={() => { void accion(`ig/contactos/${c.id}/descartar`, c.id, "Descartado: lo encuentras en la pestaña «Descartados»", { descartar: true }); setFichaId(null); }}>Descartar</Button>)}
                        {!c.lead_creado && !tieneInfo && !i.personal && c.info_estado !== "pendiente" && c.info_estado !== "en_curso" && (
                          <Button size="sm" variant="outline" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/enriquecer`, c.id, "Buscando información…")}>Buscar información</Button>
                        )}
                        {c.lead_creado
                          ? <a href="/comercial/instagram" className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-medium text-green-700 hover:underline dark:text-green-400">Ya es lead · ver →</a>
                          : <Button size="sm" disabled={ocupado === c.id} onClick={() => accion(`ig/contactos/${c.id}/lead`, c.id, "Lead creado: ya está en Leads de Instagram (con su seguimiento)")}>Crear lead</Button>}
                      </div>
                    </>
                  )}
                </DialogContent>
              </Dialog>
            );
          })()}
          <p className="text-xs text-muted-foreground">Los comentarios se borran al pulsar «Cerrar» y, en cualquier caso, a los 7 días. Solo se conservan los contactos que pases a lead.</p>
        </div>
      )}
    </div>
  );
}

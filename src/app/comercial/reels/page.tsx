"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Trabajo {
  id: number; tipo?: string; url: string; shortcode: string; estado: "pendiente" | "en_curso" | "hecho" | "error" | "cancelado"; progreso: string | null; error: string | null;
  reel: { autor?: string; palabra_clave?: string; palabra_origen?: string; comentarios_reel?: number; leidos?: number };
  creado_por: string; creado_en: string; comentaristas: number; interesantes: number; limite: number;
}
interface Trabajador { visto: string | null; conectado: boolean; ocupado: boolean; perfiles: Record<string, { hechos: number; max: number }> }
interface Comentarista {
  id: number; usuario: string; nombre: string | null; comentario: string | null; n_comentarios: number; fecha: string | null; enlace_comentario: string | null; pidio_clave: boolean;
  privada: boolean; tipo: string | null; pais: string | null; nota: number; interesante: boolean; motivo: string | null; lead_creado: boolean; info_estado: string | null; info_error?: string | null;
  info: { emails?: { email: string; valido: boolean; tipo: string }[]; telefonos?: string[]; personas?: { nombre: string; cargo: string }[]; seguidores?: number; categoria?: string; personal?: boolean; aviso?: string; web?: string; email?: string; telefono?: string; whatsapp?: string; empresa?: string; razon_social?: string; cif?: string; direccion?: string; ciudad?: string; linkedin?: string; facebook?: string; bio?: string; nicho?: string };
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

const urlWeb = (u: string) => (u.startsWith("http") ? u : `https://${u}`);
const numWa = (w: string) => (w.match(/\d{7,}/)?.[0] ? `+${w.match(/\d{7,}/)![0]}` : w);
const soloDigitos = (t: string) => t.replace(/\D/g, "");

function Fila({ et, children }: { et: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr] gap-x-2">
      <span className="text-muted-foreground">{et}</span>
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

function FichaContacto({ i }: { i: Comentarista["info"] }) {
  const emails = i.emails && i.emails.length ? i.emails : i.email ? [{ email: i.email, valido: false, tipo: "" }] : [];
  const tels = [...(i.telefonos || []), ...(i.telefono ? [i.telefono] : [])].filter((t, k, a) => a.findIndex((x) => soloDigitos(x) === soloDigitos(t)) === k);
  const waNum = i.whatsapp ? soloDigitos(numWa(i.whatsapp)) : "";
  const tels2 = tels.filter((t) => soloDigitos(t) !== waNum && !(waNum && waNum.endsWith(soloDigitos(t))));
  const redes = [i.linkedin && { t: "LinkedIn", u: i.linkedin }, i.facebook && { t: "Facebook", u: i.facebook }].filter(Boolean) as { t: string; u: string }[];
  return (
    <div className="space-y-1.5">
      <div>
        {(i.empresa || i.razon_social) && <div className="text-sm font-semibold">{i.empresa || i.razon_social}</div>}
        {(i.categoria || i.nicho || i.seguidores) && <div className="text-muted-foreground">{[i.categoria || i.nicho, i.seguidores ? `${Number(i.seguidores).toLocaleString("es-ES")} seguidores` : ""].filter(Boolean).join(" · ")}</div>}
        {i.razon_social && i.empresa && i.razon_social !== i.empresa && <div className="text-muted-foreground">{i.razon_social}{i.cif ? ` · CIF ${i.cif}` : ""}</div>}
        {i.bio && <div className="mt-0.5 line-clamp-3 text-muted-foreground" title={i.bio}>{i.bio}</div>}
      </div>
      <div className="space-y-0.5 rounded-md border bg-muted/30 p-2">
        {i.web && <Fila et="Web"><a className="text-blue-600 hover:underline dark:text-blue-400" href={urlWeb(i.web)} target="_blank" rel="noreferrer">{i.web.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a></Fila>}
        {emails.length > 0 && (
          <Fila et={emails.length > 1 ? "Emails" : "Email"}>
            {emails.slice(0, 5).map((e) => (
              <div key={e.email} title={e.valido ? "El dominio recibe correo" : "No se pudo comprobar que el dominio reciba correo"}>
                <span className={e.valido ? "text-green-600" : "text-amber-600"}>{e.valido ? "✓" : "?"}</span> <a className="hover:underline" href={`mailto:${e.email}`}>{e.email}</a>{e.tipo ? <span className="text-muted-foreground"> · {e.tipo}</span> : null}
              </div>
            ))}
          </Fila>
        )}
        {tels2.length > 0 && <Fila et="Teléfono">{tels2.slice(0, 4).map((t) => <div key={t}><a className="hover:underline" href={`tel:${t.replace(/\s/g, "")}`}>{t}</a></div>)}</Fila>}
        {i.whatsapp && <Fila et="WhatsApp"><a className="hover:underline" href={i.whatsapp.startsWith("http") ? i.whatsapp : `https://wa.me/${soloDigitos(i.whatsapp)}`} target="_blank" rel="noreferrer">{numWa(i.whatsapp)}</a></Fila>}
        {redes.map((r) => <Fila key={r.t} et={r.t}><a className="hover:underline" href={urlWeb(r.u)} target="_blank" rel="noreferrer">{r.u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></Fila>)}
        {(i.direccion || i.ciudad) && <Fila et="Lugar">{i.direccion || i.ciudad}</Fila>}
        {!i.web && !emails.length && !tels2.length && !i.whatsapp && !redes.length && <span className="text-muted-foreground">Sin datos de contacto</span>}
      </div>
      {i.personas && i.personas.length > 0 && (
        <div>
          <div className="text-muted-foreground">Personas de contacto</div>
          {i.personas.slice(0, 4).map((x) => <div key={x.nombre}>{x.nombre} <span className="text-muted-foreground">· {x.cargo}</span></div>)}
        </div>
      )}
    </div>
  );
}

export default function ReelsViralesPage() {
  const [enlaces, setEnlaces] = useState("");
  const [limite, setLimite] = useState(400);
  const [nReels, setNReels] = useState(5);
  const [autoInfo, setAutoInfo] = useState(40);
  const [enviando, setEnviando] = useState(false);
  const [trabajos, setTrabajos] = useState<Trabajo[] | null>(null);
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<{ trabajo: Trabajo; comentaristas: Comentarista[] } | null>(null);
  const [filtro, setFiltro] = useState<"interesantes" | "otros" | "todos">("interesantes");
  const [ocupado, setOcupado] = useState<number | null>(null);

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
      const d = await apiComercial<{ creados: number[]; omitidos: { url: string; motivo: string }[] }>("ig/trabajos", { metodo: "POST", cuerpo: { urls, limite, reels: nReels, auto_info: autoInfo } });
      if (d.creados.length) toast.success(`${d.creados.length} reel(s) en cola`);
      d.omitidos.forEach((o) => toast.error(`${o.motivo}: ${o.url.slice(0, 50)}`));
      if (d.creados.length) setEnlaces("");
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo enviar"); }
    finally { setEnviando(false); }
  }

  async function accion(ruta: string, id: number, ok: string) {
    setOcupado(id);
    try {
      const d = await apiComercial<{ ya_existia?: boolean }>(ruta, { metodo: "POST" });
      toast.success(d.ya_existia ? "Ese contacto ya estaba en Leads de Instagram" : ok);
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
    finally { setOcupado(null); }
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
  const lista = (detalle?.comentaristas ?? []).filter((c) => (filtro === "todos" ? true : filtro === "interesantes" ? c.interesante : !c.interesante));
  const nInt = (detalle?.comentaristas ?? []).filter((c) => c.interesante).length;

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Reels virales</h1>
        <p className="text-sm text-muted-foreground">Pega el enlace de un reel, o el perfil de una cuenta (@n8nlabs) para usar sus reels más vistos, y se sacan todas las cuentas que comentaron. Se ordenan solas en «interesantes» y «no interesantes». No se entra a ningún perfil salvo que pulses «Buscar información».</p>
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
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Buscar datos de la empresa de los mejores
            <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={autoInfo} onChange={(e) => setAutoInfo(Number(e.target.value))}>
              {[0, 20, 40, 80, 150].map((n) => <option key={n} value={n}>{n === 0 ? "No" : n}</option>)}
            </select>
          </label>
          <Button size="sm" onClick={lanzar} disabled={enviando}>{enviando ? "Enviando…" : "Extraer comentarios"}</Button>
          <span className={cn("ml-auto rounded-full px-2.5 py-0.5 text-xs font-medium", trabajador?.conectado ? "bg-green-500/10 text-green-700 dark:text-green-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400")}>
            {trabajador ? (trabajador.conectado ? (trabajador.ocupado ? "PC de la oficina: trabajando" : "PC de la oficina: conectado") : "PC de la oficina: sin conexión (los trabajos esperan en cola)") : "…"}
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
                <tr key={t.id} className={cn("border-b last:border-0", t.tipo === "cuenta" ? "" : "cursor-pointer hover:bg-muted/40", abierto === t.id && "bg-muted/50")} onClick={() => { if (t.tipo === "cuenta") return; setAbierto(t.id); setDetalle(null); setFiltro("interesantes"); }}>
                  <td className="px-3 py-2"><div className="font-medium">{t.reel.autor ? `@${t.reel.autor}` : t.shortcode}</div><div className="text-xs text-muted-foreground">{t.tipo === "cuenta" ? "Perfil: buscando sus reels más vistos" : t.shortcode}</div></td>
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
            <Button size="sm" variant="outline" className="ml-auto h-7 text-xs" onClick={async () => {
              try { const d = await apiComercial<{ en_cola: number }>(`ig/trabajos/${abierto}/enriquecer-todos`, { metodo: "POST", cuerpo: { max: 40 } }); toast.success(d.en_cola ? `Buscando datos de ${d.en_cola} contactos` : "No hay más interesantes sin datos"); await cargar(); }
              catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
            }}>Buscar datos de los interesantes (hasta 40)</Button>
            {(["interesantes", "otros", "todos"] as const).map((f) => (
              <Button key={f} size="sm" variant={filtro === f ? "default" : "outline"} className="h-7 text-xs" onClick={() => setFiltro(f)}>
                {f === "interesantes" ? `Interesantes (${nInt})` : f === "otros" ? `No interesantes (${(detalle?.comentaristas.length ?? 0) - nInt})` : "Todos"}
              </Button>
            ))}
          </div>
          {!detalle && <Skeleton className="h-40 w-full" />}
          {detalle && (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr><th className="px-3 py-2">Nota</th><th className="px-3 py-2">Usuario</th><th className="px-3 py-2">Comentario</th><th className="px-3 py-2">Tipo · país</th><th className="px-3 py-2">Motivo</th><th className="px-3 py-2">Información</th><th className="px-3 py-2" /></tr>
                </thead>
                <tbody>
                  {lista.map((c) => {
                    const i = c.info || {};
                    const tieneInfo = !!(i.web || i.bio || (i.emails && i.emails.length) || i.email || i.telefono || i.whatsapp || i.empresa || i.cif || i.razon_social);
                    return (
                      <tr key={c.id} className="border-b align-top last:border-0">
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
                  {!lista.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">{detalle.trabajo.estado === "hecho" ? "No hay contactos en esta pestaña." : "Todavía leyendo comentarios…"}</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">Los comentarios se borran al pulsar «Cerrar» y, en cualquier caso, a los 7 días. Solo se conservan los contactos que pases a lead.</p>
        </div>
      )}
    </div>
  );
}

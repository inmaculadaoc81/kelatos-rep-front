"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSoftphone } from "../../(app)/softphone";
import { aInternacional } from "../header";
import { Call } from "@/lib/icons";
import { AnadirDato, FichaContacto, type InfoContacto, type TipoDato } from "../ficha-contacto";

interface Busqueda {
  id: number; consulta: string; lugar: string; limite: number; estado: "pendiente" | "en_curso" | "hecho" | "error" | "cancelado"; progreso: string | null; error: string | null;
  creado_por: string; creado_en: string; negocios: number; con_telefono: number;
}
interface Trabajador { visto: string | null; conectado: boolean; hoy: number; limiteDia: number }
interface Negocio {
  id: number; nombre: string; categoria: string | null; valoracion: number | null; resenas: number | null; direccion: string | null; telefono: string | null; web: string | null; url_maps: string | null;
  info: { emails?: string[]; telefonos?: string[]; whatsapp?: string[]; manual?: InfoContacto["manual"] }; estado: "nuevo" | "descartado" | "lead";
}

const ESTADO_TXT: Record<string, { t: string; c: string }> = {
  pendiente: { t: "En cola", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  en_curso: { t: "Leyendo…", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  hecho: { t: "Lista", c: "bg-green-500/10 text-green-700 dark:text-green-400" },
  error: { t: "Error", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  cancelado: { t: "Cancelada", c: "bg-slate-500/10 text-slate-600" },
};
const fechaCorta = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "");

function infoDe(n: Negocio): InfoContacto {
  const tels = [...(n.telefono ? [n.telefono] : []), ...(n.info.telefonos || [])];
  const wa = n.info.whatsapp?.[0];
  return {
    empresa: n.nombre, categoria: n.categoria || undefined, telefonos: tels.filter((t, k, a) => a.indexOf(t) === k), web: n.web || undefined, whatsapp: wa,
    emails: (n.info.emails || []).map((email) => ({ email, valido: false, tipo: "de su web" })), direccion: n.direccion || undefined, manual: n.info.manual,
  };
}

const telsDe = (n: Negocio) => [n.telefono, ...(n.info.telefonos || []), ...(n.info.manual?.telefono || [])].filter((t): t is string => !!t);
const emailsDe = (n: Negocio) => [...(n.info.emails || []), ...(n.info.manual?.email || [])];
const webDe = (n: Negocio) => n.web || n.info.manual?.web?.[0] || null;

function BotonLlamarNegocio({ n }: { n: Negocio }) {
  const sp = useSoftphone();
  const tel = telsDe(n)[0];
  if (!tel) return null;
  const numero = aInternacional(tel);
  return (
    <Button size="sm" variant="outline" className="gap-1" disabled={!sp.disponible || sp.ocupado} title={numero ? `Llamar a ${numero}` : "Sin prefijo de país: usa «Marcar un número» arriba"}
      onClick={() => { if (!numero) return toast.error("Este número no trae prefijo de país. Escríbelo con «Marcar un número»."); void sp.llamar({ telefono: numero, nombre: n.nombre, comercial: true }); }}>
      <Call className="size-3.5" /> Llamar
    </Button>
  );
}

export default function GoogleMapsPage() {
  const [consulta, setConsulta] = useState("");
  const [lugar, setLugar] = useState("");
  const [limite, setLimite] = useState(40);
  const [enviando, setEnviando] = useState(false);
  const [busquedas, setBusquedas] = useState<Busqueda[] | null>(null);
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [negocios, setNegocios] = useState<Negocio[] | null>(null);
  const [filtro, setFiltro] = useState<"utiles" | "sin_telefono" | "descartados" | "todos">("utiles");
  const [fichaId, setFichaId] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const [soloWeb, setSoloWeb] = useState(false);
  const [soloEmail, setSoloEmail] = useState(false);
  const [minVal, setMinVal] = useState(0);
  const [orden, setOrden] = useState<"resenas" | "valoracion" | "nombre">("resenas");
  const [ocupado, setOcupado] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ busquedas: Busqueda[]; trabajador: Trabajador }>("maps/busquedas");
      setBusquedas(d.busquedas); setTrabajador(d.trabajador); setError(null);
      if (abierta) {
        const x = await apiComercial<{ negocios: Negocio[] }>(`maps/busquedas/${abierta}/negocios`);
        setNegocios(x.negocios);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [abierta]);

  useEffect(() => { void cargar(); }, [cargar]);
  const hayActivas = !!busquedas?.some((b) => b.estado === "pendiente" || b.estado === "en_curso");
  useEffect(() => {
    const t = setInterval(() => void cargar(), hayActivas ? 6000 : 30000);
    return () => clearInterval(t);
  }, [cargar, hayActivas]);

  async function buscar() {
    setEnviando(true);
    try {
      await apiComercial("maps/busquedas", { metodo: "POST", cuerpo: { consulta, lugar, limite } });
      toast.success("Búsqueda en cola: tarda unos minutos");
      setConsulta("");
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo crear"); } finally { setEnviando(false); }
  }
  async function cancelar(b: Busqueda) {
    try { await apiComercial(`maps/busquedas/${b.id}/cancelar`, { metodo: "POST" }); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo cancelar"); }
  }
  async function accion(n: Negocio, ruta: string, ok: string, cuerpo?: object) {
    setOcupado(n.id);
    try { await apiComercial(`maps/negocios/${n.id}/${ruta}`, { metodo: "POST", cuerpo }); toast.success(ok); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); } finally { setOcupado(null); }
  }
  async function anadirDato(id: number, tipo: TipoDato, valor: string, etiqueta: string): Promise<boolean> {
    try { await apiComercial(`maps/negocios/${id}/dato`, { metodo: "POST", cuerpo: { tipo, valor, etiqueta } }); toast.success("Dato añadido"); await cargar(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo añadir"); return false; }
  }
  async function quitarDato(id: number, tipo: TipoDato, valor: string) {
    try { await apiComercial(`maps/negocios/${id}/dato-quitar`, { metodo: "POST", cuerpo: { tipo, valor } }); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo quitar"); }
  }

  const tieneTel = (n: Negocio) => telsDe(n).length > 0;
  const todos = negocios || [];
  const cuentas = {
    utiles: todos.filter((n) => n.estado !== "descartado" && tieneTel(n)).length,
    sin_telefono: todos.filter((n) => n.estado !== "descartado" && !tieneTel(n)).length,
    descartados: todos.filter((n) => n.estado === "descartado").length,
    todos: todos.filter((n) => n.estado !== "descartado").length,
  };
  const q = texto.trim().toLowerCase();
  const lista = todos
    .filter((n) => (filtro === "descartados" ? n.estado === "descartado" : n.estado !== "descartado" && (filtro === "utiles" ? tieneTel(n) : filtro === "sin_telefono" ? !tieneTel(n) : true)))
    .filter((n) => !q || `${n.nombre} ${n.categoria || ""} ${n.direccion || ""} ${telsDe(n).join(" ")}`.toLowerCase().includes(q))
    .filter((n) => !soloWeb || !!webDe(n))
    .filter((n) => !soloEmail || emailsDe(n).length > 0)
    .filter((n) => !minVal || (n.valoracion ?? 0) >= minVal)
    .sort((a, b) => orden === "nombre" ? a.nombre.localeCompare(b.nombre, "es") : orden === "valoracion" ? (b.valoracion ?? 0) - (a.valoracion ?? 0) : (b.resenas ?? 0) - (a.resenas ?? 0) || (b.valoracion ?? 0) - (a.valoracion ?? 0));
  const busquedaAbierta = busquedas?.find((b) => b.id === abierta);

  return (
    <div className="space-y-5 p-4">
      <div>
        <h1 className="text-xl font-semibold">Google Maps: buscar negocios</h1>
        <p className="text-sm text-muted-foreground">Escribe qué negocios buscas y dónde. El sistema los lee de Google Maps (nombre, teléfono, web, valoración) con pausas, para no dar problemas. Los puedes pasar a lead y llamarlos desde el panel.</p>
      </div>

      <div className="rounded-lg border p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_8rem_auto]">
          <div><label className="text-xs text-muted-foreground">Tipo de negocio</label><Input value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="ej. clínicas dentales" /></div>
          <div><label className="text-xs text-muted-foreground">Ciudad o zona</label><Input value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="ej. Madrid, España" /></div>
          <div><label className="text-xs text-muted-foreground">Cuántos (5–120)</label><Input type="number" min={5} max={120} value={limite} onChange={(e) => setLimite(Number(e.target.value) || 40)} /></div>
          <div className="flex items-end"><Button disabled={enviando || consulta.trim().length < 3 || lugar.trim().length < 2} onClick={() => void buscar()}>{enviando ? "Enviando…" : "Buscar"}</Button></div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {trabajador ? <>El lector {trabajador.conectado ? "está conectado" : "no responde ahora (puede estar descansando)"} · hoy se han leído {trabajador.hoy} de {trabajador.limiteDia} negocios permitidos al día.</> : "Comprobando el lector…"}
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Búsquedas</h2>
        {!busquedas ? <Skeleton className="h-20 w-full" /> : busquedas.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay búsquedas.</p> : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2">Búsqueda</th><th className="p-2">Estado</th><th className="p-2">Negocios</th><th className="p-2">Con teléfono</th><th className="p-2">Quién · cuándo</th><th className="p-2" /></tr></thead>
              <tbody>
                {busquedas.map((b) => {
                  const e = ESTADO_TXT[b.estado];
                  return (
                    <tr key={b.id} className={cn("border-t", abierta === b.id && "bg-muted/30")}>
                      <td className="p-2 font-medium">{b.consulta} <span className="font-normal text-muted-foreground">· {b.lugar}</span></td>
                      <td className="p-2"><span className={cn("rounded px-1.5 py-0.5 text-xs", e.c)}>{e.t}</span>{(b.estado === "en_curso" || b.estado === "error") && <div className="mt-0.5 text-xs text-muted-foreground">{b.error || b.progreso}</div>}</td>
                      <td className="p-2">{b.negocios}</td>
                      <td className="p-2">{b.con_telefono}</td>
                      <td className="p-2 text-xs text-muted-foreground">{b.creado_por.split("@")[0]} · {fechaCorta(b.creado_en)}</td>
                      <td className="p-2 text-right whitespace-nowrap">
                        {(b.estado === "pendiente" || b.estado === "en_curso") && <Button size="sm" variant="outline" onClick={() => void cancelar(b)}>Cancelar</Button>}{" "}
                        {b.negocios > 0 && <Button size="sm" variant={abierta === b.id ? "default" : "outline"} onClick={() => { setNegocios(null); setFichaId(null); setAbierta(abierta === b.id ? null : b.id); }}>{abierta === b.id ? "Cerrar" : "Ver negocios"}</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {abierta && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">{busquedaAbierta ? `${busquedaAbierta.consulta} · ${busquedaAbierta.lugar}` : "Negocios"}</h2>
            {([["utiles", "Con teléfono"], ["sin_telefono", "Sin teléfono"], ["descartados", "Descartados"], ["todos", "Todos"]] as const).map(([k, t]) => (
              <Button key={k} size="sm" variant={filtro === k ? "default" : "outline"} onClick={() => setFiltro(k)}>{t} ({cuentas[k]})</Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border p-2 text-sm">
            <Input className="h-8 w-56" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, calle o teléfono" />
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={soloWeb} onChange={(e) => setSoloWeb(e.target.checked)} /> Con web</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={soloEmail} onChange={(e) => setSoloEmail(e.target.checked)} /> Con correo</label>
            <label className="flex items-center gap-1.5">Valoración
              <select className="h-8 rounded-md border bg-background px-2" value={minVal} onChange={(e) => setMinVal(Number(e.target.value))}><option value={0}>cualquiera</option><option value={3.5}>3,5 o más</option><option value={4}>4 o más</option><option value={4.5}>4,5 o más</option></select>
            </label>
            <label className="flex items-center gap-1.5">Ordenar
              <select className="h-8 rounded-md border bg-background px-2" value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)}><option value="resenas">Más reseñas</option><option value="valoracion">Mejor valorados</option><option value="nombre">Nombre (A-Z)</option></select>
            </label>
            <span className="ml-auto text-xs text-muted-foreground">{lista.length} negocios</span>
          </div>
          {!negocios ? <Skeleton className="h-24 w-full" /> : lista.length === 0 ? <p className="text-sm text-muted-foreground">No hay negocios en esta vista.</p> : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2">Negocio</th><th className="p-2">Valoración</th><th className="p-2">Teléfono</th><th className="p-2">Web</th><th className="p-2">Dirección</th><th className="p-2" /></tr></thead>
                <tbody>
                  {lista.map((n) => (
                    <Fragment key={n.id}>
                      <tr className={cn("cursor-pointer border-t align-top hover:bg-muted/40", n.estado === "lead" && "bg-green-500/5")} onClick={() => setFichaId(n.id)}>
                        <td className="p-2"><div className="font-medium">{n.nombre}</div><div className="text-xs text-muted-foreground">{n.categoria}</div></td>
                        <td className="p-2 whitespace-nowrap">{n.valoracion ? `★ ${String(n.valoracion).replace(".", ",")}` : "—"}{n.resenas ? <span className="text-xs text-muted-foreground"> ({n.resenas})</span> : null}</td>
                        <td className="p-2 whitespace-nowrap">{n.telefono || telsDe(n)[0] || "—"}{emailsDe(n).length > 0 && <div className="max-w-[12rem] truncate text-xs text-muted-foreground" title={emailsDe(n).join(", ")}>✉ {emailsDe(n)[0]}</div>}</td>
                        <td className="max-w-[12rem] truncate p-2">{n.web ? <a className="text-sky-600 hover:underline" onClick={(e) => e.stopPropagation()} href={n.web} target="_blank" rel="noreferrer">{n.web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a> : "—"}</td>
                        <td className="max-w-[14rem] p-2 text-xs text-muted-foreground">{n.direccion || "—"}</td>
                        <td className="p-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <BotonLlamarNegocio n={n} />{" "}
                          <Button size="sm" variant="outline" onClick={() => setFichaId(n.id)}>Ficha</Button>{" "}
                          {n.estado === "lead" ? <span className="text-xs text-green-700">Lead creado</span> : n.estado === "descartado"
                            ? <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Recuperado", { volver: true })}>Recuperar</Button>
                            : <>
                              <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Descartado: está en «Descartados»")}>Descartar</Button>{" "}
                              <Button size="sm" disabled={ocupado === n.id} onClick={() => void accion(n, "lead", "Lead creado")}>Crear lead</Button>
                            </>}
                        </td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(() => {
        const n = (negocios || []).find((x) => x.id === fichaId);
        return (
          <Dialog open={!!n} onOpenChange={(o) => { if (!o) setFichaId(null); }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              {n && (
                <div className="space-y-3">
                  <div>
                    <DialogTitle className="text-lg">{n.nombre}</DialogTitle>
                    <DialogDescription>{[n.categoria, n.valoracion ? `★ ${String(n.valoracion).replace(".", ",")}${n.resenas ? ` (${n.resenas} reseñas)` : ""}` : null].filter(Boolean).join(" · ") || "Negocio de Google Maps"}</DialogDescription>
                  </div>
                  <div className="grid gap-x-4 gap-y-1 rounded-lg border p-3 text-sm sm:grid-cols-[7rem_1fr]">
                    <span className="text-muted-foreground">Dirección</span><span>{n.direccion || "—"}</span>
                    <span className="text-muted-foreground">Teléfono</span><span>{telsDe(n).join(" · ") || "—"}</span>
                    <span className="text-muted-foreground">Web</span><span>{webDe(n) ? <a className="text-sky-600 hover:underline" href={webDe(n)!} target="_blank" rel="noreferrer">{webDe(n)}</a> : "—"}</span>
                    <span className="text-muted-foreground">Correo</span><span>{emailsDe(n).join(" · ") || "—"}</span>
                    <span className="text-muted-foreground">Estado</span><span>{n.estado === "lead" ? "Lead creado" : n.estado === "descartado" ? "Descartado" : "Nuevo"}</span>
                  </div>
                  <div className="rounded-lg border p-3 text-xs">
                    <p className="mb-1 text-sm font-medium">Datos encontrados y añadidos a mano</p>
                    <FichaContacto i={infoDe(n)} quitar={(tp, v) => void quitarDato(n.id, tp, v)} />
                    <div className="mt-2"><AnadirDato onAnadir={(tp, v, et) => anadirDato(n.id, tp, v, et)} /></div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {n.url_maps && <a className="mr-auto text-sm text-sky-600 hover:underline" href={n.url_maps} target="_blank" rel="noreferrer">Abrir en Google Maps</a>}
                    <BotonLlamarNegocio n={n} />
                    {n.estado === "lead" ? <span className="text-sm text-green-700">Lead creado</span> : n.estado === "descartado"
                      ? <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Recuperado", { volver: true })}>Recuperar</Button>
                      : <>
                        <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={async () => { await accion(n, "descartar", "Descartado: está en «Descartados»"); setFichaId(null); }}>Descartar</Button>
                        <Button size="sm" disabled={ocupado === n.id} onClick={async () => { await accion(n, "lead", "Lead creado"); }}>Crear lead</Button>
                      </>}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        );
      })()}
    </div>
  );
}

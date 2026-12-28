"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Call, Calendar, Clock, TickCircle, Warning2, Sms } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSoftphone, type ResumenFinLlamada } from "../(app)/softphone";
import {
  apiComercial, fechaHoraCorta, duracionCorta, ETIQUETA_LLAMADA, COLOR_ESTADO_CONTACTO, ETIQUETA_ESTADO_CONTACTO, ETIQUETA_RESULTADO,
  ENLACE_CALCOM, type AgenteComercial, type Contacto, type Gestion, type LlamadaContacto, type Reunion, type ResultadoLlamada,
} from "@/lib/comercial";
import { useComercial } from "./contexto";
import { useEsSuperadmin } from "@/hooks/use-es-superadmin";
import { DetalleLlamadaContenido } from "../(app)/llamadas/detalle-llamada";

/** Audio y transcripción de una llamada: solo superadmins (el agente nunca los ve). */
function EscucharLlamada({ id }: { id: string }) {
  const superadmin = useEsSuperadmin();
  const [abierto, setAbierto] = useState(false);
  if (!superadmin) return null;
  return (
    <div className="mt-1.5">
      <Button variant="outline" size="sm" className="h-7 text-xs" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>{abierto ? "Cerrar" : "Escuchar y leer"}</Button>
      {abierto && <div className="mt-2 border-t pt-2"><DetalleLlamadaContenido id={id} /></div>}
    </div>
  );
}
import { CamposVenta, CorreoDialog, CorreosDelContacto, NoLlamarDialog, SeguimientoDialog } from "./ficha-extras";

export function InsigniaEstado({ estado }: { estado: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", COLOR_ESTADO_CONTACTO[estado] || "bg-muted text-muted-foreground")}>
      {ETIQUETA_ESTADO_CONTACTO[estado] || estado}
    </span>
  );
}

/** Solo para administradores: elegir de qué agente se ven los datos. `todos` permite ver el conjunto. */
export function SelectorAgente({ valor, onCambio, conTodos = true }: { valor: string; onCambio: (v: string) => void; conTodos?: boolean }) {
  const { admin } = useComercial();
  const [agentes, setAgentes] = useState<AgenteComercial[]>([]);
  useEffect(() => {
    if (!admin) return;
    let vivo = true;
    apiComercial<{ agentes: AgenteComercial[] }>("agentes").then((d) => { if (vivo) setAgentes(d.agentes); }).catch(() => {});
    return () => { vivo = false; };
  }, [admin]);
  if (!admin) return null;
  const TODOS = "__todos";
  const opciones = [...(conTodos ? [{ email: TODOS, nombre: "Todos los agentes" }] : []), ...agentes.filter((a) => a.activo).map((a) => ({ email: a.email, nombre: a.nombre }))];
  return (
    <div>
      <label className="mb-1 block text-xs text-muted-foreground">Agente</label>
      <Select value={valor || (conTodos ? TODOS : "")} onValueChange={(v) => onCambio(!v || v === TODOS ? "" : v)}>
        <SelectTrigger className="h-9 w-56" aria-label="Agente">
          <SelectValue placeholder="Elige un agente">{(v: string) => opciones.find((o) => o.email === v)?.nombre ?? "Elige un agente"}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {opciones.map((o) => <SelectItem key={o.email} value={o.email}>{o.nombre}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const OPCIONES_RESULTADO: { valor: ResultadoLlamada; descripcion: string }[] = [
  { valor: "no_contesta", descripcion: "No cogió el teléfono. Se reintenta más tarde." },
  { valor: "volver_a_llamar", descripcion: "Pidió que se le llame en otro momento." },
  { valor: "interesado", descripcion: "Quiere saber más; queda en tu lista de seguimiento." },
  { valor: "reunion", descripcion: "Se agenda una reunión." },
  { valor: "no_interesa", descripcion: "No quiere el servicio. No vuelve a salir." },
  { valor: "erroneo", descripcion: "El número no existe o no es de la empresa." },
  { valor: "venta", descripcion: "Ha contratado." },
];

function localAISO(valor: string): string | undefined {
  if (!valor) return undefined;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Valor por defecto de un <input type="datetime-local">: mañana a las 10:00. */
function mananaA(hora: number): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(hora, 0, 0, 0);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** ¿La fecha escrita ya pasó? */
const pasada = (valor: string) => { const iso = localAISO(valor); return !!iso && new Date(iso).getTime() < Date.now(); };

/** Qué ha pasado con esta llamada (o una nota sin llamada). Actualiza el estado del contacto y, si hay reunión, la agenda. */
export function ResultadoDialog({
  contacto, llamadaId, contestada, onCerrar, onGuardado,
}: {
  contacto: Pick<Contacto, "id" | "empresa" | "telefono">;
  llamadaId?: string | null;
  contestada?: boolean;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [resultado, setResultado] = useState<ResultadoLlamada | "">(contestada === false ? "no_contesta" : "");
  const [nota, setNota] = useState("");
  const [proxima, setProxima] = useState(mananaA(10));
  // Sin fecha de partida: hay que escribir el día que de verdad se acordó.
  const [reunionCuando, setReunionCuando] = useState("");
  const [canal, setCanal] = useState("videollamada");
  const [importe, setImporte] = useState("");
  const [servicio, setServicio] = useState("");
  const [guardando, setGuardando] = useState(false);
  // Al elegir «Venta cerrada» se rellena con la propuesta del CRM de este cliente (si la hay). Es solo una sugerencia: se puede cambiar.
  const [sugerida, setSugerida] = useState<string | null>(null);
  useEffect(() => {
    if (resultado !== "venta" || importe || servicio || sugerida) return;
    let vivo = true;
    apiComercial<{ propuesta: { id: string; estado: string; servicio: string; importe: number } | null }>(`contactos/${contacto.id}/propuesta`)
      .then((d) => {
        if (!vivo || !d.propuesta) return;
        if (d.propuesta.importe > 0) setImporte(String(d.propuesta.importe).replace(".", ","));
        setServicio(d.propuesta.servicio);
        setSugerida(`Rellenado con la propuesta n.º ${d.propuesta.id} (${d.propuesta.estado}). Revisa el importe antes de guardar.`);
      })
      .catch(() => { /* sin propuesta: se escribe a mano */ });
    return () => { vivo = false; };
  }, [resultado, contacto.id, importe, servicio, sugerida]);

  async function guardar() {
    if (!resultado && !nota.trim()) return toast.error("Elige un resultado o escribe una nota");
    if (resultado === "volver_a_llamar" && !localAISO(proxima)) return toast.error("Indica cuándo volver a llamar");
    if (resultado === "reunion" && !localAISO(reunionCuando)) return toast.error("Indica la fecha y hora de la reunión");
    if (resultado === "venta" && !(Number(importe.replace(",", ".")) > 0)) return toast.error("Escribe el importe de la venta sin IVA");
    setGuardando(true);
    try {
      await apiComercial(`contactos/${contacto.id}/gestion`, {
        metodo: "POST",
        cuerpo: {
          resultado: resultado || undefined,
          nota: nota.trim() || undefined,
          llamadaId: llamadaId || undefined,
          proximaLlamada: resultado === "volver_a_llamar" || resultado === "interesado" ? localAISO(proxima) : undefined,
          reunion: resultado === "reunion" ? { fechaHora: localAISO(reunionCuando), canal } : undefined,
          venta: resultado === "venta" ? { importe, servicio } : undefined,
        },
      });
      toast.success(resultado === "reunion" ? "Reunión anotada: la verás en «Reuniones de contactos»" : resultado === "venta" ? "Venta anotada: queda por confirmar" : "Guardado");
      onGuardado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !guardando) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] gap-3 overflow-y-auto sm:max-w-lg">
        <DialogTitle className="flex items-center gap-2"><Call className="size-5 text-primary" /> {llamadaId ? "¿Cómo ha ido la llamada?" : "Registrar resultado"}</DialogTitle>
        <DialogDescription>{contacto.empresa} · {contacto.telefono}</DialogDescription>

        <div className="grid gap-1.5">
          {OPCIONES_RESULTADO.map((o) => (
            <div key={o.valor}>
              <button
                type="button"
                aria-pressed={resultado === o.valor}
                onClick={() => setResultado(o.valor)}
                className={cn("flex w-full flex-col rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50", resultado === o.valor && "border-primary bg-primary/5")}
              >
                <span className="font-medium">{ETIQUETA_RESULTADO[o.valor]}</span>
                <span className="text-xs text-muted-foreground">{o.descripcion}</span>
              </button>

              {resultado === o.valor && (o.valor === "volver_a_llamar" || o.valor === "interesado") && (
                <div className="mt-1.5 rounded-lg border border-primary/40 bg-primary/5 p-3">
                  <label htmlFor="rd-proxima" className="mb-1 block text-xs font-medium">{o.valor === "volver_a_llamar" ? "Volver a llamar el *" : "Volver a llamar el (opcional)"}</label>
                  <Input id="rd-proxima" type="datetime-local" className="bg-background" value={proxima} onChange={(e) => setProxima(e.target.value)} />
                </div>
              )}

              {resultado === o.valor && o.valor === "venta" && <><CamposVenta importe={importe} setImporte={setImporte} servicio={servicio} setServicio={setServicio} />{sugerida && <p className="mt-1 text-xs text-primary">{sugerida}</p>}</>}

              {resultado === o.valor && o.valor === "reunion" && (
                <div className="mt-1.5 grid gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="rd-reunion" className="mb-1 block text-xs font-medium">¿Qué día y a qué hora quedó la reunión? *</label>
                    <Input
                      id="rd-reunion"
                      type="datetime-local"
                      className="bg-background"
                      value={reunionCuando}
                      onChange={(e) => setReunionCuando(e.target.value)}
                      // Se enfoca al aparecer, para que quede a la vista sin tener que bajar.
                      ref={(el) => { if (el && !el.dataset.visto) { el.dataset.visto = "1"; el.focus(); el.scrollIntoView({ block: "nearest" }); } }}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium">Cómo</span>
                    <Select value={canal} onValueChange={(v) => v && setCanal(v)}>
                      <SelectTrigger className="h-9 w-full bg-background" aria-label="Cómo será la reunión"><SelectValue>{(v: string) => ({ videollamada: "Videollamada", llamada: "Llamada", presencial: "Presencial" }[v] ?? v)}</SelectValue></SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectItem value="videollamada">Videollamada</SelectItem>
                        <SelectItem value="llamada">Llamada</SelectItem>
                        <SelectItem value="presencial">Presencial</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {pasada(reunionCuando) && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-400">Esa fecha ya pasó. Revísala antes de guardar.</p>}
                  <p className="text-xs text-muted-foreground sm:col-span-2">Quedará en «Reuniones de contactos». No crea una reserva en Cal.com.</p>
                </div>
              )}
            </div>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Nota (opcional)</label>
          <Textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Qué dijo, qué necesita, quién decide…" className="min-h-20" />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCerrar} disabled={guardando}>{llamadaId ? "Lo registro luego" : "Cancelar"}</Button>
          <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Llamar a un contacto con el softphone del dashboard; al colgar, abre el diálogo de resultado. */
export function useLlamarContacto(alColgar: (c: Contacto, fin: ResumenFinLlamada) => void) {
  const softphone = useSoftphone();
  const llamar = useCallback(
    (c: Contacto, telefono?: string) => {
      if (!softphone.disponible) return toast.error("La telefonía no está disponible ahora mismo");
      void softphone.llamar({ telefono: telefono || c.telefono, nombre: c.empresa, contactoId: Number(c.id), alTerminar: (fin) => alColgar(c, fin) });
    },
    [softphone, alColgar]
  );
  return { llamar, disponible: softphone.disponible, ocupado: softphone.ocupado };
}

function Dato({ etiqueta, valor, enlace }: { etiqueta: string; valor: string | null | undefined; enlace?: "mail" | "web" | "tel" }) {
  if (!valor) return null;
  const href = enlace === "mail" ? `mailto:${valor}` : enlace === "web" ? (/^https?:/i.test(valor) ? valor : `https://${valor}`) : enlace === "tel" ? `tel:${valor}` : null;
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{etiqueta}</div>
      {href ? <a href={href} target={enlace === "web" ? "_blank" : undefined} rel="noreferrer" className="break-words text-sm text-primary hover:underline">{valor}</a> : <div className="break-words text-sm">{valor}</div>}
    </div>
  );
}

/** Ficha completa de un contacto: datos, botones de llamar, historial de gestiones y reuniones. */
export function FichaContacto({ id, onCambio, onCerrar, onEliminado }: { id: string; onCambio?: () => void; onCerrar?: () => void; onEliminado?: () => void }) {
  const [datos, setDatos] = useState<{ contacto: Contacto; gestiones: Gestion[]; reuniones: Reunion[]; llamadas?: LlamadaContacto[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [registrando, setRegistrando] = useState<{ llamadaId?: string | null; contestada?: boolean } | null>(null);
  const [ventana, setVentana] = useState<"correo" | "seguimiento" | "bloquear" | null>(null);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ contacto: Contacto; gestiones: Gestion[]; reuniones: Reunion[]; llamadas?: LlamadaContacto[] }>(`contactos/${id}`)
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, [id, recarga]);

  const alColgar = useCallback((_c: Contacto, fin: ResumenFinLlamada) => setRegistrando({ llamadaId: fin.llamadaId, contestada: fin.contestada }), []);
  const { llamar, ocupado } = useLlamarContacto(alColgar);

  if (error) return <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>;
  if (!datos) return <div className="space-y-2"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-32 w-full" /></div>;
  const c = datos.contacto;
  const cambiado = () => { setRecarga((n) => n + 1); onCambio?.(); };
  const llamadas = datos.llamadas ?? [];
  const intentos = Math.max(c.intentos, llamadas.length);
  // El historial junta lo anotado a mano con las llamadas que todavía no tienen resultado.
  const conResultado = new Set(datos.gestiones.map((g) => String(g.llamada_id)));
  const historial = [
    ...datos.gestiones.map((g) => ({ cuando: g.creada_en, gestion: g, llamada: llamadas.find((l) => String(l.id) === String(g.llamada_id)) })),
    ...llamadas.filter((l) => !conResultado.has(String(l.id))).map((l) => ({ cuando: l.inicio, gestion: undefined, llamada: l })),
  ].sort((a, b) => Date.parse(b.cuando) - Date.parse(a.cuando));
  const textoLlamada = (l: LlamadaContacto) => `${ETIQUETA_LLAMADA[l.estado] || l.estado}${l.duracion_seg ? ` · ${duracionCorta(l.duracion_seg)}` : ""}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{c.empresa}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2"><InsigniaEstado estado={c.estado} /><span className="text-xs text-muted-foreground">Lista: {c.lista} · {intentos} {intentos === 1 ? "intento" : "intentos"}</span></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => llamar(c)} disabled={ocupado || c.no_llamar} className="gap-1.5"><Call className="size-4" /> Llamar</Button>
          {c.telefono2 && <Button variant="outline" onClick={() => llamar(c, c.telefono2!)} disabled={ocupado || c.no_llamar} className="gap-1.5"><Call className="size-4" /> Otro teléfono</Button>}
          <Button variant={c.estado === "propuesta" ? "default" : "outline"} onClick={() => setVentana("correo")} disabled={c.no_llamar || c.baja_correo} title={c.baja_correo ? "Esta dirección se dio de baja del correo" : undefined} className="gap-1.5"><Sms className="size-4" /> {c.estado === "propuesta" ? "Escribir seguimiento de la propuesta" : "Enviar correo"}</Button>
          <Link
            href={`/comercial/precios?${new URLSearchParams({ contacto: String(c.id), empresa: c.empresa, ...(c.contacto ? { nombre: c.contacto } : {}), ...(c.email ? { email: c.email } : {}), ...(c.sector ? { sector: c.sector } : {}) }).toString()}`}
            title="Abre el catálogo con los datos de este contacto ya rellenados"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            Crear presupuesto
          </Link>
          <Button variant="outline" onClick={() => setRegistrando({})}>Registrar resultado / nota</Button>
          {c.estado !== "ganado" && <Button variant="outline" onClick={() => setVentana("seguimiento")}>Después de la reunión</Button>}
          <a
            href={`${ENLACE_CALCOM}?${new URLSearchParams({ name: c.contacto || c.empresa, ...(c.email ? { email: c.email } : {}) }).toString()}`}
            target="_blank"
            rel="noreferrer"
            title="Abre Cal.com para reservar. La reunión aparecerá en el calendario si la reserva lleva el correo o el teléfono de este contacto."
            className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            <Calendar className="size-4" /> Agendar en Cal.com
          </a>
          {onEliminado && (
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={async () => {
              if (!window.confirm(`¿Eliminar el contacto «${c.empresa}»?`) || !window.confirm("¿Seguro? Se borra con todo su historial y no se puede deshacer.")) return;
              try { await apiComercial(`contactos/${id}/eliminar`, { metodo: "POST", cuerpo: {} }); toast.success("Contacto eliminado"); onEliminado(); }
              catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo eliminar"); }
            }}>Eliminar</Button>
          )}
          {onCerrar && <Button variant="ghost" onClick={onCerrar}>Cerrar</Button>}
        </div>
      </div>

      {c.no_llamar && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          <Warning2 className="size-4 shrink-0" /> Pidió que no se le llame ni se le escriba más.
        </div>
      )}
      {c.baja_correo && !c.no_llamar && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          <Warning2 className="size-4 shrink-0" /> Se dio de baja del correo: no se le puede escribir. Las llamadas siguen permitidas.
        </div>
      )}
      {c.estado === "perdido" && c.motivo_perdida && <p className="text-sm text-muted-foreground">Motivo de la pérdida: {c.motivo_perdida}</p>}

      <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/30 p-3 sm:grid-cols-3">
        <Dato etiqueta="Teléfono" valor={c.telefono} enlace="tel" />
        <Dato etiqueta="Otro teléfono" valor={c.telefono2} enlace="tel" />
        <Dato etiqueta="Persona de contacto" valor={c.contacto} />
        <Dato etiqueta="Cargo" valor={c.cargo} />
        <Dato etiqueta="Correo" valor={c.email} enlace="mail" />
        <Dato etiqueta="Web" valor={c.web} enlace="web" />
        <Dato etiqueta="Ciudad" valor={c.ciudad} />
        <Dato etiqueta="Sector" valor={c.sector} />
        {c.proxima_llamada && <Dato etiqueta="Volver a llamar" valor={fechaHoraCorta(c.proxima_llamada)} />}
      </div>
      {c.notas && <p className="rounded-xl border p-3 text-sm"><span className="mb-0.5 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Notas de la lista</span>{c.notas}</p>}

      {datos.reuniones.length > 0 && (
        <div>
          <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-primary"><Calendar className="size-4" /> Reuniones</h4>
          <ul className="space-y-1">
            {datos.reuniones.map((m) => <li key={m.id} className="rounded-lg border px-3 py-1.5 text-sm">{fechaHoraCorta(m.fecha_hora)} · {m.canal} · <span className="text-muted-foreground">{m.estado}</span>{m.nota ? ` · ${m.nota}` : ""}</li>)}
          </ul>
        </div>
      )}

      <CorreosDelContacto contactoId={c.id} recarga={recarga} />

      <div>
        <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-primary"><Clock className="size-4" /> Historial</h4>
        {historial.length === 0 ? (
          <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">Todavía no se ha trabajado este contacto.</p>
        ) : (
          <ul className="space-y-1.5">
            {historial.map(({ cuando, gestion: g, llamada: l }) => (
              <li key={g ? `g${g.id}` : `l${l!.id}`} className="rounded-lg border px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">{fechaHoraCorta(cuando)}</span>
                  <span>{g ? g.agente : l!.agente}</span>
                  {g?.resultado && <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">{ETIQUETA_RESULTADO[g.resultado] || g.resultado}</span>}
                </div>
                {l && <p className="mt-1 flex items-center gap-1.5"><Call className="size-3.5 shrink-0 text-muted-foreground" /> Llamada: {textoLlamada(l)}</p>}
                {l && l.estado !== "en_curso" && <EscucharLlamada id={String(l.id)} />}
                {!g && l && l.estado !== "en_curso" && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-amber-700 dark:text-amber-400">Falta anotar el resultado</span>
                    <Button variant="outline" size="sm" onClick={() => setRegistrando({ llamadaId: String(l.id), contestada: l.estado === "contestada" })}>Anotar resultado</Button>
                  </div>
                )}
                {g?.nota && <p className="mt-1 whitespace-pre-wrap">{g.nota}</p>}
                {g?.proxima_llamada && <p className="mt-0.5 text-xs text-muted-foreground">Volver a llamar: {fechaHoraCorta(g.proxima_llamada)}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!c.no_llamar && (
        <button type="button" onClick={() => setVentana("bloquear")} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive">No volver a llamar a este contacto</button>
      )}

      {ventana === "correo" && <CorreoDialog contacto={c} plantillaInicial={c.estado === "propuesta" ? "propuesta" : undefined} onCerrar={() => setVentana(null)} onEnviado={() => { setVentana(null); cambiado(); }} />}
      {ventana === "seguimiento" && <SeguimientoDialog contacto={c} onCerrar={() => setVentana(null)} onGuardado={() => { setVentana(null); cambiado(); }} />}
      {ventana === "bloquear" && <NoLlamarDialog contacto={c} onCerrar={() => setVentana(null)} onGuardado={() => { setVentana(null); cambiado(); }} />}

      {registrando && (
        <ResultadoDialog
          contacto={c}
          llamadaId={registrando.llamadaId}
          contestada={registrando.contestada}
          onCerrar={() => setRegistrando(null)}
          onGuardado={() => { setRegistrando(null); cambiado(); }}
        />
      )}
    </div>
  );
}

/** Ventana con la ficha de un contacto (para abrirla desde listas y tablas). */
export function FichaDialog({ id, onCerrar, onCambio }: { id: string; onCerrar: () => void; onCambio?: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCerrar(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogTitle className="sr-only">Ficha del contacto</DialogTitle>
        <DialogDescription className="sr-only">Datos, historial y reuniones del contacto</DialogDescription>
        <FichaContacto id={id} onCambio={onCambio} onEliminado={() => { onCambio?.(); onCerrar(); }} />
      </DialogContent>
    </Dialog>
  );
}

export function AvisoSinTelefonia() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
      <Warning2 className="size-4 shrink-0" /> La telefonía no está disponible ahora mismo, así que no se puede llamar desde el navegador.
    </div>
  );
}

export function Hecho({ texto }: { texto: string }) {
  return <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400"><TickCircle className="size-3.5" /> {texto}</span>;
}

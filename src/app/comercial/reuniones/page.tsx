"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft2, ArrowRight2, Calendar, Copy, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial, ENLACE_CALCOM, fechaHoraCorta, type EventoCalendario, type RespuestaCalendario } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { useComercial } from "../contexto";
import { FichaDialog, SelectorAgente } from "../componentes";

const ZONA = "Europe/Madrid";
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dos = (n: number) => String(n).padStart(2, "0");
/** Día «AAAA-MM-DD» y hora de un instante, siempre en hora de Madrid (aunque el ordenador esté en otra zona). */
const diaMadrid = (iso: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const horaMadrid = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" });
// Las casillas del calendario son fechas sin hora: se calculan en UTC para que no las mueva ninguna zona horaria.
const claveUtc = (d: Date) => `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`;
const textoDia = (clave: string) => new Date(`${clave}T12:00:00Z`).toLocaleDateString("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

const ETIQUETA: Record<string, string> = {
  programada: "Programada", pasada: "Ya pasó", pendiente: "Pendiente de confirmar", cancelada: "Cancelada", rechazada: "Rechazada",
  agendada: "Agendada", realizada: "Realizada", no_asistio: "No asistió",
};
const ANULADAS = new Set(["cancelada", "rechazada"]);

/** Reservas de Cal.com y reuniones anotadas en el panel, con un mismo formato. */
function unir(r: RespuestaCalendario): EventoCalendario[] {
  const ahora = Date.now();
  const cal: EventoCalendario[] = r.cal.map((x) => ({
    clave: `cal-${x.id}`, id: x.id, origen: "cal", inicio: x.inicio, fin: x.fin,
    estado: x.estado === "programada" && new Date(x.fin || x.inicio).getTime() < ahora ? "pasada" : x.estado,
    titulo: x.empresa || x.nombre || x.email || x.titulo, detalle: x.titulo, nombre: x.nombre, email: x.email, telefono: x.telefono,
    enlace: x.enlace, contactoId: x.contacto_id, agente: x.agente, reprogramada: x.reprogramada, nota: null,
  }));
  const panel: EventoCalendario[] = r.panel.map((x) => ({
    clave: `panel-${x.id}`, id: x.id, origen: "panel", inicio: x.inicio, fin: null, estado: x.estado,
    titulo: x.empresa, detalle: x.canal, nombre: x.nombre, email: x.email, telefono: x.telefono,
    enlace: null, contactoId: x.contacto_id, agente: x.agente, reprogramada: false, nota: x.nota,
  }));
  return [...cal, ...panel].sort((a, b) => a.inicio.localeCompare(b.inicio));
}

const colorEvento = (e: EventoCalendario) =>
  ANULADAS.has(e.estado) ? "bg-muted text-muted-foreground line-through" : e.origen === "cal" ? "bg-primary/12 text-primary" : "bg-violet-500/12 text-violet-700 dark:text-violet-300";

export default function ReunionesPage() {
  const { admin, email } = useComercial();
  const hoy = diaMadrid(new Date());
  const [agente, setAgente] = useState("");
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 }));
  const [diaElegido, setDiaElegido] = useState(hoy);
  const [verAnuladas, setVerAnuladas] = useState(false);
  const [vista, setVista] = useState<"calendario" | "lista">("calendario");
  const [datos, setDatos] = useState<RespuestaCalendario | null>(null);
  const [cargando, setCargando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const turno = useRef(0);

  // Semanas completas (de lunes a domingo) que cubren el mes.
  const casillas = useMemo(() => {
    const primero = new Date(Date.UTC(mes.anio, mes.mes, 1));
    const antes = (primero.getUTCDay() + 6) % 7;
    const diasDelMes = new Date(Date.UTC(mes.anio, mes.mes + 1, 0)).getUTCDate();
    const total = Math.ceil((antes + diasDelMes) / 7) * 7;
    return Array.from({ length: total }, (_, i) => claveUtc(new Date(Date.UTC(mes.anio, mes.mes, 1 - antes + i))));
  }, [mes]);

  const cargar = useCallback(async () => {
    const mio = ++turno.current;
    setCargando(true); setError(null);
    try {
      const d = await apiComercial<RespuestaCalendario>("calendario", { params: { agente: admin ? agente : email, desde: casillas[0], hasta: casillas[casillas.length - 1] } });
      if (turno.current === mio) setDatos(d);
    } catch (e) {
      if (turno.current === mio) { setDatos(null); setError(e instanceof Error ? e.message : "No se pudo cargar"); }
    } finally {
      if (turno.current === mio) setCargando(false);
    }
  }, [admin, agente, email, casillas]);

  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(t);
  }, [cargar]);

  const eventos = useMemo(() => (datos ? unir(datos).filter((e) => verAnuladas || !ANULADAS.has(e.estado)) : []), [datos, verAnuladas]);
  const porDia = useMemo(() => {
    const m = new Map<string, EventoCalendario[]>();
    for (const e of eventos) { const k = diaMadrid(e.inicio); m.set(k, [...(m.get(k) || []), e]); }
    return m;
  }, [eventos]);
  const prefijoMes = `${mes.anio}-${dos(mes.mes + 1)}`;
  const diasConEventos = [...porDia.keys()].filter((k) => k.startsWith(prefijoMes)).sort();
  const delMes = diasConEventos.reduce((n, k) => n + porDia.get(k)!.length, 0);
  const evento = eventos.find((e) => e.clave === abierto) || null;
  const enlaceReserva = datos?.enlace_reserva || ENLACE_CALCOM;
  const nombreMes = new Date(Date.UTC(mes.anio, mes.mes, 15)).toLocaleDateString("es-ES", { timeZone: "UTC", month: "long", year: "numeric" });

  function moverMes(n: number) {
    const d = new Date(Date.UTC(mes.anio, mes.mes + n, 1));
    setMes({ anio: d.getUTCFullYear(), mes: d.getUTCMonth() });
    setDiaElegido(claveUtc(d));
  }
  function irAHoy() {
    setMes({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 });
    setDiaElegido(hoy);
  }

  async function sincronizar() {
    setSincronizando(true);
    try {
      await apiComercial("calendario/sincronizar", { metodo: "POST" });
      toast.success("Reservas actualizadas desde Cal.com");
      await cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    } finally {
      setSincronizando(false);
    }
  }

  async function cambiar(id: string, nuevo: string) {
    try {
      await apiComercial(`reuniones/${id}`, { metodo: "PATCH", cuerpo: { estado: nuevo } });
      toast.success("Reunión actualizada");
      void cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    }
  }

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(enlaceReserva);
      toast.success("Enlace de reserva copiado");
    } catch {
      toast.error(`No se pudo copiar. El enlace es ${enlaceReserva}`);
    }
  }

  const fila = (e: EventoCalendario) => (
    <li key={e.clave}>
      <button type="button" onClick={() => setAbierto(e.clave)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-3 py-2 text-left text-sm hover:bg-muted/40">
        <span className="w-12 shrink-0 font-semibold tabular-nums">{horaMadrid(e.inicio)}</span>
        <span className={cn("min-w-0 flex-1 truncate font-medium", ANULADAS.has(e.estado) && "text-muted-foreground line-through")}>{e.titulo}</span>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", colorEvento(e))}>{e.origen === "cal" ? "Cal.com" : "Panel"}</span>
        <span className="text-xs text-muted-foreground">{ETIQUETA[e.estado] || e.estado}</span>
      </button>
    </li>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Reuniones</h1>
          <p className="text-sm text-muted-foreground">
            {admin ? "Todas las reservas de Cal.com y las reuniones anotadas en el panel. Hora de Madrid." : "Tus reuniones y las reservas de Cal.com de tus contactos. Hora de Madrid."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-1.5" onClick={copiarEnlace}><Copy className="size-4" /> Copiar enlace de reserva</Button>
          <a href={enlaceReserva} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Calendar className="size-4" /> Abrir Cal.com
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <SelectorAgente valor={agente} onCambio={setAgente} />
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" onClick={() => moverMes(-1)} aria-label="Mes anterior"><ArrowLeft2 className="size-4" /></Button>
          <span className="inline-block w-40 text-center text-sm font-semibold first-letter:uppercase">{nombreMes}</span>
          <Button variant="outline" size="icon" onClick={() => moverMes(1)} aria-label="Mes siguiente"><ArrowRight2 className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={irAHoy}>Hoy</Button>
        </div>
        <div className="flex rounded-md border p-0.5" role="group" aria-label="Vista">
          {(["calendario", "lista"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setVista(v)} aria-pressed={vista === v} className={cn("rounded px-3 py-1 text-sm capitalize", vista === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{v}</button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={verAnuladas} onChange={(e) => setVerAnuladas(e.target.checked)} /> Ver canceladas
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {datos ? `${delMes === 1 ? "1 reunión" : `${delMes} reuniones`} en el mes` : ""}
            {datos?.ultima_sincronizacion ? ` · Cal.com al día a las ${horaMadrid(datos.ultima_sincronizacion)}` : ""}
          </span>
          {admin ? (
            <Button variant="outline" size="sm" className="gap-1.5" disabled={sincronizando} onClick={sincronizar}>
              <Refresh2 className={cn("size-3.5", sincronizando && "animate-spin")} /> Actualizar desde Cal.com
            </Button>
          ) : (
            <Button variant="outline" size="icon" onClick={() => void cargar()} aria-label="Actualizar" title="Actualizar"><Refresh2 className={cn("size-4", cargando && "animate-spin")} /></Button>
          )}
        </div>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}

      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" /> Reserva de Cal.com</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-violet-500" /> Anotada en el panel</span>
      </div>

      {vista === "calendario" ? (
        <>
          <div className={cn("overflow-hidden rounded-xl border bg-card shadow-sm", cargando && "opacity-70")}>
            <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground">
              {DIAS.map((d) => <div key={d} className="py-2">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {casillas.map((k) => {
                const lista = porDia.get(k) || [];
                const delMismoMes = k.startsWith(prefijoMes);
                return (
                  <div key={k} data-dia={k} className={cn("min-h-16 min-w-0 border-r border-b p-1 sm:min-h-28", !delMismoMes && "bg-muted/30", k === diaElegido && "ring-2 ring-primary ring-inset")}>
                    <button type="button" onClick={() => setDiaElegido(k)} aria-label={`${textoDia(k)}: ${lista.length} reuniones`} className="flex w-full items-center justify-between gap-1 text-left">
                      <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums", k === hoy ? "bg-primary font-semibold text-primary-foreground" : !delMismoMes && "text-muted-foreground")}>{Number(k.slice(8))}</span>
                      {lista.length > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-[11px] font-semibold text-primary sm:hidden">{lista.length}</span>}
                    </button>
                    <div className="mt-1 hidden space-y-1 sm:block">
                      {lista.slice(0, 3).map((e) => (
                        <button key={e.clave} type="button" onClick={() => { setDiaElegido(k); setAbierto(e.clave); }} title={`${horaMadrid(e.inicio)} · ${e.titulo}`} className={cn("block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium", colorEvento(e))}>
                          {horaMadrid(e.inicio)} {e.titulo}
                        </button>
                      ))}
                      {lista.length > 3 && <button type="button" onClick={() => setDiaElegido(k)} className="px-1.5 text-[11px] text-muted-foreground hover:underline">+ {lista.length - 3} más</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <section>
            <h2 className="mb-2 text-sm font-semibold first-letter:uppercase">{textoDia(diaElegido)}</h2>
            {(porDia.get(diaElegido) || []).length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">No hay reuniones este día.</p>
            ) : (
              <ul className="space-y-1.5">{porDia.get(diaElegido)!.map(fila)}</ul>
            )}
          </section>
        </>
      ) : diasConEventos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground"><Calendar className="size-6" /> No hay reuniones este mes.</div>
      ) : (
        <div className="space-y-3">
          {diasConEventos.map((k) => (
            <section key={k}>
              <h2 className="mb-1.5 text-sm font-semibold first-letter:uppercase">{textoDia(k)}</h2>
              <ul className="space-y-1.5">{porDia.get(k)!.map(fila)}</ul>
            </section>
          ))}
        </div>
      )}

      <Dialog open={!!evento} onOpenChange={(o) => { if (!o) setAbierto(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          {evento && (
            <>
              <DialogTitle>{evento.titulo}</DialogTitle>
              <DialogDescription>
                {fechaHoraCorta(evento.inicio)} · {evento.origen === "cal" ? "Reserva de Cal.com" : "Anotada en el panel"} · {ETIQUETA[evento.estado] || evento.estado}
                {evento.reprogramada ? " · reprogramada" : ""}
              </DialogDescription>
              <dl className="space-y-1.5 text-sm">
                {([["Reunión", evento.detalle], ["Persona", evento.nombre], ["Correo", evento.email], ["Teléfono", evento.telefono], ["Agente", evento.agente], ["Nota", evento.nota]] as const)
                  .filter(([, v]) => !!v)
                  .map(([t, v]) => (
                    <div key={t} className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">{t}</dt><dd className="min-w-0 break-words">{v}</dd></div>
                  ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                {evento.enlace && /^https:\/\//i.test(evento.enlace) && !ANULADAS.has(evento.estado) && (
                  <a href={evento.enlace} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">Entrar en la videollamada</a>
                )}
                {evento.contactoId && <Button size="sm" variant="outline" onClick={() => { setFicha(evento.contactoId); setAbierto(null); }}>Ver ficha del contacto</Button>}
                {evento.origen === "panel" && evento.estado === "agendada" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => cambiar(evento.id, "realizada")}>Realizada</Button>
                    <Button size="sm" variant="outline" onClick={() => cambiar(evento.id, "no_asistio")}>No asistió</Button>
                    <Button size="sm" variant="ghost" onClick={() => cambiar(evento.id, "cancelada")}>Cancelar reunión</Button>
                  </>
                )}
              </div>
              {evento.origen === "cal" && <p className="text-xs text-muted-foreground">Para cambiar la hora o cancelar esta reserva hay que hacerlo en Cal.com; el cambio llega aquí en unos minutos.</p>}
            </>
          )}
        </DialogContent>
      </Dialog>

      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
    </div>
  );
}

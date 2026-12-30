"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft2, ArrowRight2, Calendar, Copy, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { apiComercial, ENLACE_CALCOM, type EventoCalendario, type PestanaReuniones, type RespuestaCalendario, type RespuestaReservas } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { useComercial } from "../contexto";
import { FichaDialog, SelectorAgente } from "../componentes";
import { ANULADAS, colorEvento, deCal, dePanel, diaMadrid, dos, ETIQUETA, horaMadrid, unir } from "./formato";
import { copiar, DetalleReunion } from "./detalle-reunion";
import { ListaReuniones, POR_PAGINA } from "./lista-reuniones";
import { AvisoCuando, useAhora } from "./aviso-cuando";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
// Las casillas del calendario son fechas sin hora: se calculan en UTC para que no las mueva ninguna zona horaria.
const claveUtc = (d: Date) => `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`;
const textoDia = (clave: string) => new Date(`${clave}T12:00:00Z`).toLocaleDateString("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Se usa en dos pantallas: las reservas de Cal.com y las reuniones anotadas desde los contactos del panel. */
export function VistaReuniones({ origen }: { origen: "cal" | "panel" }) {
  const esCal = origen === "cal";
  const ahora = useAhora();
  const { admin, email } = useComercial();
  const hoy = diaMadrid(new Date());
  const [agente, setAgente] = useState("");
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 }));
  const [diaElegido, setDiaElegido] = useState(hoy);
  const [verAnuladas, setVerAnuladas] = useState(false);
  const [vista, setVista] = useState<"lista" | "calendario">("lista");
  const [pestana, setPestana] = useState<PestanaReuniones>("proximas");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [reservas, setReservas] = useState<RespuestaReservas | null>(null);
  const turnoLista = useRef(0);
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
      const d = await apiComercial<RespuestaCalendario>("calendario", { params: { origen, agente: admin ? agente : email, desde: casillas[0], hasta: casillas[casillas.length - 1] } });
      if (turno.current === mio) setDatos(d);
    } catch (e) {
      if (turno.current === mio) { setDatos(null); setError(e instanceof Error ? e.message : "No se pudo cargar"); }
    } finally {
      if (turno.current === mio) setCargando(false);
    }
  }, [origen, admin, agente, email, casillas]);

  const cargarLista = useCallback(async () => {
    const mio = ++turnoLista.current;
    setCargando(true); setError(null);
    try {
      const d = await apiComercial<RespuestaReservas>("reservas", { params: { origen, agente: admin ? agente : email, pestana, q: buscar.trim(), limit: POR_PAGINA, offset: (pagina - 1) * POR_PAGINA } });
      if (turnoLista.current === mio) setReservas(d);
    } catch (e) {
      if (turnoLista.current === mio) { setReservas(null); setError(e instanceof Error ? e.message : "No se pudo cargar"); }
    } finally {
      if (turnoLista.current === mio) setCargando(false);
    }
  }, [origen, admin, agente, email, pestana, buscar, pagina]);

  const recargar = vista === "lista" ? cargarLista : cargar;
  useEffect(() => {
    const t = setTimeout(() => void recargar(), 250);
    return () => clearTimeout(t);
  }, [recargar]);

  const deLaLista = useMemo<EventoCalendario[] | null>(() => (reservas ? reservas.reservas.map((x) => (x.origen === "cal" ? deCal(x.datos) : dePanel(x.datos))) : null), [reservas]);

  const eventos = useMemo(() => (datos ? unir(datos).filter((e) => verAnuladas || !ANULADAS.has(e.estado)) : []), [datos, verAnuladas]);
  const porDia = useMemo(() => {
    const m = new Map<string, EventoCalendario[]>();
    for (const e of eventos) { const k = diaMadrid(e.inicio); m.set(k, [...(m.get(k) || []), e]); }
    return m;
  }, [eventos]);
  const prefijoMes = `${mes.anio}-${dos(mes.mes + 1)}`;
  const diasConEventos = [...porDia.keys()].filter((k) => k.startsWith(prefijoMes)).sort();
  const delMes = diasConEventos.reduce((n, k) => n + porDia.get(k)!.length, 0);
  // Las flechas del panel recorren lo que se está viendo: la página de la lista o las reuniones del calendario.
  const visibles = vista === "lista" ? deLaLista || [] : eventos;
  const posicion = visibles.findIndex((e) => e.clave === abierto);
  const evento = posicion >= 0 ? visibles[posicion] : null;
  const respuesta = vista === "lista" ? reservas : datos;
  const enlaceReserva = respuesta?.enlace_reserva || ENLACE_CALCOM;
  const anfitrion = respuesta?.anfitrion || { nombre: "N8N Automatizaciones", correo: "soporte@automatizacionesn8n.com" };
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
      await recargar();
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
      void recargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    }
  }

  async function marcar(e: EventoCalendario, resultado: "asistio" | "no_asistio" | null) {
    try {
      await apiComercial(`reuniones-cal/${e.id}/asistencia`, { metodo: "POST", cuerpo: { resultado } });
      toast.success(resultado === "no_asistio" ? "Anotado: no se presentó. Pasa a Seguimientos" : resultado === "asistio" ? "Anotado: se presentó" : "Marca quitada");
      void recargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo anotar");
    }
  }

  const fila = (e: EventoCalendario) => (
    <li key={e.clave}>
      <button type="button" onClick={() => setAbierto(e.clave)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-3 py-2 text-left text-sm hover:bg-muted/40">
        <span className="w-12 shrink-0 font-semibold tabular-nums">{horaMadrid(e.inicio)}</span>
        <span className={cn("min-w-0 flex-1 truncate font-medium", ANULADAS.has(e.estado) && "text-muted-foreground line-through")}>{e.titulo}</span>
        <span className="text-xs text-muted-foreground">{ETIQUETA[e.estado] || e.estado}</span>
        <AvisoCuando evento={e} ahora={ahora} />
      </button>
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{esCal ? "Reuniones de Cal.com" : "Reuniones de contactos"}</h1>
          <p className="text-sm text-muted-foreground">
            {esCal
              ? "Todas las reservas hechas en Cal.com. Hora de Madrid."
              : "Las que se anotan al marcar «Reunión agendada» en un contacto. Cuando pasen, márcalas como realizadas. Hora de Madrid."}
          </p>
        </div>
        {esCal && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-1.5" onClick={() => copiar(enlaceReserva, "Enlace de reserva")}><Copy className="size-4" /> Copiar enlace de reserva</Button>
          <a href={enlaceReserva} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Calendar className="size-4" /> Abrir Cal.com
          </a>
        </div>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
        <SelectorAgente valor={agente} onCambio={setAgente} />
        <div className="flex rounded-md border p-0.5" role="group" aria-label="Vista">
          {(["lista", "calendario"] as const).map((v) => (
            <button key={v} type="button" onClick={() => { setVista(v); setAbierto(null); }} aria-pressed={vista === v} className={cn("rounded px-3 py-1 text-sm capitalize", vista === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{v}</button>
          ))}
        </div>
        {vista === "calendario" && (
        <>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" onClick={() => moverMes(-1)} aria-label="Mes anterior"><ArrowLeft2 className="size-4" /></Button>
          <span className="inline-block w-40 text-center text-sm font-semibold first-letter:uppercase">{nombreMes}</span>
          <Button variant="outline" size="icon" onClick={() => moverMes(1)} aria-label="Mes siguiente"><ArrowRight2 className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={irAHoy}>Hoy</Button>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={verAnuladas} onChange={(e) => setVerAnuladas(e.target.checked)} /> Ver canceladas
        </label>
        </>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {vista === "calendario" && datos ? `${delMes === 1 ? "1 reunión" : `${delMes} reuniones`} en el mes · ` : ""}
            {esCal && respuesta?.ultima_sincronizacion ? `Cal.com al día a las ${horaMadrid(respuesta.ultima_sincronizacion)}` : ""}
          </span>
          {admin && esCal ? (
            <Button variant="outline" size="sm" className="gap-1.5" disabled={sincronizando} onClick={sincronizar}>
              <Refresh2 className={cn("size-3.5", sincronizando && "animate-spin")} /> Actualizar desde Cal.com
            </Button>
          ) : (
            <Button variant="outline" size="icon" onClick={() => void recargar()} aria-label="Actualizar" title="Actualizar"><Refresh2 className={cn("size-4", cargando && "animate-spin")} /></Button>
          )}
        </div>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}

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
      ) : (
        <ListaReuniones
          pestana={pestana}
          onPestana={(v) => { setPestana(v); setPagina(1); setAbierto(null); }}
          buscar={buscar}
          onBuscar={(t) => { setBuscar(t); setPagina(1); }}
          cuentas={reservas?.cuentas || null}
          eventos={deLaLista}
          total={reservas?.total || 0}
          pagina={pagina}
          onPagina={(n) => { setPagina(n); setAbierto(null); }}
          cargando={cargando}
          anfitrion={anfitrion}
          ahora={ahora}
          sinConfirmar={esCal}
          seleccionada={abierto}
          onAbrir={setAbierto}
          onMarcar={esCal ? (e, r) => void marcar(e, r) : undefined}
        />
      )}

      <DetalleReunion
        evento={evento}
        anfitrion={anfitrion}
        ahora={ahora}
        onCerrar={() => setAbierto(null)}
        onAnterior={posicion > 0 ? () => setAbierto(visibles[posicion - 1].clave) : undefined}
        onSiguiente={posicion >= 0 && posicion < visibles.length - 1 ? () => setAbierto(visibles[posicion + 1].clave) : undefined}
        onVerFicha={(id) => { setFicha(id); setAbierto(null); }}
        onCambiar={cambiar}
      />

      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void recargar()} />}
    </div>
  );
}

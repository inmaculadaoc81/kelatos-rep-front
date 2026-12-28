"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { Call, Calendar, Clock, Refresh2, Profile2User, TickCircle, Timer1 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial, fechaHoraCorta, tiempoHablado, type Contacto, type EventoCalendario, type RespuestaReservas } from "@/lib/comercial";
import { deCal, dePanel } from "./reuniones/formato";
import { AvisoCuando, useAhora } from "./reuniones/aviso-cuando";
import { useSoftphone, type ResumenFinLlamada } from "../(app)/softphone";
import { useComercial } from "./contexto";
import { ObjetivosDelDia } from "./objetivos";
import { HoySeller } from "./hoy-seller";
import { puntosLlamada } from "./puntos-llamada";
import { FiltrosSectorCiudad } from "./filtros-contacto";
import { AvisoSinTelefonia, FichaDialog, InsigniaEstado, ResultadoDialog, SelectorAgente, useLlamarContacto } from "./componentes";

interface Resumen { hoy: { llamadas: number; contestadas: number; segundos: number; interesados: number; reuniones: number; ventas: number }; reuniones_proximas: number }
interface Cola { contactos: Contacto[]; por_estado: Record<string, number> }

function HoySetter() {
  const { admin, email, nombre } = useComercial();
  const softphone = useSoftphone();
  const [agente, setAgente] = useState(admin ? "" : email);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cola, setCola] = useState<Cola | null>(null);
  const [reuniones, setReuniones] = useState<EventoCalendario[]>([]);
  const ahora = useAhora();
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [saltados, setSaltados] = useState<string[]>([]);
  // Qué contactos nuevos quiere llamar. Se recuerda en este navegador; «ciudadAplicada» espera a que se termine de escribir.
  const [filtro, setFiltro] = useState<{ sector: string; ciudad: string } | null>(null);
  const [ciudadAplicada, setCiudadAplicada] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      let guardado = { sector: "", ciudad: "" };
      try { guardado = { ...guardado, ...JSON.parse(localStorage.getItem(`comercial-filtro-hoy:${email}`) || "{}") }; } catch {}
      setFiltro(guardado);
      setCiudadAplicada(guardado.ciudad);
    }, 0);
    return () => clearTimeout(t);
  }, [email]);
  const cambiarFiltro = (cambio: Partial<{ sector: string; ciudad: string }>) => {
    const nuevo = { sector: "", ciudad: "", ...filtro, ...cambio };
    setFiltro(nuevo);
    try { localStorage.setItem(`comercial-filtro-hoy:${email}`, JSON.stringify(nuevo)); } catch {}
  };
  useEffect(() => {
    const t = setTimeout(() => setCiudadAplicada(filtro?.ciudad ?? ""), 450);
    return () => clearTimeout(t);
  }, [filtro?.ciudad]);
  const sectorElegido = filtro?.sector ?? "";
  const filtroListo = filtro !== null;
  const [ficha, setFicha] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<{ contacto: Contacto; llamadaId: string | null; contestada: boolean } | null>(null);

  const cargar = useCallback(async () => {
    if (!agente) { setCargando(false); return; }
    if (!filtroListo) return;
    setCargando(true); setError(null);
    try {
      const [r, c, m] = await Promise.all([
        apiComercial<Resumen>("resumen", { params: { agente } }),
        apiComercial<Cola>("cola", { params: { agente, limit: 25, sector: sectorElegido, ciudad: ciudadAplicada.trim() } }),
        apiComercial<RespuestaReservas>("reservas", { params: { agente, pestana: "proximas", limit: 6 } }),
      ]);
      setResumen(r); setCola(c); setReuniones(m.reservas.map((x) => (x.origen === "cal" ? deCal(x.datos) : dePanel(x.datos)))); setSaltados([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
    } finally {
      setCargando(false);
    }
  }, [agente, filtroListo, sectorElegido, ciudadAplicada]);

  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(t);
  }, [cargar]);
  const cargarRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => { cargarRef.current = cargar; }, [cargar]);

  // Modo automático: marca solo al siguiente contacto, uno tras otro, con cuenta atrás entre llamadas.
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  const [segundos, setSegundos] = useState(10);
  const [cuenta, setCuenta] = useState<number | null>(null);
  const [llamadosAuto, setLlamadosAuto] = useState<string[]>([]);
  const [hechasAuto, setHechasAuto] = useState(0);
  useEffect(() => { autoRef.current = auto; }, [auto]);
  useEffect(() => {
    const t = setTimeout(() => { try { const v = Number(localStorage.getItem("comercial-auto-segundos")); if (v >= 3 && v <= 120) setSegundos(v); } catch {} }, 0);
    return () => clearTimeout(t);
  }, []);

  const alColgar = useCallback((c: Contacto, fin: ResumenFinLlamada) => {
    if (autoRef.current && fin.contestada === false) {
      // No contestó: se anota solo y se sigue, sin pedir nada al agente.
      void apiComercial(`contactos/${c.id}/gestion`, { metodo: "POST", cuerpo: { resultado: "no_contesta", llamadaId: fin.llamadaId || undefined } })
        .then(() => { toast.message(`${c.empresa}: no contestó`); })
        .catch(() => toast.error(`No se pudo anotar «no contesta» de ${c.empresa}`))
        .finally(() => void cargarRef.current());
      return;
    }
    setPendiente({ contacto: c, llamadaId: fin.llamadaId, contestada: fin.contestada });
  }, []);
  const { llamar: llamarBase, ocupado } = useLlamarContacto(alColgar);
  const [enCurso, setEnCurso] = useState<Contacto | null>(null);
  const llamar = useCallback((c: Contacto) => { setEnCurso(c); llamarBase(c); }, [llamarBase]);

  const lista = (cola?.contactos ?? []).filter((c) => !saltados.includes(c.id) && !(auto && llamadosAuto.includes(c.id)));
  const siguiente = lista[0];
  const resto = lista.slice(1, 9);
  const llamarAuto = useCallback((c: Contacto) => {
    setLlamadosAuto((l) => [...l, c.id]);
    setHechasAuto((n) => n + 1);
    setCuenta(null);
    llamar(c);
  }, [llamar]);
  const esperando = auto && !pendiente && !ocupado && !cargando && softphone.disponible;
  // Arranca la cuenta atrás cuando no hay nada en curso y hay a quién llamar.
  useEffect(() => {
    if (!esperando) { const t = setTimeout(() => setCuenta(null), 0); return () => clearTimeout(t); }
    if (!siguiente) { const t = setTimeout(() => { setAuto(false); setCuenta(null); toast.message("Llamadas automáticas terminadas: no quedan contactos en la cola."); }, 0); return () => clearTimeout(t); }
    const t = setTimeout(() => setCuenta((c) => (c === null ? segundos : c)), 0);
    return () => clearTimeout(t);
  }, [esperando, siguiente, segundos]);
  useEffect(() => {
    if (cuenta === null || !esperando) return;
    if (cuenta <= 0) { const t0 = setTimeout(() => { if (siguiente) llamarAuto(siguiente); }, 0); return () => clearTimeout(t0); }
    const t = setTimeout(() => setCuenta((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cuenta, esperando, siguiente, llamarAuto]);
  const porEstado = cola?.por_estado ?? {};
  const totalEnCola = (porEstado.pendiente ?? 0) + (porEstado.volver_a_llamar ?? 0) + (porEstado.no_contesta ?? 0) + (porEstado.interesado ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{admin ? "Hoy" : `Hola, ${nombre.split(" ")[0]}`}</h1>
          <p className="text-sm text-muted-foreground">{admin ? "Elige un agente para ver su día." : "Estos son los contactos que sacamos de los reels: ya comentaron y les interesa. Pulsa Llamar y el sistema marca desde tu ordenador."}</p>
        </div>
        <div className="flex items-end gap-2">
          <SelectorAgente valor={agente} onCambio={setAgente} conTodos={false} />
          <Button variant="outline" size="icon" onClick={() => void cargar()} title="Actualizar"><Refresh2 className={cargando ? "size-4 animate-spin" : "size-4"} /></Button>
        </div>
      </div>

      {!softphone.disponible && <AvisoSinTelefonia />}
      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      {admin && !agente && <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Elige un agente arriba. Si todavía no hay ninguno, dalo de alta en <Link href="/comercial/admin/agentes" className="text-primary underline">Agentes</Link>.</div>}

      {agente && (
        <>
          <div className={`flex flex-wrap items-center gap-3 rounded-xl border p-3.5 shadow-sm ${auto ? "border-primary/50 bg-primary/5" : "bg-card"}`}>
            <div className="min-w-60 flex-1">
              <div className="text-sm font-semibold">{auto ? "Llamadas automáticas activadas" : "Llamadas automáticas"}</div>
              <div className="text-xs text-muted-foreground">
                {!auto && "El sistema marca solo al siguiente contacto, tú contestas y cierras la venta. Al terminar, cuenta atrás y marca el siguiente."}
                {auto && ocupado && "En llamada… al colgar te pedirá el resultado (si no contestan, se anota solo)."}
                {auto && !ocupado && pendiente && "Anota cómo ha ido la llamada para seguir con la siguiente."}
                {auto && !ocupado && !pendiente && cuenta !== null && siguiente && <>Llamando a <b>{siguiente.empresa}</b> en <b className="tabular-nums">{cuenta}</b> s</>}
                {auto && !ocupado && !pendiente && cuenta === null && cargando && "Buscando al siguiente contacto…"}
              </div>
            </div>
            {auto && <span className="rounded-md bg-background px-2 py-1 text-xs tabular-nums">Esta tanda: {hechasAuto}</span>}
            {!auto && (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">Pausa entre llamadas
                <select className="h-8 rounded-md border bg-background px-2 text-sm text-foreground" value={segundos} onChange={(e) => { const v = Number(e.target.value); setSegundos(v); try { localStorage.setItem("comercial-auto-segundos", String(v)); } catch {} }}>
                  {[5, 10, 15, 20, 30, 60].map((n) => <option key={n} value={n}>{n} segundos</option>)}
                </select>
              </label>
            )}
            {auto && cuenta !== null && siguiente && <Button size="sm" onClick={() => llamarAuto(siguiente)}>Llamar ya</Button>}
            {auto && cuenta !== null && siguiente && <Button size="sm" variant="outline" onClick={() => { setLlamadosAuto((l) => [...l, siguiente.id]); setCuenta(null); }}>Saltar este</Button>}
            {!auto ? (
              <Button className="gap-2" disabled={!softphone.disponible || !siguiente || ocupado} onClick={() => { setLlamadosAuto([]); setHechasAuto(0); setAuto(true); if (siguiente) llamarAuto(siguiente); }}><Call className="size-4" /> Iniciar llamadas automáticas</Button>
            ) : (
              <Button variant="destructive" onClick={() => { setAuto(false); setCuenta(null); }}>Pausar</Button>
            )}
          </div>

          {enCurso && (ocupado || pendiente) && (() => {
            const p = puntosLlamada(enCurso);
            return (
              <div className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/5 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="relative flex size-3"><span className={`absolute inline-flex size-full rounded-full bg-emerald-500 ${ocupado ? "animate-ping opacity-75" : "opacity-0"}`} /><span className="relative inline-flex size-3 rounded-full bg-emerald-500" /></span>
                    <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">{ocupado ? "Llamada en curso" : "Llamada terminada: anota el resultado"}</span>
                  </div>
                  <span className="rounded-md bg-background px-2 py-0.5 text-xs text-muted-foreground">{p.tipo}</span>
                </div>
                <div className="mt-2 text-xl font-semibold">{enCurso.empresa}</div>
                <div className="text-sm text-muted-foreground">{[enCurso.contacto, enCurso.cargo, enCurso.telefono].filter(Boolean).join(" · ")}</div>
                <Preparacion p={p} />
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { t: "Llamadas hoy", v: resumen?.hoy.llamadas, i: Call },
              { t: "Contestadas", v: resumen?.hoy.contestadas, i: TickCircle },
              { t: "Tiempo hablado", v: resumen ? tiempoHablado(resumen.hoy.segundos) : undefined, i: Timer1 },
              { t: "Interesados hoy", v: resumen?.hoy.interesados, i: Profile2User },
              { t: "Reuniones agendadas hoy", v: resumen?.hoy.reuniones, i: Calendar },
              { t: "Contactos de reels en cola", v: cola ? totalEnCola : undefined, i: Clock },
            ].map((x) => (
              <div key={x.t} className="rounded-xl border bg-card p-3 shadow-sm">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><x.i className="size-3.5" /> {x.t}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{x.v === undefined ? <Skeleton className="h-6 w-12" /> : x.v}</div>
              </div>
            ))}
          </div>

          <ObjetivosDelDia agente={agente} llamadas={resumen?.hoy.llamadas} reuniones={resumen?.hoy.reuniones} />

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-primary">Siguiente llamada</h2>
              {cargando && !cola ? (
                <Skeleton className="h-44 w-full" />
              ) : !siguiente ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No tienes llamadas pendientes ahora mismo. {totalEnCola === 0 ? "Aquí solo salen contactos de reels virales. En Scrapping → Reels virales pulsa «Mandar a llamar» en un reel para traerlos." : "Los «volver a llamar» y «no contesta» volverán cuando toque."}
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-primary/30 bg-card p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xl font-semibold">{siguiente.empresa}</div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{[siguiente.contacto, siguiente.cargo].filter(Boolean).join(" · ") || "Sin persona de contacto"}</div>
                    </div>
                    <InsigniaEstado estado={siguiente.estado} />
                  </div>
                  <div className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    <div><span className="text-muted-foreground">Teléfono:</span> <span className="font-medium tabular-nums">{siguiente.telefono}</span></div>
                    {siguiente.ciudad && <div><span className="text-muted-foreground">Ciudad:</span> {siguiente.ciudad}</div>}
                    {siguiente.sector && <div><span className="text-muted-foreground">Sector:</span> {siguiente.sector}</div>}
                    {siguiente.web && <div className="truncate"><span className="text-muted-foreground">Web:</span> {siguiente.web}</div>}
                    {siguiente.intentos > 0 && <div><span className="text-muted-foreground">Intentos:</span> {siguiente.intentos}</div>}
                    {siguiente.proxima_llamada && <div><span className="text-muted-foreground">Quedó en:</span> {fechaHoraCorta(siguiente.proxima_llamada)}</div>}
                  </div>
                  {siguiente.ficha?.instagram && (
                    <div className="mt-3 rounded-lg bg-muted/40 p-2.5 text-sm">
                      <a href={`https://instagram.com/${siguiente.ficha.instagram}`} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">@{siguiente.ficha.instagram}</a>
                      {siguiente.ficha.seguidores ? <span className="text-muted-foreground"> · {siguiente.ficha.seguidores.toLocaleString("es-ES")} seguidores</span> : null}
                      {siguiente.ficha.comentario && <p className="mt-1 text-muted-foreground">Comentó en un reel{siguiente.ficha.reel_autor ? ` de @${siguiente.ficha.reel_autor}` : ""}: «{siguiente.ficha.comentario}»</p>}
                    </div>
                  )}
                  {!siguiente.ficha?.instagram && siguiente.notas && <p className="mt-3 rounded-lg bg-muted/40 p-2 text-sm">{siguiente.notas}</p>}
                  <div className="mt-4 rounded-xl border bg-muted/20 p-3">
                    <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-primary">Prepárate antes de llamar</span><span className="rounded-md bg-background px-2 py-0.5 text-xs text-muted-foreground">{puntosLlamada(siguiente).tipo}</span></div>
                    <Preparacion p={puntosLlamada(siguiente)} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="lg" className="gap-2" disabled={ocupado || !softphone.disponible} onClick={() => llamar(siguiente)}><Call className="size-5" /> Llamar</Button>
                    <Button variant="outline" onClick={() => setFicha(siguiente.id)}>Ver ficha</Button>
                    <Button variant="ghost" onClick={() => setSaltados((s) => [...s, siguiente.id])}>Saltar</Button>
                  </div>
                </div>
              )}

              {resto.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Después</h3>
                  <ul className="divide-y rounded-xl border bg-card">
                    {resto.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                        <button type="button" onClick={() => setFicha(c.id)} className="min-w-0 flex-1 text-left hover:underline"><span className="font-medium">{c.empresa}</span> <span className="text-muted-foreground">· {c.telefono}{c.ficha?.instagram ? ` · @${c.ficha.instagram}` : ""}{c.sector ? ` · ${c.sector}` : ""}</span></button>
                        <InsigniaEstado estado={c.estado} />
                        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={ocupado || !softphone.disponible} onClick={() => llamar(c)}><Call className="size-3.5" /> Llamar</Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-primary">Próximas reuniones</h2>
              {reuniones.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Sin reuniones agendadas.</p>
              ) : (
                <ul className="space-y-1.5">
                  {reuniones.map((m) => (
                    <li key={m.clave}>
                      <Link href={m.origen === "cal" ? "/comercial/reuniones" : "/comercial/reuniones-contactos"} className="block rounded-xl border bg-card px-3 py-2 text-sm hover:bg-muted/40">
                        <div className="truncate font-medium">{m.titulo}</div>
                        <div className="text-xs text-muted-foreground">{fechaHoraCorta(m.inicio)} · {m.origen === "cal" ? "Cal.com" : m.detalle}</div>
                        <AvisoCuando evento={m} ahora={ahora} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/comercial/reuniones" className="text-primary hover:underline">Ver las de Cal.com</Link>
                <Link href="/comercial/reuniones-contactos" className="text-primary hover:underline">Ver las de contactos</Link>
              </div>
            </section>
          </div>
        </>
      )}

      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
      {pendiente && (
        <ResultadoDialog
          contacto={pendiente.contacto}
          llamadaId={pendiente.llamadaId}
          contestada={pendiente.contestada}
          onCerrar={() => { setPendiente(null); void cargar(); }}
          onGuardado={() => { setPendiente(null); void cargar(); }}
        />
      )}
    </div>
  );
}

function Preparacion({ p }: { p: ReturnType<typeof puntosLlamada> }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">A qué se dedica</div>
        {p.queHace.length ? <ul className="space-y-1 text-sm">{p.queHace.map((x, k) => <li key={k}>• {x}</li>)}</ul> : <p className="text-sm text-muted-foreground">No tenemos más datos: pregúntale a qué se dedica.</p>}
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Qué contarle</div>
        <p className="rounded-lg bg-background p-2.5 text-sm">{p.gancho}</p>
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{p.consejos.map((x, k) => <li key={k}>{k + 1}. {x}</li>)}</ul>
      </div>
    </div>
  );
}

/** Cada rol ve su propio «Hoy»: el setter, la cola de llamadas; el seller, sus reuniones, propuestas y seguimientos. */
export default function HoyPage() {
  const { admin, rol } = useComercial();
  return rol === "seller" && !admin ? <HoySeller /> : <HoySetter />;
}

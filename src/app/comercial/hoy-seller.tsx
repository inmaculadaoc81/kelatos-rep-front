"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial, fechaHoraCorta, type RespuestaReservas } from "@/lib/comercial";
import { deCal, dePanel } from "./reuniones/formato";
import { AvisoCuando, useAhora } from "./reuniones/aviso-cuando";
import { puntosLlamada } from "./puntos-llamada";
import { FichaDialog, InsigniaEstado } from "./componentes";
import { useComercial } from "./contexto";

interface Gestion { agente: string; tipo: string; resultado: string | null; nota: string | null; creada_en: string }
interface FilaSeller {
  id: string; empresa: string; contacto: string | null; telefono: string | null; email: string | null; sector: string | null; ciudad: string | null;
  estado: string; setter: string | null; proxima_llamada: string | null; ultima_gestion: string | null; dias?: number;
  ficha: Record<string, string | number | undefined> | null; gestiones: Gestion[];
}
interface RespuestaSeller { reuniones: RespuestaReservas["reservas"]; propuestas: FilaSeller[]; seguimientos: FilaSeller[]; nuevos: FilaSeller[] }

/** Lo último que se habló con la persona (de las notas del setter), para no empezar de cero. */
function Contexto({ f }: { f: FilaSeller }) {
  const notas = f.gestiones.filter((g) => g.nota).slice(0, 2);
  const p = puntosLlamada({ empresa: f.empresa, sector: f.sector, ciudad: f.ciudad, web: null, notas: null, ficha: (f.ficha || {}) as never });
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
      {notas.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Lo que anotó el setter</div>
          {notas.map((g, k) => <p key={k}>• {g.nota} <span className="text-xs text-muted-foreground">({fechaHoraCorta(g.creada_en)})</span></p>)}
        </div>
      )}
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">A qué se dedica</div>
        {p.queHace.length ? <ul className="space-y-0.5">{p.queHace.map((x, k) => <li key={k}>• {x}</li>)}</ul> : <p className="text-muted-foreground">Sin más datos: pregúntale a qué se dedica.</p>}
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Qué proponerle</div>
        <p>{p.gancho}</p>
      </div>
    </div>
  );
}

function Tarjeta({ f, detalle, onFicha }: { f: FilaSeller; detalle?: string; onFicha: (id: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <li className="rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{f.empresa}</div>
          <div className="truncate text-xs text-muted-foreground">
            {[f.contacto, f.telefono, f.ciudad].filter(Boolean).join(" · ")}{f.setter ? ` · lo pasó ${f.setter}` : ""}
          </div>
        </div>
        {detalle && <span className="text-xs text-muted-foreground">{detalle}</span>}
        <InsigniaEstado estado={f.estado} />
        <Button variant="outline" size="sm" onClick={() => setAbierto((v) => !v)}>{abierto ? "Ocultar" : "Prepararme"}</Button>
        <Button size="sm" onClick={() => onFicha(f.id)}>Abrir ficha</Button>
      </div>
      {abierto && <Contexto f={f} />}
    </li>
  );
}

function Bloque({ titulo, ayuda, vacio, hijos, cuantos }: { titulo: string; ayuda: string; vacio: string; hijos: React.ReactNode; cuantos: number }) {
  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-sm font-semibold">{titulo} <span className="text-muted-foreground">({cuantos})</span></h2>
        <p className="text-xs text-muted-foreground">{ayuda}</p>
      </div>
      {cuantos === 0 ? <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">{vacio}</p> : <ul className="space-y-2">{hijos}</ul>}
    </section>
  );
}

/** «Hoy» del seller: reuniones que tiene, propuestas que esperan respuesta, seguimientos que tocan y los interesados que le pasa el setter. */
export function HoySeller() {
  const { admin, nombre } = useComercial();
  const [datos, setDatos] = useState<RespuestaSeller | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const ahora = useAhora();

  const cargar = useCallback(async () => {
    try {
      setDatos(await apiComercial<RespuestaSeller>("seller/hoy", { params: { admin: admin ? 1 : undefined } }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
    }
  }, [admin]);
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    const i = setInterval(() => void cargar(), 120_000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [cargar]);

  const eventos = (datos?.reuniones ?? []).map((r) => (r.origen === "cal" ? deCal(r.datos) : dePanel(r.datos)));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Hoy, {nombre.split(" ")[0]}</h1>
          <p className="text-sm text-muted-foreground">Lo que tienes que cerrar. Las reuniones y los interesados te llegan solos cuando el setter los agenda.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void cargar()}><Refresh2 className="mr-1.5 size-4" />Actualizar</Button>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      {!datos && !error && <Skeleton className="h-48 w-full" />}
      {datos && (
        <>
          <Bloque titulo="Reuniones próximas" ayuda="Las de Cal.com y las que agendó el setter. Prepárate antes de entrar." vacio="No hay reuniones próximas." cuantos={eventos.length}
            hijos={eventos.map((e) => (
              <li key={e.clave} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
                <Calendar className="size-5 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{e.titulo}</div>
                  <div className="truncate text-xs text-muted-foreground">{[e.nombre, e.telefono, e.email].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="text-right text-sm">
                  <div>{fechaHoraCorta(e.inicio)}</div>
                  <AvisoCuando evento={e} ahora={ahora} />
                </div>
                {e.enlace && <a href={e.enlace} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary underline">Entrar</a>}
                {e.contactoId && <Button size="sm" onClick={() => setFicha(e.contactoId!)}>Abrir ficha</Button>}
              </li>
            ))} />

          <Bloque titulo="Seguimientos de hoy" ayuda="Interesados o con reunión a los que toca escribir o llamar hoy." vacio="Nada pendiente para hoy." cuantos={datos.seguimientos.length}
            hijos={datos.seguimientos.map((f) => <Tarjeta key={f.id} f={f} detalle={f.proxima_llamada ? fechaHoraCorta(f.proxima_llamada) : undefined} onFicha={setFicha} />)} />

          <Bloque titulo="Propuestas sin respuesta" ayuda="Las más antiguas primero. A partir de 3 días toca preguntar si la vio." vacio="No hay propuestas esperando respuesta." cuantos={datos.propuestas.length}
            hijos={datos.propuestas.map((f) => (
              <Tarjeta key={f.id} f={f} detalle={f.dias === undefined ? undefined : f.dias === 0 ? "enviada hoy" : `hace ${f.dias} ${f.dias === 1 ? "día" : "días"}${f.dias >= 3 ? " · toca seguimiento" : ""}`} onFicha={setFicha} />
            ))} />

          <Bloque titulo="Interesados nuevos (sin reunión)" ayuda="El setter los marcó como interesados y todavía no tienen reunión: propónsela tú." vacio="No hay interesados nuevos." cuantos={datos.nuevos.length}
            hijos={datos.nuevos.map((f) => <Tarjeta key={f.id} f={f} detalle={f.ultima_gestion ? fechaHoraCorta(f.ultima_gestion) : undefined} onFicha={setFicha} />)} />
        </>
      )}
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void cargar()} />}
    </div>
  );
}

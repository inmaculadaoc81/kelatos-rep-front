"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sms, Refresh2, ArrowLeft2, ArrowRight2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial, fechaHoraCorta } from "@/lib/comercial";

interface Fila {
  id: number; direccion: string; remitente: string; remitente_nombre: string | null; destinatarios: string; asunto: string;
  fecha: string | null; leido: boolean; tiene_adjuntos: boolean; resumen: string;
}
interface Detalle extends Omit<Fila, "tiene_adjuntos" | "resumen" | "leido"> {
  cc: string | null; cuerpo: string; adjuntos: { nombre: string; tamano: number | null }[];
}

const POR_PAGINA = 30;

/**
 * Correo del buzón de Comercial: SOLO LECTURA. No hay botones ni rutas para borrar, archivar, mover o marcar nada;
 * lo que se envía a un cliente se sigue haciendo desde su ficha.
 */
export default function CorreoComercialPage() {
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<{ buzon: string; total: number; mensajes: Fila[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const turno = useRef(0);

  const cargar = useCallback(async (pag: number, q: string) => {
    const mio = ++turno.current;
    setCargando(true); setError(null);
    try {
      const d = await apiComercial<{ buzon: string; total: number; mensajes: Fila[] }>("correo/bandeja", { params: { q: q.trim(), limit: POR_PAGINA, offset: (pag - 1) * POR_PAGINA } });
      if (turno.current === mio) setDatos(d);
    } catch (e) {
      if (turno.current === mio) setError(e instanceof Error ? e.message : "No se pudo cargar");
    } finally {
      if (turno.current === mio) setCargando(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void cargar(pagina, buscar); }, buscar ? 300 : 0);
    return () => clearTimeout(t);
  }, [cargar, pagina, buscar]);

  useEffect(() => {
    if (abierto === null) return;
    let vivo = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga del detalle del mensaje elegido
    setCargandoDetalle(true); setDetalle(null);
    apiComercial<{ mensaje: Detalle }>(`correo/mensajes/${abierto}`)
      .then((d) => { if (vivo) setDetalle(d.mensaje); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo abrir el correo"); })
      .finally(() => { if (vivo) setCargandoDetalle(false); });
    return () => { vivo = false; };
  }, [abierto]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Sms size={20} />
          <h1 className="text-lg font-semibold">Correo</h1>
          {datos && <span className="text-sm text-muted-foreground">{datos.buzon} · {datos.total} correos · solo lectura</span>}
        </div>
        <Input value={buscar} onChange={(e) => { setBuscar(e.target.value); setPagina(1); }} placeholder="Buscar en el correo…" className="ml-auto h-9 w-64" aria-label="Buscar en el correo" />
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void cargar(pagina, buscar)} disabled={cargando}>
          <Refresh2 size={14} /> Actualizar
        </Button>
      </div>

      {error && <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-lg border">
          {cargando && !datos ? (
            <div className="space-y-2 p-3">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : datos && datos.mensajes.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay correos.</p>
          ) : (
            <ul className="max-h-[70vh] divide-y overflow-y-auto">
              {datos?.mensajes.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setAbierto(m.id)} className={`block w-full cursor-pointer px-3 py-2 text-left hover:bg-muted/50 ${abierto === m.id ? "bg-primary/5" : ""}`}>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className={`truncate ${!m.leido && m.direccion === "entrada" ? "font-semibold text-foreground" : ""}`}>
                        {m.direccion === "salida" ? `Para: ${m.destinatarios}` : m.remitente_nombre || m.remitente}
                      </span>
                      <span className="ml-auto shrink-0">{fechaHoraCorta(m.fecha)}</span>
                    </div>
                    <div className="truncate text-sm font-medium">{m.asunto || "(sin asunto)"}{m.tiene_adjuntos ? " 📎" : ""}</div>
                    <div className="truncate text-xs text-muted-foreground">{m.resumen}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between border-t bg-muted/30 px-3 py-2 text-xs">
            <span>Página {pagina} de {paginas}</span>
            <div className="flex gap-1">
              <Button variant="outline" size="icon" className="h-7 w-7" disabled={pagina <= 1 || cargando} onClick={() => setPagina((p) => p - 1)} aria-label="Anterior"><ArrowLeft2 size={14} /></Button>
              <Button variant="outline" size="icon" className="h-7 w-7" disabled={pagina >= paginas || cargando} onClick={() => setPagina((p) => p + 1)} aria-label="Siguiente"><ArrowRight2 size={14} /></Button>
            </div>
          </div>
        </div>

        <div className="min-h-[40vh] rounded-lg border p-4">
          {abierto === null ? (
            <p className="text-sm text-muted-foreground">Elige un correo de la lista para leerlo.</p>
          ) : cargandoDetalle || !detalle ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <article className="space-y-3">
              <h2 className="text-base font-semibold">{detalle.asunto || "(sin asunto)"}</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <dt>De</dt><dd className="break-all">{detalle.remitente_nombre ? `${detalle.remitente_nombre} <${detalle.remitente}>` : detalle.remitente}</dd>
                <dt>Para</dt><dd className="break-all">{detalle.destinatarios}</dd>
                {detalle.cc && (<><dt>Cc</dt><dd className="break-all">{detalle.cc}</dd></>)}
                <dt>Fecha</dt><dd>{fechaHoraCorta(detalle.fecha)}</dd>
              </dl>
              {detalle.adjuntos.length > 0 && <p className="text-xs text-muted-foreground">Adjuntos: {detalle.adjuntos.map((a) => a.nombre).join(", ")}</p>}
              <pre className="whitespace-pre-wrap break-words border-t pt-3 font-sans text-sm">{detalle.cuerpo || "(sin texto)"}</pre>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}

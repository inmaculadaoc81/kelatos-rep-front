"use client";

import { ArrowLeft2, ArrowRight2, Calendar, Copy, SearchNormal1, Video } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { EventoCalendario, PestanaReuniones } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { copiar } from "./detalle-reunion";
import { AvisoCuando } from "./aviso-cuando";
import { ANULADAS, colorEstado, ETIQUETA, fechaLista, horas, textoUnirse } from "./formato";

export const POR_PAGINA = 25;
const PESTANAS: { valor: PestanaReuniones; etiqueta: string; vacio: string }[] = [
  { valor: "proximas", etiqueta: "Próximamente", vacio: "No hay reuniones próximas." },
  { valor: "sin_confirmar", etiqueta: "Sin confirmar", vacio: "No hay reuniones sin confirmar." },
  { valor: "pasadas", etiqueta: "Pasado", vacio: "No hay reuniones pasadas." },
  { valor: "canceladas", etiqueta: "Cancelado", vacio: "No hay reuniones canceladas." },
];

/** Lista de reuniones por pestañas, con el mismo reparto de información que la de Cal.com. */
export function ListaReuniones({
  pestana, onPestana, buscar, onBuscar, cuentas, eventos, total, pagina, onPagina, cargando, anfitrion, seleccionada, onAbrir, ahora, sinConfirmar = true, onMarcar,
}: {
  /** Marca si el cliente se presentó (solo reservas de Cal.com ya pasadas). */
  onMarcar?: (e: EventoCalendario, resultado: "asistio" | "no_asistio" | null) => void;
  ahora: number;
  /** Las reuniones anotadas en el panel no tienen «Sin confirmar». */
  sinConfirmar?: boolean;
  pestana: PestanaReuniones;
  onPestana: (p: PestanaReuniones) => void;
  buscar: string;
  onBuscar: (t: string) => void;
  cuentas: Record<PestanaReuniones, number> | null;
  eventos: EventoCalendario[] | null;
  total: number;
  pagina: number;
  onPagina: (p: number) => void;
  cargando: boolean;
  anfitrion: { nombre: string };
  seleccionada: string | null;
  onAbrir: (clave: string) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" className="flex flex-wrap gap-0.5 rounded-lg bg-muted p-1">
          {PESTANAS.filter((p) => sinConfirmar || p.valor !== "sin_confirmar").map((p) => (
            <button
              key={p.valor}
              type="button"
              role="tab"
              aria-selected={pestana === p.valor}
              onClick={() => onPestana(p.valor)}
              className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium", pestana === p.valor ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {p.etiqueta}
              {cuentas && <span className="text-xs text-muted-foreground tabular-nums">{cuentas[p.valor]}</span>}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:ml-auto sm:w-72">
          <SearchNormal1 className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Buscar nombre, correo, teléfono o tema" aria-label="Buscar reuniones" value={buscar} onChange={(e) => onBuscar(e.target.value)} />
        </div>
      </div>

      <div className={cn("overflow-hidden rounded-xl border bg-card shadow-sm", cargando && eventos && "opacity-60")}>
        {!eventos ? (
          <div className="space-y-3 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : eventos.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Calendar className="size-6" /> {buscar.trim() ? "Ninguna reunión coincide con la búsqueda en esta pestaña." : PESTANAS.find((p) => p.valor === pestana)!.vacio}
          </div>
        ) : (
          <ul className="divide-y">
            {eventos.map((e) => {
              const enlace = e.enlace && /^https:\/\//i.test(e.enlace) ? e.enlace : null;
              const quien = e.nombre || e.titulo;
              return (
                <li
                  key={e.clave}
                  data-reunion={e.clave}
                  onClick={() => onAbrir(e.clave)}
                  className={cn("grid cursor-pointer gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-muted/40 sm:grid-cols-[13rem_1fr_auto]", seleccionada === e.clave && "bg-muted/60")}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium">{fechaLista(e.inicio)}</div>
                    <div className="text-sm text-muted-foreground tabular-nums">{horas(e.inicio, e.fin)}</div>
                    <AvisoCuando evento={e} ahora={ahora} />
                    {enlace && (
                      <div className="flex flex-wrap items-center gap-1" onClick={(ev) => ev.stopPropagation()}>
                        {!ANULADAS.has(e.estado) && (
                          <a href={enlace} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-md border bg-background px-2 text-xs font-medium hover:bg-muted">
                            <Video className="size-3.5" /> {textoUnirse(enlace)}
                          </a>
                        )}
                        <Button size="icon-sm" variant="outline" className="h-7 w-7" onClick={() => copiar(enlace, "Enlace de la reunión")} title="Copiar enlace de la reunión" aria-label={`Copiar enlace de la reunión con ${quien}`}>
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    {/* El título es un botón para poder abrir el detalle también con el teclado. */}
                    <button type="button" onClick={(ev) => { ev.stopPropagation(); onAbrir(e.clave); }} className={cn("text-left text-sm font-semibold break-words hover:underline", ANULADAS.has(e.estado) && "text-muted-foreground line-through")}>
                      {e.origen === "cal" ? e.detalle : `Reunión con ${e.titulo} (${e.detalle})`}
                    </button>
                    <div className="text-sm text-muted-foreground">{e.origen === "cal" ? `${anfitrion.nombre} y ${quien}` : e.agente}</div>
                    {e.nota && <p className="line-clamp-2 text-sm text-muted-foreground italic">&quot;{e.nota}&quot;</p>}
                  </div>
                  <div className="flex flex-wrap items-start gap-1.5 sm:justify-end">
                    {e.origen === "panel" && <span className="rounded-full bg-violet-500/12 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300">Panel</span>}
                    {e.origen === "cal" && e.asistencia?.resultado === "asistio" && <span className="rounded-full bg-green-500/12 px-2 py-0.5 text-[11px] font-medium text-green-700 dark:text-green-400">Se presentó</span>}
                    {e.origen === "cal" && e.asistencia?.resultado === "no_asistio" && <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-400">No se presentó{e.asistencia.estado_seg === "cerrado" ? " · cerrado" : " · en seguimiento"}</span>}
                    {onMarcar && e.origen === "cal" && pestana === "pasadas" && (
                      <div className="flex w-full flex-wrap justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
                        <Button size="sm" variant={e.asistencia?.resultado === "asistio" ? "default" : "outline"} className="h-7" onClick={() => onMarcar(e, e.asistencia?.resultado === "asistio" ? null : "asistio")}>Se presentó</Button>
                        <Button size="sm" variant={e.asistencia?.resultado === "no_asistio" ? "destructive" : "outline"} className="h-7" onClick={() => onMarcar(e, e.asistencia?.resultado === "no_asistio" ? null : "no_asistio")}>No se presentó</Button>
                      </div>
                    )}
                    {(e.estado === "realizada" || e.estado === "no_asistio") && <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", colorEstado(e.estado))}>{ETIQUETA[e.estado]}</span>}
                    {e.reprogramada && <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">Reprogramada</span>}
                    {e.contactoId && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">Contacto del panel</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {paginas > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="icon" disabled={pagina <= 1} onClick={() => onPagina(pagina - 1)} aria-label="Página anterior"><ArrowLeft2 className="size-4" /></Button>
          <span className="text-sm text-muted-foreground">Página {pagina} de {paginas} · {total} reuniones</span>
          <Button variant="outline" size="icon" disabled={pagina >= paginas} onClick={() => onPagina(pagina + 1)} aria-label="Página siguiente"><ArrowRight2 className="size-4" /></Button>
        </div>
      )}
    </div>
  );
}

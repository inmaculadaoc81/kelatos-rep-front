"use client";

import { toast } from "sonner";
import { ArrowDown2, Calendar, Copy, Video } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { EventoCalendario } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { AvisoCuando } from "./aviso-cuando";
import { ANULADAS, colorEstado, desfaseZona, esMeet, ETIQUETA, fechaCompleta, horas, textoUnirse } from "./formato";

export async function copiar(texto: string, que: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(`${que} copiado`);
  } catch {
    toast.error(`No se pudo copiar. ${que}: ${texto}`);
  }
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{titulo}</div>
      <div className="mt-0.5 text-sm break-words whitespace-pre-line">{children}</div>
    </div>
  );
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

/** Panel lateral con todo lo de una reunión, como el de Cal.com. Las flechas pasan a la anterior o la siguiente de la lista que se está viendo. */
export function DetalleReunion({
  evento, anfitrion, ahora, onCerrar, onAnterior, onSiguiente, onVerFicha, onCambiar,
}: {
  ahora: number;
  evento: EventoCalendario | null;
  anfitrion: { nombre: string; correo: string };
  onCerrar: () => void;
  onAnterior?: () => void;
  onSiguiente?: () => void;
  onVerFicha: (id: string) => void;
  onCambiar: (id: string, estado: string) => void;
}) {
  const e = evento;
  const enlace = e?.enlace && /^https:\/\//i.test(e.enlace) ? e.enlace : null;
  return (
    <Sheet open={!!e} onOpenChange={(o) => { if (!o) onCerrar(); }}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-lg" showCloseButton={false}>
        {e && (
          <>
            <div className="flex items-center gap-1 px-5 pt-4">
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colorEstado(e.estado))}>{ETIQUETA[e.estado] || e.estado}</span>
              {e.reprogramada && <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">Reprogramada</span>}
              <Button variant="ghost" size="icon-sm" className="ml-auto" disabled={!onAnterior} onClick={onAnterior} aria-label="Reunión anterior"><ArrowDown2 className="size-4 rotate-180" /></Button>
              <Button variant="ghost" size="icon-sm" disabled={!onSiguiente} onClick={onSiguiente} aria-label="Reunión siguiente"><ArrowDown2 className="size-4" /></Button>
              <Button variant="ghost" size="sm" onClick={onCerrar}>Cerrar</Button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <SheetTitle className="border-l-2 pl-3 text-lg leading-snug font-semibold">{e.origen === "cal" ? e.detalle : `Reunión con ${e.titulo}`}</SheetTitle>
              <div>
                <Bloque titulo="Cuándo">{`${fechaCompleta(e.inicio)}\n${horas(e.inicio, e.fin)} (hora de Madrid)`}</Bloque>
                <AvisoCuando evento={e} ahora={ahora} className="mt-1" />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">Quién</div>
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{iniciales(e.origen === "cal" ? anfitrion.nombre : e.agente || "?")}</span>
                  <div className="min-w-0 text-sm">
                    {e.origen === "cal" ? anfitrion.nombre : e.agente}
                    <span className="ml-1.5 rounded bg-primary/10 px-1.5 text-[11px] font-medium text-primary">{e.origen === "cal" ? "Anfitrión" : "Agente"}</span>
                    {e.origen === "cal" && <div className="break-all text-muted-foreground">{anfitrion.correo}</div>}
                  </div>
                </div>
                {e.origen === "cal" && e.agente && <p className="pl-10 text-xs text-muted-foreground">Contacto asignado a {e.agente}</p>}
              </div>
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">Asistentes</div>
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">{iniciales(e.nombre || e.titulo)}</span>
                  <div className="min-w-0 text-sm">
                    {e.nombre || e.titulo}
                    {e.zona && <span className="ml-1.5 text-xs text-muted-foreground">({desfaseZona(e.zona, e.inicio)})</span>}
                    {e.telefono && <div><a href={`tel:${e.telefono}`} className="text-muted-foreground hover:underline">{e.telefono}</a></div>}
                    {e.email && <div className="break-all"><a href={`mailto:${e.email}`} className="text-muted-foreground hover:underline">{e.email}</a></div>}
                  </div>
                </div>
              </div>
              {(enlace || e.origen === "panel") && (
                <Bloque titulo="Dónde">
                  {enlace ? (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {esMeet(enlace) ? "Google Meet:" : "Enlace:"}
                      <a href={enlace} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">{enlace}</a>
                    </span>
                  ) : (e.detalle || "—")}
                </Bloque>
              )}
              {e.nota && <Bloque titulo={e.origen === "cal" ? "¿Qué flujo de trabajo les gustaría automatizar?" : "Nota"}>{e.nota}</Bloque>}
              {e.preguntas.map((p) => <Bloque key={p.pregunta} titulo={p.pregunta}>{p.respuesta}</Bloque>)}
              {e.origen === "cal" && <p className="text-xs text-muted-foreground">Para cambiar la hora o cancelar esta reserva hay que hacerlo en Cal.com; el cambio llega aquí en unos minutos.</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-5 py-3">
              {enlace && !ANULADAS.has(e.estado) && (
                <a href={enlace} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  <Video className="size-4" /> {textoUnirse(enlace)}
                </a>
              )}
              {enlace && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => copiar(enlace, "Enlace de la reunión")}><Copy className="size-4" /> Copiar enlace</Button>}
              {e.contactoId && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onVerFicha(e.contactoId!)}><Calendar className="size-4" /> Ver ficha del contacto</Button>}
              {e.origen === "panel" && e.estado === "agendada" && (
                <>
                  <Button size="sm" variant="outline" onClick={() => onCambiar(e.id, "realizada")}>Realizada</Button>
                  <Button size="sm" variant="outline" onClick={() => onCambiar(e.id, "no_asistio")}>No asistió</Button>
                  <Button size="sm" variant="ghost" onClick={() => onCambiar(e.id, "cancelada")}>Cancelar reunión</Button>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

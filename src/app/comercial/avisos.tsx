"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Calendar, Call, Notification, TickCircle, Clock, DocumentText } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial, fechaHoraCorta, type Avisos } from "@/lib/comercial";
import { FichaDialog } from "./componentes";

interface Aviso { clave: string; tipo: "llamada" | "reunion" | "resultado" | "propuesta"; titulo: string; detalle: string; contactoId: string | null; enlace: string | null; urgente: boolean }

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

function aLista(d: Avisos): Aviso[] {
  const ahora = Date.now();
  const reuniones: Aviso[] = (d.reuniones || []).map((m) => {
    const min = Math.round((new Date(m.cuando).getTime() - ahora) / 60000);
    return {
      clave: `r-${m.clave}-${m.cuando}`, tipo: "reunion", titulo: `Reunión con ${m.empresa || "un cliente"}`,
      detalle: min > 0 ? `Empieza en ${min} min (${hora(m.cuando)})` : `Empezó a las ${hora(m.cuando)}`, contactoId: m.contacto_id, enlace: m.enlace, urgente: min <= 15,
    };
  });
  // Una llamada solo se anuncia cuando ya es su hora (el servidor las manda con unos minutos de adelanto).
  const llamadas: Aviso[] = (d.llamadas || []).filter((l) => new Date(l.cuando).getTime() <= ahora).map((l) => ({
    clave: `l-${l.contacto_id}-${l.cuando}`, tipo: "llamada", titulo: `Toca llamar a ${l.empresa}`,
    detalle: `Quedaste el ${fechaHoraCorta(l.cuando)}`, contactoId: l.contacto_id, enlace: null, urgente: ahora - new Date(l.cuando).getTime() < 30 * 60000,
  }));
  // Reuniones pasadas sin resultado (una por cliente: la misma reunión puede venir del panel y de Cal.com) y propuestas sin respuesta.
  const vistos = new Set<string>();
  const resultados: Aviso[] = (d.sin_resultado || []).filter((m) => (vistos.has(m.contacto_id) ? false : (vistos.add(m.contacto_id), true))).map((m) => ({
    clave: `x-${m.clave}`, tipo: "resultado", titulo: `¿Cómo fue la reunión con ${m.empresa || "el cliente"}?`,
    detalle: `Fue el ${fechaHoraCorta(m.cuando)}. Anota si asistió, si le mandaste propuesta o si se perdió.`, contactoId: m.contacto_id, enlace: null, urgente: false,
  }));
  const propuestas: Aviso[] = (d.propuestas || []).map((p) => ({
    clave: `p-${p.contacto_id}-${p.dias}`, tipo: "propuesta", titulo: `${p.empresa}: propuesta sin respuesta`,
    detalle: p.dias >= 7
      ? `Hace ${p.dias} días y sigue sin contestar. Último intento: ofrécele una llamada corta de 10 minutos para resolver dudas. Abre la ficha y pulsa «Enviar correo» (ya sale redactado).`
      : `Hace ${p.dias} días. Toca preguntarle si la vio: abre la ficha y pulsa «Enviar correo» (ya sale redactado).`,
    contactoId: p.contacto_id, enlace: null, urgente: p.dias >= 7,
  }));
  return [...reuniones, ...llamadas, ...resultados, ...propuestas];
}

type Tipo = Aviso["tipo"];
const GRUPOS: { id: string; nombre: string; tipos: Tipo[] | null }[] = [
  { id: "todos", nombre: "Todos", tipos: null },
  { id: "llamadas", nombre: "Llamadas", tipos: ["llamada"] },
  { id: "reuniones", nombre: "Reuniones", tipos: ["reunion"] },
  { id: "resultado", nombre: "Sin resultado", tipos: ["resultado"] },
  { id: "propuestas", nombre: "Propuestas", tipos: ["propuesta"] },
];
const ESTILO: Record<Tipo, { icono: typeof Call; color: string; accion: string }> = {
  llamada: { icono: Call, color: "bg-sky-500/10 text-sky-600", accion: "Ver ficha" },
  reunion: { icono: Calendar, color: "bg-green-500/10 text-green-600", accion: "Ver ficha" },
  resultado: { icono: Clock, color: "bg-amber-500/10 text-amber-600", accion: "Anotar cómo fue" },
  propuesta: { icono: DocumentText, color: "bg-violet-500/10 text-violet-600", accion: "Escribir seguimiento" },
};

const LEIDOS = "comercial-avisos-vistos";
const leerVistos = (): string[] => { try { return JSON.parse(sessionStorage.getItem(LEIDOS) || "[]"); } catch { return []; } };
const guardarVistos = (v: string[]) => { try { sessionStorage.setItem(LEIDOS, JSON.stringify(v.slice(-200))); } catch { /* sin almacenamiento */ } };

/** Campana de la cabecera: llamadas que ya tocan y reuniones a menos de una hora. Se mira cada minuto mientras el panel está abierto. */
export function CampanaAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  const [permiso, setPermiso] = useState<string>("");
  const [grupo, setGrupo] = useState("todos");
  const abrirRef = useRef(() => setAbierta(true));

  const mirar = useCallback(async () => {
    try {
      const lista = aLista(await apiComercial<Avisos>("avisos"));
      setAvisos(lista);
      const vistos = leerVistos();
      const nuevos = lista.filter((a) => a.urgente && !vistos.includes(a.clave));
      if (!nuevos.length) return;
      guardarVistos([...vistos, ...nuevos.map((a) => a.clave)]);
      for (const a of nuevos.slice(0, 3)) {
        toast.info(a.titulo, { description: a.detalle, duration: 15000, action: { label: "Ver", onClick: () => abrirRef.current() } });
        try {
          if (typeof window.Notification !== "undefined" && window.Notification.permission === "granted") new window.Notification(a.titulo, { body: a.detalle, tag: a.clave });
        } catch { /* el navegador no permite el aviso */ }
      }
    } catch { /* se vuelve a intentar al minuto */ }
  }, []);

  const tiposGrupo = GRUPOS.find((g) => g.id === grupo)?.tipos ?? null;
  const visibles = tiposGrupo ? avisos.filter((a) => tiposGrupo.includes(a.tipo)) : avisos;

  useEffect(() => {
    const inicio = setTimeout(() => {
      setPermiso(typeof window.Notification === "undefined" ? "no" : window.Notification.permission);
      void mirar();
    }, 1500);
    const cada = setInterval(() => void mirar(), 60000);
    return () => { clearTimeout(inicio); clearInterval(cada); };
  }, [mirar]);

  return (
    <>
      <Button size="icon-sm" variant="secondary" className="relative" onClick={() => setAbierta(true)} aria-label={`Avisos${avisos.length ? ` (${avisos.length})` : ""}`} title="Avisos">
        <Notification className="size-4" />
        {avisos.length > 0 && <span className="absolute -top-1.5 -right-1.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">{avisos.length}</span>}
      </Button>
      <Dialog open={abierta} onOpenChange={setAbierta}>
        <DialogContent className="flex h-[80vh] max-h-[640px] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <div className="border-b px-6 py-4">
            <DialogTitle className="flex items-center gap-2 text-lg"><Notification className="size-5 text-primary" /> Avisos</DialogTitle>
            <DialogDescription>Lo que necesita tu atención ahora. Solo avisan con el panel abierto.</DialogDescription>
          </div>
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <nav className="flex shrink-0 gap-1 overflow-x-auto border-b p-3 md:w-56 md:flex-col md:overflow-visible md:border-r md:border-b-0" aria-label="Tipos de aviso">
              {GRUPOS.map((g) => {
                const n = g.tipos ? avisos.filter((a) => g.tipos!.includes(a.tipo)).length : avisos.length;
                const activo = grupo === g.id;
                return (
                  <button key={g.id} type="button" onClick={() => setGrupo(g.id)}
                    className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap transition-colors", activo ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    <span className="flex-1">{g.nombre}</span>
                    <span className={cn("min-w-5 rounded-full px-1.5 text-center text-xs font-semibold", activo ? "bg-primary-foreground/20" : n ? "bg-destructive text-white" : "bg-muted text-muted-foreground")}>{n}</span>
                  </button>
                );
              })}
            </nav>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {visibles.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  <TickCircle className="size-8 text-green-600" />
                  <p>{avisos.length === 0 ? "No hay nada pendiente ahora mismo." : "Nada pendiente en este apartado."}</p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {visibles.map((a) => {
                    const E = ESTILO[a.tipo];
                    return (
                      <li key={a.clave} className={cn("flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-sm", a.urgente && "border-primary/50")}>
                        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", E.color)}><E.icono className="size-[18px]" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium break-words">{a.titulo}</span>
                            {a.urgente && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">Ahora</span>}
                          </div>
                          <p className="mt-0.5 text-sm text-muted-foreground">{a.detalle}</p>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1.5">
                          {a.enlace && /^https:\/\//i.test(a.enlace) && <a href={a.enlace} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">Entrar</a>}
                          {a.contactoId && <Button size="sm" variant={a.enlace ? "outline" : "default"} onClick={() => { setAbierta(false); setFicha(a.contactoId); }}>{E.accion}</Button>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
          {(permiso === "default" || permiso === "denied") && (
            <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-6 py-3">
              {permiso === "default" ? (
                <>
                  <span className="text-sm text-muted-foreground">¿Quieres que te avise también cuando estés en otra pestaña?</span>
                  <Button variant="outline" size="sm" onClick={() => void window.Notification.requestPermission().then(setPermiso)}>Activar avisos del navegador</Button>
                </>
              ) : <span className="text-xs text-muted-foreground">El navegador tiene bloqueadas las notificaciones de esta página.</span>}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void mirar()} />}
    </>
  );
}

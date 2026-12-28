"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Calendar, Call, Notification } from "@/lib/icons";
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
    detalle: `Hace ${p.dias} días. Toca preguntarle si la vio.`, contactoId: p.contacto_id, enlace: null, urgente: false,
  }));
  return [...reuniones, ...llamadas, ...resultados, ...propuestas];
}

const LEIDOS = "comercial-avisos-vistos";
const leerVistos = (): string[] => { try { return JSON.parse(sessionStorage.getItem(LEIDOS) || "[]"); } catch { return []; } };
const guardarVistos = (v: string[]) => { try { sessionStorage.setItem(LEIDOS, JSON.stringify(v.slice(-200))); } catch { /* sin almacenamiento */ } };

/** Campana de la cabecera: llamadas que ya tocan y reuniones a menos de una hora. Se mira cada minuto mientras el panel está abierto. */
export function CampanaAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  const [permiso, setPermiso] = useState<string>("");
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
        <DialogContent className="max-h-[85vh] gap-3 overflow-y-auto sm:max-w-md">
          <DialogTitle>Avisos</DialogTitle>
          <DialogDescription>Llamadas que ya tocan, reuniones a menos de una hora, reuniones sin resultado y propuestas sin respuesta. Solo avisan con el panel abierto.</DialogDescription>
          {avisos.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No hay nada pendiente ahora mismo.</p> : (
            <ul className="space-y-1.5">
              {avisos.map((a) => (
                <li key={a.clave} className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm">
                  {a.tipo === "llamada" ? <Call className="mt-0.5 size-4 shrink-0 text-primary" /> : <Calendar className="mt-0.5 size-4 shrink-0 text-primary" />}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium break-words">{a.titulo}</div>
                    <div className="text-xs text-muted-foreground">{a.detalle}</div>
                  </div>
                  {a.enlace && /^https:\/\//i.test(a.enlace) && <a href={a.enlace} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">Entrar</a>}
                  {a.contactoId && <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => { setAbierta(false); setFicha(a.contactoId); }}>Ver ficha</button>}
                </li>
              ))}
            </ul>
          )}
          {permiso === "default" && (
            <Button variant="outline" onClick={() => void window.Notification.requestPermission().then(setPermiso)}>Avisarme también fuera de esta pestaña</Button>
          )}
          {permiso === "denied" && <p className="text-xs text-muted-foreground">El navegador tiene bloqueadas las notificaciones de esta página.</p>}
        </DialogContent>
      </Dialog>
      {ficha && <FichaDialog id={ficha} onCerrar={() => setFicha(null)} onCambio={() => void mirar()} />}
    </>
  );
}

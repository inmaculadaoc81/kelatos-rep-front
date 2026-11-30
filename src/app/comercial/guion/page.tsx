"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Edit2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial, fechaHoraCorta } from "@/lib/comercial";
import { useComercial } from "../contexto";

const MAXIMO = 20000;

const plantilla = (nombre: string) => `PRESENTACIÓN
Hola, buenos días, soy ${nombre || "[nombre]"}. ¿Hablo con el responsable de [empresa]?

MOTIVO (30 segundos)
Ayudamos a empresas como la suya a ahorrar horas de trabajo automatizando tareas repetitivas: correos, facturas, agendas, mensajes…

PREGUNTAS PARA CALIFICAR
- ¿Cuántas personas trabajan en la empresa?
- ¿Qué tarea les quita más tiempo cada semana?
- ¿Quién decide sobre estas herramientas?

CIERRE
Le propongo una reunión gratuita de 30 minutos, sin compromiso, para verlo con un ejemplo de su negocio. ¿Le va mejor mañana por la mañana o por la tarde?

OBJECIONES
- «Ahora no tengo tiempo» → Lo entiendo; ¿le llamo mañana a las [hora]? Solo serán 2 minutos.
- «No me interesa» → Sin problema. ¿Es porque ya lo tienen resuelto o porque no es una prioridad ahora?
- «Envíeme información por correo» → Con gusto. ¿A qué correo? Y para que sea útil, ¿qué es lo que más le interesaría ver?`;

/** Mi guion de llamada: cada persona escribe el suyo y solo ella lo ve. */
export default function GuionPage() {
  const { nombre } = useComercial();
  const [guardado, setGuardado] = useState<{ texto: string; fecha: string | null } | null>(null);
  const [borrador, setBorrador] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ guion: string; actualizado_en: string | null }>("guion")
      .then((d) => { if (vivo) setGuardado({ texto: d.guion, fecha: d.actualizado_en }); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, []);

  const sinGuardar = borrador !== null && borrador !== (guardado?.texto ?? "");
  // Aviso del navegador si se va a cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!sinGuardar) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sinGuardar]);

  async function guardar() {
    if (borrador === null) return;
    setGuardando(true);
    try {
      await apiComercial("guion", { metodo: "PUT", cuerpo: { guion: borrador } });
      setGuardado({ texto: borrador.trim(), fecha: new Date().toISOString() });
      setBorrador(null);
      toast.success("Guion guardado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(guardado?.texto || "");
      toast.success("Guion copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Mi guion de llamada</h1>
          <p className="text-sm text-muted-foreground">Escribe qué vas a decir, qué preguntar y cómo responder a las objeciones. Es tuyo: solo tú lo ves en el panel.</p>
        </div>
        {borrador === null && guardado?.texto && (
          <div className="flex gap-2">
            <Button variant="outline" className="gap-1.5" onClick={copiar}><Copy className="size-4" /> Copiar</Button>
            <Button className="gap-1.5" onClick={() => setBorrador(guardado.texto)}><Edit2 className="size-4" /> Editar guion</Button>
          </div>
        )}
      </div>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
      ) : !guardado ? (
        <Skeleton className="h-64 w-full" />
      ) : borrador !== null ? (
        <div className="space-y-3">
          <Textarea value={borrador} onChange={(e) => setBorrador(e.target.value)} maxLength={MAXIMO} aria-label="Texto de mi guion" placeholder="Escribe aquí tu guion…" className="min-h-96 text-sm leading-relaxed" autoFocus />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
            <Button variant="ghost" onClick={() => setBorrador(null)} disabled={guardando}>Cancelar</Button>
            <span className="ml-auto text-xs text-muted-foreground">{sinGuardar ? "Cambios sin guardar · " : ""}{borrador.length.toLocaleString("es-ES")} de {MAXIMO.toLocaleString("es-ES")} letras</span>
          </div>
        </div>
      ) : guardado.texto ? (
        <>
          <article className="rounded-2xl border bg-card p-5 text-sm leading-relaxed break-words whitespace-pre-wrap shadow-sm">{guardado.texto}</article>
          {guardado.fecha && <p className="text-xs text-muted-foreground">Guardado el {fechaHoraCorta(guardado.fecha)}</p>}
        </>
      ) : (
        <div className="space-y-3 rounded-xl border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">Todavía no tienes tu guion. Puedes empezar en blanco o partir de una plantilla y cambiarla a tu manera.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setBorrador(plantilla(nombre.split(" ")[0]))}>Empezar con una plantilla</Button>
            <Button variant="outline" onClick={() => setBorrador("")}>Empezar en blanco</Button>
          </div>
        </div>
      )}
    </div>
  );
}

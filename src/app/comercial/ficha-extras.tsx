"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sms } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { apiComercial, fechaHoraCorta, type Contacto, type CorreoContacto, type RespuestaPlantillas } from "@/lib/comercial";
import { useComercial } from "./contexto";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo guardar");
const aIso = (valor: string) => { const d = new Date(valor); return valor && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined; };

/** Importe y servicio de una venta (se usa al anotar el resultado de una llamada y después de una reunión). */
export function CamposVenta({ importe, setImporte, servicio, setServicio }: { importe: string; setImporte: (v: string) => void; servicio: string; setServicio: (v: string) => void }) {
  return (
    <div className="mt-1.5 grid gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 sm:grid-cols-[9rem_1fr]">
      <div>
        <label htmlFor="cv-importe" className="mb-1 block text-xs font-medium">Importe sin IVA (€) *</label>
        <Input id="cv-importe" inputMode="decimal" className="bg-background" value={importe} onChange={(e) => setImporte(e.target.value.replace(/[^\d.,]/g, ""))} />
      </div>
      <div>
        <label htmlFor="cv-servicio" className="mb-1 block text-xs font-medium">Qué ha contratado</label>
        <Input id="cv-servicio" className="bg-background" maxLength={200} value={servicio} onChange={(e) => setServicio(e.target.value)} />
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2">La venta queda «por confirmar» hasta que un administrador la revise.</p>
    </div>
  );
}

/** Correo al cliente desde la ficha, a partir de una plantilla. El texto se puede cambiar antes de enviar. */
export function CorreoDialog({ contacto, plantillaInicial, onCerrar, onEnviado }: { contacto: Contacto; plantillaInicial?: string; onCerrar: () => void; onEnviado: () => void }) {
  const { nombre } = useComercial();
  const [datos, setDatos] = useState<RespuestaPlantillas | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [plantilla, setPlantilla] = useState("");
  const [para, setPara] = useState(contacto.email || "");
  const [asunto, setAsunto] = useState("");
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiComercial<RespuestaPlantillas>("correo/plantillas")
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e) => { if (vivo) setErrorCarga(mensajeDe(e)); });
    return () => { vivo = false; };
  }, []);

  function usar(id: string) {
    const p = datos?.plantillas.find((x) => x.id === id);
    if (!p || !datos) return;
    const valores: Record<string, string> = { contacto: contacto.contacto || "", empresa: contacto.empresa, agente: nombre, enlace_reunion: datos.enlace_reunion };
    // Sin persona de contacto, «Hola {contacto}:» queda en «Hola:».
    const rellenar = (t: string) => t.replace(/ ?\{(contacto|empresa|agente|enlace_reunion)\}/g, (todo, k) => (valores[k] ? (todo.startsWith(" ") ? " " : "") + valores[k] : ""));
    setPlantilla(id); setAsunto(rellenar(p.asunto)); setTexto(rellenar(p.texto)); setRevisando(false); setError(null);
  }

  // Si se abre para hacer seguimiento de una propuesta, el texto ya sale redactado (se puede cambiar antes de enviar).
  useEffect(() => {
    if (datos && plantillaInicial && !plantilla && datos.plantillas.some((x) => x.id === plantillaInicial)) {
      const t = setTimeout(() => usar(plantillaInicial), 0);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, plantillaInicial]);

  function revisar() {
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(para.trim())) return setError("Escribe el correo del cliente (una sola dirección)");
    if (!asunto.trim() || !texto.trim()) return setError("Faltan el asunto o el mensaje");
    setError(null); setRevisando(true);
  }

  async function enviar() {
    setEnviando(true); setError(null);
    try {
      const d = await apiComercial<{ aviso: string | null }>(`contactos/${contacto.id}/correo`, { metodo: "POST", cuerpo: { para: para.trim(), asunto, texto } });
      if (d.aviso) toast.warning(d.aviso, { duration: 10000 });
      else toast.success("Correo enviado");
      onEnviado();
    } catch (e) {
      setError(mensajeDe(e)); setRevisando(false);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !enviando) onCerrar(); }}>
      <DialogContent className="max-h-[92vh] gap-3 overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="flex items-center gap-2"><Sms className="size-5 text-primary" /> Enviar correo</DialogTitle>
        <DialogDescription>{contacto.empresa}{datos ? ` · sale desde ${datos.remitente}` : ""}</DialogDescription>

        {errorCarga ? <p role="alert" className="text-sm text-destructive">{errorCarga}</p> : !datos ? <Skeleton className="h-48 w-full" /> : !datos.disponible ? (
          <p role="alert" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">El buzón {datos.remitente} todavía no está disponible. Avisa a un administrador.</p>
        ) : (
          <>
            <div>
              <span className="mb-1 block text-xs text-muted-foreground">Plantilla</span>
              <Select value={plantilla} onValueChange={(v) => v && usar(v)}>
                <SelectTrigger className="h-9 w-full" aria-label="Plantilla"><SelectValue placeholder="Elige una plantilla o escribe desde cero">{(v: string) => datos.plantillas.find((p) => p.id === v)?.nombre ?? "Elige una plantilla o escribe desde cero"}</SelectValue></SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>{datos.plantillas.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label htmlFor="co-para" className="mb-1 block text-xs text-muted-foreground">Para *</label>
              <Input id="co-para" type="email" value={para} maxLength={254} onChange={(e) => { setPara(e.target.value); setRevisando(false); }} placeholder="correo@empresa.com" />
            </div>
            <div>
              <label htmlFor="co-asunto" className="mb-1 block text-xs text-muted-foreground">Asunto *</label>
              <Input id="co-asunto" value={asunto} maxLength={200} onChange={(e) => { setAsunto(e.target.value); setRevisando(false); }} />
            </div>
            <div>
              <label htmlFor="co-texto" className="mb-1 block text-xs text-muted-foreground">Mensaje *</label>
              <Textarea id="co-texto" value={texto} maxLength={8000} className="min-h-56 text-sm" onChange={(e) => { setTexto(e.target.value); setRevisando(false); }} />
              <p className="mt-1 text-xs text-muted-foreground">Al final se añade: «Si prefiere no recibir más correos nuestros, responda a este mensaje indicándolo.»</p>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {revisando && <p className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">Se enviará de verdad a <strong className="break-all">{para.trim()}</strong>. Revisa la dirección y el texto.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onCerrar} disabled={enviando}>Cancelar</Button>
              {revisando ? <Button onClick={enviar} disabled={enviando}>{enviando ? "Enviando…" : "Sí, enviar"}</Button> : <Button onClick={revisar}>Enviar</Button>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Correos enviados a este contacto desde la ficha y sus respuestas. */
export function CorreosDelContacto({ contactoId, recarga }: { contactoId: string; recarga: number }) {
  const [correos, setCorreos] = useState<CorreoContacto[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ correos: CorreoContacto[] }>(`contactos/${contactoId}/correos`)
      .then((d) => { if (vivo) setCorreos(d.correos || []); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [contactoId, recarga]);

  if (!correos.length) return null;
  return (
    <div>
      <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-primary"><Sms className="size-4" /> Correos</h4>
      <ul className="space-y-1.5">
        {correos.map((m) => (
          <li key={m.id} className={cn("rounded-lg border px-3 py-2 text-sm", m.direccion === "entrada" && "border-emerald-500/40 bg-emerald-500/5")}>
            <button type="button" className="w-full text-left" aria-expanded={abierto === m.id} onClick={() => setAbierto((a) => (a === m.id ? null : m.id))}>
              <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span className="font-medium">{m.es_rebote ? "No llegó (rebotado)" : m.direccion === "entrada" ? "Respuesta del cliente" : "Enviado"}</span>
                <span className="tabular-nums">{fechaHoraCorta(m.fecha)}</span>
              </span>
              <span className="block break-words">{m.asunto || "(sin asunto)"}</span>
            </button>
            {abierto === m.id && <p className="mt-2 border-t pt-2 text-sm break-words whitespace-pre-wrap">{m.texto || "(sin texto)"}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Etapa = "asistio" | "no_asistio" | "propuesta" | "venta" | "perdido";
const ETAPAS: { valor: Etapa; titulo: string; descripcion: string }[] = [
  { valor: "asistio", titulo: "Asistió a la reunión", descripcion: "Se hizo la reunión." },
  { valor: "no_asistio", titulo: "No asistió", descripcion: "Hay que volver a llamarle." },
  { valor: "propuesta", titulo: "Propuesta enviada", descripcion: "Está pendiente de que decida." },
  { valor: "venta", titulo: "Venta cerrada", descripcion: "Ha contratado." },
  { valor: "perdido", titulo: "Perdido", descripcion: "No va a contratar." },
];

/** Qué ha pasado después de la reunión, hasta que se gana o se pierde. */
export function SeguimientoDialog({ contacto, onCerrar, onGuardado }: { contacto: Contacto; onCerrar: () => void; onGuardado: () => void }) {
  const [etapa, setEtapa] = useState<Etapa | "">("");
  const [proxima, setProxima] = useState("");
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const [importe, setImporte] = useState("");
  const [servicio, setServicio] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    if (!etapa) return toast.error("Elige qué ha pasado");
    if (etapa === "no_asistio" && !aIso(proxima)) return toast.error("Indica cuándo volver a llamarle");
    if (etapa === "perdido" && !motivo.trim()) return toast.error("Escribe el motivo");
    if (etapa === "venta" && !(Number(importe.replace(",", ".")) > 0)) return toast.error("Escribe el importe de la venta sin IVA");
    setGuardando(true);
    try {
      if (etapa === "venta") await apiComercial("ventas", { metodo: "POST", cuerpo: { contactoId: contacto.id, importe, servicio, nota: nota.trim() } });
      else await apiComercial(`contactos/${contacto.id}/seguimiento`, { metodo: "POST", cuerpo: { etapa, motivo: motivo.trim() || undefined, nota: nota.trim() || undefined, proximaLlamada: etapa === "perdido" ? undefined : aIso(proxima) } });
      toast.success(etapa === "venta" ? "Venta anotada: queda por confirmar" : "Guardado");
      onGuardado();
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !guardando) onCerrar(); }}>
      <DialogContent className="max-h-[90vh] gap-3 overflow-y-auto sm:max-w-lg">
        <DialogTitle>Después de la reunión</DialogTitle>
        <DialogDescription>{contacto.empresa}</DialogDescription>
        <div className="grid gap-1.5">
          {ETAPAS.map((o) => (
            <div key={o.valor}>
              <button type="button" aria-pressed={etapa === o.valor} onClick={() => setEtapa(o.valor)} className={cn("flex w-full flex-col rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50", etapa === o.valor && "border-primary bg-primary/5")}>
                <span className="font-medium">{o.titulo}</span>
                <span className="text-xs text-muted-foreground">{o.descripcion}</span>
              </button>
              {etapa === o.valor && o.valor === "venta" && <CamposVenta importe={importe} setImporte={setImporte} servicio={servicio} setServicio={setServicio} />}
              {etapa === o.valor && (o.valor === "asistio" || o.valor === "no_asistio" || o.valor === "propuesta") && (
                <div className="mt-1.5 rounded-lg border border-primary/40 bg-primary/5 p-3">
                  <label htmlFor="sg-proxima" className="mb-1 block text-xs font-medium">{o.valor === "no_asistio" ? "Volver a llamar el *" : "Volver a llamar el (opcional)"}</label>
                  <Input id="sg-proxima" type="datetime-local" className="bg-background" value={proxima} onChange={(e) => setProxima(e.target.value)} />
                </div>
              )}
              {etapa === o.valor && o.valor === "perdido" && (
                <div className="mt-1.5 rounded-lg border border-primary/40 bg-primary/5 p-3">
                  <label htmlFor="sg-motivo" className="mb-1 block text-xs font-medium">¿Por qué se perdió? *</label>
                  <Input id="sg-motivo" className="bg-background" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Precio, ya tienen proveedor, no es el momento…" />
                </div>
              )}
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="sg-nota" className="mb-1 block text-xs text-muted-foreground">Nota (opcional)</label>
          <Textarea id="sg-nota" value={nota} maxLength={500} onChange={(e) => setNota(e.target.value)} className="min-h-16" />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NoLlamarDialog({ contacto, onCerrar, onGuardado }: { contacto: Contacto; onCerrar: () => void; onGuardado: () => void }) {
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    try {
      await apiComercial("no-llamar", { metodo: "POST", cuerpo: { contactoId: contacto.id, motivo: motivo.trim() } });
      toast.success("Guardado: no se le volverá a llamar");
      onGuardado();
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !guardando) onCerrar(); }}>
      <DialogContent className="gap-3 sm:max-w-md">
        <DialogTitle>No volver a llamar</DialogTitle>
        <DialogDescription>{contacto.empresa} · {contacto.telefono}. Nadie del panel podrá llamar ni escribir a este contacto, aunque su número esté en otra lista. Solo un administrador puede deshacerlo.</DialogDescription>
        <div>
          <label htmlFor="nl-motivo" className="mb-1 block text-xs text-muted-foreground">Motivo (opcional)</label>
          <Input id="nl-motivo" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button variant="destructive" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "No volver a llamar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

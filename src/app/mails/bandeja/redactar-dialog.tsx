"use client";

import { useEffect, useRef, useState } from "react";
import { Send2, Paperclip2, CloseCircle, Warning2, Eye, EyeSlash } from "@/lib/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Buzon, BUZON_REDACTAR_EMAIL, tamanoLegible } from "@/lib/mails";
import { BotonMejorarRedaccion } from "@/components/boton-mejorar-redaccion";

export interface BorradorCorreo {
  buzonId: number | null;
  para: string;
  cc: string;
  asunto: string;
  texto: string;
  /** id del mensaje que se responde (para encadenar la conversación). */
  respondeA: number | null;
  /** Solo para el título del diálogo — un reenvío no encadena (respondeA
      va null, igual que un correo nuevo), así que hace falta distinguirlo. */
  esReenvio?: boolean;
  /** Reenvío: id del mensaje original; el servidor añade sus adjuntos al enviar. */
  reenviaId?: number;
  adjuntosOriginales?: string[];
}

interface AdjuntoNuevo {
  nombre: string;
  tipo: string;
  tamano: number;
  base64: string;
}

const MAX_ADJUNTOS = 5;
// El backend admite 8 MB; aquí se deja un margen porque el archivo viaja en base64 (+33 %).
const MAX_BYTES = 4 * 1024 * 1024;

// Guardado local del borrador en curso — para que cerrar "Redactar" sin
// enviar (por error, o al cerrar la pestaña) no pierda lo escrito. Solo
// texto: los adjuntos no se guardan (podrían ser varios MB en base64) — al
// reenviar ya se avisa de volver a adjuntar, mismo criterio aquí. Es por
// navegador/dispositivo, no se sincroniza — un simple "colchón" de
// seguridad, no un almacén fiable de borradores. Petición del usuario,
// 2026-09-30.
const CLAVE_BORRADOR = "kelatos_mails_borrador_pendiente";

function borradorVacio(b: BorradorCorreo): boolean {
  return !b.para.trim() && !b.cc.trim() && !b.asunto.trim() && !b.texto.trim();
}

function leerBorradorGuardado(): BorradorCorreo | null {
  try {
    const crudo = localStorage.getItem(CLAVE_BORRADOR);
    if (!crudo) return null;
    const d = JSON.parse(crudo) as Partial<BorradorCorreo>;
    if (typeof d !== "object" || d === null) return null;
    const b: BorradorCorreo = {
      buzonId: typeof d.buzonId === "number" ? d.buzonId : null,
      para: typeof d.para === "string" ? d.para : "",
      cc: typeof d.cc === "string" ? d.cc : "",
      asunto: typeof d.asunto === "string" ? d.asunto : "",
      texto: typeof d.texto === "string" ? d.texto : "",
      respondeA: typeof d.respondeA === "number" ? d.respondeA : null,
      esReenvio: d.esReenvio === true,
    };
    return borradorVacio(b) ? null : b;
  } catch {
    return null;
  }
}

function guardarBorrador(b: BorradorCorreo) {
  try {
    if (borradorVacio(b)) localStorage.removeItem(CLAVE_BORRADOR);
    else localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(b));
  } catch {
    /* almacenamiento bloqueado/lleno — el envío sigue funcionando igual, solo se pierde el colchón */
  }
}

function borrarBorradorGuardado() {
  try {
    localStorage.removeItem(CLAVE_BORRADOR);
  } catch {
    /* nada que limpiar si ni siquiera se pudo leer */
  }
}

function leerBase64(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error(`No se pudo leer "${archivo.name}"`));
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.readAsDataURL(archivo);
  });
}

/**
 * Redactar un correo nuevo o responder a uno. Se envía por SMTP con el buzón
 * elegido (solo superadmin, comprobado también en el backend). Texto plano,
 * con adjuntos opcionales (hasta 5 y 4 MB en total).
 */
export function RedactarDialog({
  buzones,
  borrador,
  open,
  onOpenChange,
  onEnviado,
  cualquierBuzon = false,
  firmaNombre = null,
}: {
  buzones: Buzon[];
  borrador: BorradorCorreo;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnviado: () => void;
  /** Cuentas restringidas a su propio buzón (Comercial): un correo nuevo puede salir de ese buzón, no solo de Soporte. */
  cualquierBuzon?: boolean;
  /** Nombre con el que firma un agente comercial (se añade solo al enviar). */
  firmaNombre?: string | null;
}) {
  // Un correo nuevo (o reenvío) solo sale desde Soporte; una respuesta sale del buzón del mensaje original.
  const esRespuestaInicial = borrador.respondeA !== null;
  const activos = buzones.filter((b) => b.activo && (esRespuestaInicial || cualquierBuzon || b.email.toLowerCase() === BUZON_REDACTAR_EMAIL));
  const [f, setF] = useState<BorradorCorreo>({
    ...borrador,
    buzonId: esRespuestaInicial ? borrador.buzonId ?? activos[0]?.id ?? null : activos[0]?.id ?? null,
  });
  const [adjuntos, setAdjuntos] = useState<AdjuntoNuevo[]>([]);
  const [enviando, setEnviando] = useState(false);
  // Direcciones que ya rebotaron: el backend avisa y hace falta confirmar para enviar igualmente.
  const [rebotadas, setRebotadas] = useState<string | null>(null);
  const [forzar, setForzar] = useState(false);
  // «Envío de presupuesto»: el servidor manda una copia oculta (CCO) a Eloy; el cliente no ve nada.
  const [presupuesto, setPresupuesto] = useState(false);
  const inputArchivo = useRef<HTMLInputElement>(null);
  const esRespuesta = borrador.respondeA !== null;
  const esReenvio = borrador.esReenvio === true;

  function set<K extends keyof BorradorCorreo>(campo: K, valor: BorradorCorreo[K]) {
    setF((prev) => ({ ...prev, [campo]: valor }));
    if (campo === "para" || campo === "cc") {
      setRebotadas(null);
      setForzar(false);
    }
  }

  // Al abrir: si hay un borrador sin enviar guardado de una sesión anterior
  // (distinto del que se acaba de prellenar, p.ej. una respuesta con cita),
  // se ofrece recuperarlo en vez de sustituirlo en silencio.
  useEffect(() => {
    const guardado = leerBorradorGuardado();
    if (!guardado) return;
    toast.info("Tienes un borrador sin enviar de antes", {
      duration: 15000,
      action: { label: "Restaurar", onClick: () => setF(guardado) },
    });
  }, []);

  // Autoguardado mientras se escribe (sin adjuntos) — se limpia solo al
  // enviar con éxito; cancelar/cerrar sin enviar lo deja disponible para la
  // próxima vez. Se salta el primer render: si no, el contenido ya
  // prellenado (p.ej. la cita de una respuesta) pisaría en el acto el
  // borrador viejo que el efecto de arriba acaba de ofrecer recuperar.
  const primerRender = useRef(true);
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    guardarBorrador(f);
  }, [f]);

  async function elegirArchivos(lista: FileList | null) {
    if (!lista?.length) return;
    try {
      const nuevos: AdjuntoNuevo[] = [];
      let total = adjuntos.reduce((a, x) => a + x.tamano, 0);
      for (const archivo of Array.from(lista)) {
        if (adjuntos.length + nuevos.length >= MAX_ADJUNTOS) {
          toast.error(`Máximo ${MAX_ADJUNTOS} adjuntos`);
          break;
        }
        if (total + archivo.size > MAX_BYTES) {
          toast.error(`"${archivo.name}" no cabe: los adjuntos no pueden pasar de ${tamanoLegible(MAX_BYTES)} en total`);
          continue;
        }
        total += archivo.size;
        nuevos.push({ nombre: archivo.name, tipo: archivo.type || "application/octet-stream", tamano: archivo.size, base64: await leerBase64(archivo) });
      }
      if (nuevos.length) setAdjuntos((prev) => [...prev, ...nuevos]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo leer el archivo");
    } finally {
      if (inputArchivo.current) inputArchivo.current.value = "";
    }
  }

  async function enviar() {
    if (!f.buzonId) return toast.error("Elige el buzón desde el que enviar");
    if (!f.para.trim()) return toast.error("Indica al menos un destinatario");
    if (!f.asunto.trim()) return toast.error("Escribe el asunto");
    if (!f.texto.trim()) return toast.error("Escribe el mensaje");
    setEnviando(true);
    try {
      const res = await fetch("/api/mails/mensajes/enviar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buzonId: f.buzonId,
          para: f.para,
          cc: f.cc,
          asunto: f.asunto,
          texto: f.texto,
          respondeA: f.respondeA,
          reenviaId: esReenvio ? borrador.reenviaId : undefined,
          adjuntos: adjuntos.map(({ nombre, tipo, base64 }) => ({ nombre, tipo, base64 })),
          forzar,
          presupuesto,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(esRespuesta ? "Respuesta enviada" : "Correo enviado");
      if (data.rechazados?.length) toast.warning(`El servidor rechazó: ${(data.rechazados as string[]).join(", ")}`);
      if (data.aviso) toast.warning(data.aviso);
      borrarBorradorGuardado();
      onOpenChange(false);
      onEnviado();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido";
      if (msg.startsWith("Direcciones que rebotaron")) setRebotadas(msg.replace(/^Direcciones que rebotaron antes y no existen:\s*/, ""));
      else toast.error(msg);
    } finally {
      setEnviando(false);
    }
  }

  const buzonElegido = activos.find((b) => b.id === f.buzonId);
  // Un agente comercial que envía desde el buzón de Comercial: el servidor añade solo la firma y el pie. Se enseña aquí, fijo, para que vea qué sale.
  const conPie = cualquierBuzon && !!firmaNombre && buzonElegido?.email.toLowerCase() === "soporte@automatizacionesn8n.com";
  const firmaEloy = !firmaNombre && !conPie;
  const [verPie, setVerPie] = useState(true);

  return (
    <Dialog open={open} onOpenChange={(o) => !enviando && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto sm:max-w-2xl" showCloseButton={!enviando}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send2 className="size-5" /> {esRespuesta ? "Responder" : esReenvio ? "Reenviar" : "Nuevo correo"}
          </DialogTitle>
          <DialogDescription>
            Se envía por SMTP desde el buzón elegido. Si eres del equipo comercial y envías desde soporte@automatizacionesn8n.com, tu firma y el pie de la empresa se añaden solos al enviar. Los enviados quedan en la carpeta Enviados.
            {esReenvio && ((borrador.adjuntosOriginales?.length ?? 0) > 0 ? ` Se reenvían también los adjuntos originales: ${borrador.adjuntosOriginales!.join(", ")}.` : " El mensaje original no tiene adjuntos.")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Desde *</Label>
            <Select value={f.buzonId ? String(f.buzonId) : ""} onValueChange={(v) => set("buzonId", v ? Number(v) : null)}>
              <SelectTrigger className="w-full">
                <SelectValue>{() => (buzonElegido ? `${buzonElegido.nombre} <${buzonElegido.email}>` : "Elige un buzón…")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {activos.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.nombre} &lt;{b.email}&gt;
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant={presupuesto ? "default" : "outline"} aria-pressed={presupuesto} onClick={() => setPresupuesto((v) => !v)}>
              {presupuesto ? "✓ " : ""}Envío de presupuesto
            </Button>
            {presupuesto && <span className="text-xs text-muted-foreground">Al enviar, Eloy recibe una copia oculta. El cliente no la ve.</span>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rcPara">Para *</Label>
              <Input id="rcPara" placeholder="correo@ejemplo.com (varios separados por coma)" value={f.para} onChange={(e) => set("para", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rcCc">CC</Label>
              <Input id="rcCc" value={f.cc} onChange={(e) => set("cc", e.target.value)} />
            </div>
          </div>
          {rebotadas && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              <Warning2 className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-1.5">
                <p>
                  Estas direcciones ya rebotaron y no existen: <strong>{rebotadas}</strong>. Quítalas o confirma que quieres enviar igualmente.
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input type="checkbox" className="size-3.5" checked={forzar} onChange={(e) => setForzar(e.target.checked)} />
                  Enviar igualmente
                </label>
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="rcAsunto">Asunto *</Label>
            <Input id="rcAsunto" maxLength={300} value={f.asunto} onChange={(e) => set("asunto", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rcTexto">Mensaje *</Label>
            <Textarea id="rcTexto" rows={11} className="font-sans" value={f.texto} onChange={(e) => set("texto", e.target.value)} />
            <BotonMejorarRedaccion texto={f.texto} onCambiar={(t) => set("texto", t)} contexto={`Correo a un cliente. Asunto: ${f.asunto}`} deshabilitado={enviando} />
          </div>
          {(conPie || firmaEloy) && (
            <div className="rounded-md border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">{firmaEloy && !presupuesto ? "Así saldrá si activas «Envío de presupuesto» (se añade solo, no se puede editar)" : "Se añade automáticamente al final de tu mensaje (no se puede editar)"}</span>
                <Button type="button" variant="ghost" size="sm" className="h-7 gap-1.5 px-2" onClick={() => setVerPie((v) => !v)}>
                  {verPie ? <EyeSlash className="size-4" /> : <Eye className="size-4" />} {verPie ? "Ocultar" : "Ver"}
                </Button>
              </div>
              {verPie && (
                <div className="mt-2 select-none space-y-2" aria-readonly="true">
                  <p className="text-sm text-foreground">{firmaEloy ? "Atentamente," : "Un saludo,"}<br /><strong>{firmaEloy ? "Eloy Torres" : firmaNombre || "Tu nombre"}</strong></p>
                  <div className="rounded bg-muted p-2.5 text-[11px] leading-4">
                    <div className="flex items-start gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="https://automatizacionesn8n.com/logogeneral.png" alt="N8n Labs" width={56} height={56} className="size-14 shrink-0 rounded-lg" />
                      <div>
                        <p className="text-sm font-semibold text-foreground">N8n Labs <span className="font-normal text-muted-foreground">— Automatización de procesos para empresas</span></p>
                        <p>+34 696 66 05 98 · soporte@automatizacionesn8n.com · Calle Blasco de Garay 63, Local 2, 28015 Madrid</p>
                        <p className="font-semibold text-sky-600"><a href="https://automatizacionesn8n.com" target="_blank" rel="noreferrer" className="hover:underline">Visita nuestra web</a> | <a href="https://automatizacionesn8n.com/politica-de-privacidad" target="_blank" rel="noreferrer" className="hover:underline">Política de privacidad</a>{!firmaEloy && " | Darme de baja"}</p>
                      </div>
                    </div>
                    {!firmaEloy && <p className="mt-1.5 text-[10px] leading-[14px]">Responsable: Affirma Technology Group S.L. (N8n Labs) · NIF B72990443 · Calle Blasco de Garay 63, Local 2, 28015 Madrid. Finalidad: contactar con su empresa para ofrecerle nuestros servicios. Base legal: interés legítimo (art. 6.1.f RGPD y art. 21 LSSI-CE). No cedemos sus datos a terceros salvo obligación legal. Derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad: soporte@automatizacionesn8n.com; reclamaciones ante la AEPD (aepd.es). Si no desea recibir más correos, pulse «Darme de baja».</p>}
                    <p className="mt-1 text-[10px] leading-[14px]">Este mensaje está dirigido de manera exclusiva a su destinatario y puede contener información privada y confidencial. No lo reenvíe, copie o distribuya a terceros que no deban conocer su contenido. En caso de haberlo recibido por error, rogamos lo notifique al remitente y proceda a su borrado, así como al de cualquier documento que pudiera adjuntarse. Por favor tenga en cuenta que los correos enviados vía Internet no permiten garantizar la confidencialidad de los mensajes ni su transmisión de forma íntegra. Las opiniones expresadas en el presente correo pertenecen únicamente al remitente y no representan necesariamente la opinión de Affirma Technology Group S.L. (N8n Labs).</p>
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <input ref={inputArchivo} type="file" multiple className="hidden" onChange={(e) => elegirArchivos(e.target.files)} />
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={adjuntos.length >= MAX_ADJUNTOS} onClick={() => inputArchivo.current?.click()}>
                <Paperclip2 className="size-4" /> Adjuntar archivos
              </Button>
              <span className="text-xs text-muted-foreground">Hasta {MAX_ADJUNTOS} archivos y {tamanoLegible(MAX_BYTES)} en total</span>
            </div>
            {adjuntos.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {adjuntos.map((a, i) => (
                  <li key={`${a.nombre}-${i}`} className="inline-flex items-center gap-1.5 rounded bg-muted px-2 py-1 text-xs">
                    {a.nombre} <span className="text-muted-foreground">· {tamanoLegible(a.tamano)}</span>
                    <button type="button" aria-label={`Quitar ${a.nombre}`} className="text-muted-foreground hover:text-destructive" onClick={() => setAdjuntos((prev) => prev.filter((_, j) => j !== i))}>
                      <CloseCircle className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={enviando} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="gap-1.5" disabled={enviando || !activos.length || (!!rebotadas && !forzar)} onClick={enviar}>
            <Send2 className="size-4" /> {enviando ? "Enviando…" : "Enviar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

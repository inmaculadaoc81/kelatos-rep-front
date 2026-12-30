"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface Sugerencia { dm: string; whatsapp: string; asunto: string; correo: string; emails: string[]; telefonos: string[] }
type Canal = "dm" | "whatsapp" | "correo";

const soloDigitos = (t: string) => (t.match(/\d+/g) || []).join("");
const telDe = (t: string) => { const m = t.match(/wa\.me\/(\d+)/); return m ? m[1] : soloDigitos(t); };

/** Mensajes personalizados para un lead de Instagram: la IA solo SUGIERE (según el tema del vídeo y el negocio de la persona); nada se envía solo. */
interface CorreoHist { id: string; direccion: string; asunto: string | null; remitente: string | null; destinatarios: unknown; fecha: string; texto: string; enviado_por: string | null }
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

export function PanelMensajes({ cuenta, mensajeBase, perfil, emailsLead, telefonosLead, onEnviado, onMarcar }: {
  cuenta: string; mensajeBase?: string; perfil?: string; emailsLead: string[]; telefonosLead: string[];
  onEnviado: (estado: unknown) => void; onMarcar: (estado: string, nota: string) => void;
}) {
  const [hist, setHist] = useState<CorreoHist[] | null>(null);
  const [verCorreo, setVerCorreo] = useState<string | null>(null);
  const cargarHist = useCallback(async () => {
    try { const d = await apiComercial<{ correos: CorreoHist[] }>(`leads-instagram/correos?cuenta=${encodeURIComponent(cuenta)}`); setHist(d.correos); } catch { setHist([]); }
  }, [cuenta]);
  useEffect(() => { void cargarHist(); }, [cargarHist]);
  const [canal, setCanal] = useState<Canal>("dm");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dm, setDm] = useState("");
  const [wa, setWa] = useState("");
  const [asunto, setAsunto] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [para, setPara] = useState("");
  const [tel, setTel] = useState("");
  const [emails, setEmails] = useState<string[]>(emailsLead);
  const [tels, setTels] = useState<string[]>(telefonosLead);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [progreso, setProgreso] = useState(0);
  const claveGuardado = `ig-sugerencia:${cuenta}`;

  // Barra de progreso simulada (la IA no informa de su avance): sube rápido al principio y se frena cerca del 92 % hasta que termina.
  useEffect(() => {
    if (!cargando) return;
    setProgreso(4);
    const t = setInterval(() => setProgreso((p) => (p < 92 ? p + Math.max(0.6, (92 - p) * 0.07) : p)), 400);
    return () => clearInterval(t);
  }, [cargando]);

  const generar = useCallback(async () => {
    setCargando(true); setError(null); setEnviado(null);
    try {
      const d = await apiComercial<Sugerencia>("leads-instagram/sugerir", { metodo: "POST", cuerpo: { cuenta } });
      setDm(d.dm); setWa(d.whatsapp); setAsunto(d.asunto); setCuerpo(d.correo);
      const em = [...new Set([...emailsLead, ...d.emails])]; const tl = [...new Set([...telefonosLead, ...d.telefonos])].filter((t) => telDe(t));
      setEmails(em); setTels(tl); setPara((p) => p || em[0] || ""); setTel((t) => t || tl[0] || "");
      setProgreso(100);
      try { localStorage.setItem(claveGuardado, JSON.stringify({ dm: d.dm, wa: d.whatsapp, asunto: d.asunto, cuerpo: d.correo, emails: em, tels: tl, en: Date.now() })); } catch { /* sin almacenamiento */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo preparar el mensaje");
      if (mensajeBase) { setDm(mensajeBase); setWa(mensajeBase); }
    } finally { setCargando(false); }
  }, [cuenta, mensajeBase, emailsLead, telefonosLead, claveGuardado]);

  // Al abrir la ficha se recupera el último mensaje guardado de este lead; solo se genera uno nuevo si no hay ninguno o si pulsas «Generar otro».
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(claveGuardado) || "null");
      if (g && typeof g.dm === "string") {
        setDm(g.dm); setWa(g.wa || ""); setAsunto(g.asunto || ""); setCuerpo(g.cuerpo || "");
        const em = [...new Set([...emailsLead, ...(g.emails || [])])] as string[]; const tl = [...new Set([...telefonosLead, ...(g.tels || [])])] as string[];
        setEmails(em); setTels(tl); setPara((p) => p || em[0] || ""); setTel((t) => t || tl[0] || "");
        setCargando(false);
        return;
      }
    } catch { /* se genera uno nuevo */ }
    void generar();
  }, [cuenta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que el equipo edita a mano también se guarda.
  useEffect(() => {
    if (cargando || !dm) return;
    try { localStorage.setItem(claveGuardado, JSON.stringify({ dm, wa, asunto, cuerpo, emails, tels, en: Date.now() })); } catch { /* sin almacenamiento */ }
  }, [dm, wa, asunto, cuerpo]); // eslint-disable-line react-hooks/exhaustive-deps

  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); toast.success("Copiado"); } catch { toast.error("No se pudo copiar"); } };

  async function enviarCorreo() {
    if (!para.trim() || !asunto.trim() || !cuerpo.trim()) { toast.error("Faltan el correo, el asunto o el mensaje"); return; }
    if (!window.confirm(`¿Enviar este correo a ${para.trim()}?\n\nAsunto: ${asunto.trim()}`)) return;
    if (!window.confirm(`CONFIRMACIÓN FINAL: el correo saldrá ahora mismo a ${para.trim()} y no se puede deshacer. ¿Enviarlo?`)) return;
    setEnviando(true);
    try {
      const d = await apiComercial<{ estado?: unknown; aviso?: string | null }>("leads-instagram/correo", { metodo: "POST", cuerpo: { cuenta, para: para.trim(), asunto, texto: cuerpo } });
      setEnviado(para.trim()); if (d.estado) onEnviado(d.estado); void cargarHist();
      toast.success(d.aviso || "Correo enviado");
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo enviar"); }
    finally { setEnviando(false); }
  }

  const campo = "w-full rounded-md border border-input bg-background p-2 text-sm";
  const num = telDe(tel);

  return (
    <div className="space-y-3 rounded-xl border bg-card p-3 shadow-sm">
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Mensajes sugeridos</h3>
          <Button size="sm" variant="ghost" className="ml-auto h-7 px-2 text-xs" disabled={cargando} onClick={() => void generar()}>{cargando ? "Generando…" : "Generar otro"}</Button>
        </div>
        <p className="text-xs text-muted-foreground">Según el tema del vídeo y su negocio. Tú decides si se envía.</p>
      </div>
      <div className="flex gap-1.5">
        {([["dm", "Instagram"], ["whatsapp", "WhatsApp"], ["correo", "Correo"]] as const).map(([k, t]) => (
          <Button key={k} size="sm" variant={canal === k ? "default" : "outline"} className="h-7 px-3 text-xs" onClick={() => setCanal(k)}>{t}</Button>
        ))}
      </div>
      {error && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300">{error}{mensajeBase ? " · se muestra el mensaje genérico." : ""}</p>}
      {cargando && (
        <div className="space-y-1.5 rounded-lg border border-violet-500/30 bg-violet-500/5 p-3">
          <div className="flex items-center justify-between text-xs font-medium text-violet-700 dark:text-violet-300">
            <span>La IA está preparando un mensaje para esta persona…</span>
            <span>{Math.round(progreso)} %</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-violet-500/15">
            <div className="h-full rounded-full bg-violet-600 transition-all duration-500" style={{ width: `${progreso}%` }} />
          </div>
        </div>
      )}

      {!cargando && canal === "dm" && (
        <div className="space-y-2">
          <textarea className={cn(campo, "min-h-36")} value={dm} onChange={(e) => setDm(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void copiar(dm)}><Copy className="size-4" /> Copiar mensaje</Button>
            {perfil && <Button size="sm" nativeButton={false} render={<a href={perfil} target="_blank" rel="noreferrer" />}>Abrir perfil para pegarlo</Button>}
            <Button size="sm" variant="outline" onClick={() => onMarcar("dm_enviado", "Mensaje de Instagram enviado")}>Marcar como enviado</Button>
          </div>
        </div>
      )}

      {!cargando && canal === "whatsapp" && (
        <div className="space-y-2">
          {tels.length > 0 ? (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">Número
              <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={tel} onChange={(e) => setTel(e.target.value)}>
                {tels.map((t) => <option key={t} value={t}>{telDe(t)}</option>)}
              </select>
            </label>
          ) : <p className="text-xs text-muted-foreground">No hay teléfono guardado de esta persona. Puedes copiar el mensaje y enviarlo por otro canal.</p>}
          <textarea className={cn(campo, "min-h-32")} value={wa} onChange={(e) => setWa(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void copiar(wa)}><Copy className="size-4" /> Copiar mensaje</Button>
            {num && <Button size="sm" nativeButton={false} render={<a href={`https://wa.me/${num}?text=${encodeURIComponent(wa)}`} target="_blank" rel="noreferrer" />}>Abrir WhatsApp con el mensaje</Button>}
            <Button size="sm" variant="outline" onClick={() => onMarcar("whatsapp_enviado", `WhatsApp enviado${num ? ` al ${num}` : ""}`)}>Marcar como enviado</Button>
          </div>
        </div>
      )}

      {!cargando && canal === "correo" && (
        <div className="space-y-2">
          {emails.length === 0 && <p className="text-xs text-muted-foreground">No hay correo guardado. Escríbelo abajo o añádelo en «Añadir un dato».</p>}
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-xs text-muted-foreground">Para</span>
            <input className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm" list="correos-lead" value={para} onChange={(e) => setPara(e.target.value)} placeholder="correo@empresa.com" />
            <datalist id="correos-lead">{emails.map((e) => <option key={e} value={e} />)}</datalist>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-xs text-muted-foreground">Asunto</span>
            <input className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm" value={asunto} maxLength={200} onChange={(e) => setAsunto(e.target.value)} />
          </div>
          <textarea className={cn(campo, "min-h-48")} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={enviando || cargando || !!enviado} onClick={() => void enviarCorreo()}>{enviando ? "Enviando…" : enviado ? "Enviado ✓" : "Enviar correo"}</Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void copiar(`${asunto}\n\n${cuerpo}`)}><Copy className="size-4" /> Copiar</Button>
            {enviado && <span className="text-xs text-green-700 dark:text-green-400">Enviado a {enviado} y anotado en el seguimiento</span>}
          </div>
        </div>
      )}
      <div className="space-y-1.5 border-t pt-3">
        <p className="text-xs font-semibold">Historial de correos{hist && hist.length ? ` (${hist.length})` : ""}</p>
        {hist === null && <p className="text-xs text-muted-foreground">Cargando…</p>}
        {hist && hist.length === 0 && <p className="text-xs text-muted-foreground">Todavía no se le ha enviado ningún correo.</p>}
        {hist?.map((c) => {
          const saliente = c.direccion !== "entrada";
          const abierto = verCorreo === c.id;
          return (
            <div key={c.id} className="rounded-md border bg-background text-xs">
              <button type="button" className="flex w-full items-center gap-2 p-2 text-left" onClick={() => setVerCorreo(abierto ? null : c.id)}>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 font-medium", saliente ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400" : "bg-green-500/10 text-green-700 dark:text-green-400")}>{saliente ? "Enviado" : "Respuesta"}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{c.asunto || "(sin asunto)"}</span>
                <span className="shrink-0 text-muted-foreground">{fechaHora(c.fecha)}</span>
              </button>
              {abierto && (
                <div className="space-y-1 border-t p-2">
                  <p className="text-muted-foreground">{saliente ? `Por ${(c.enviado_por || "").split("@")[0] || "—"}` : `De ${c.remitente || "—"}`}</p>
                  <p className="whitespace-pre-wrap">{c.texto || "—"}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

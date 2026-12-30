import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Call } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSoftphone } from "../(app)/softphone";
import { aInternacional } from "./header";

export interface InfoContacto {
  emails?: { email: string; valido: boolean; tipo: string }[]; telefonos?: string[]; personas?: { nombre: string; cargo: string }[]; seguidores?: number; categoria?: string; personal?: boolean; aviso?: string;
  manual?: { telefono?: string[]; whatsapp?: string[]; email?: string[]; web?: string[]; red?: string[]; otro?: { etiqueta: string; valor: string }[] };
  correo_crm?: { eventos?: { e: string; f: string; a?: string; c?: string }[]; estado?: string; enviados?: number; aperturas?: number; clics?: number; asunto?: string; campana?: string; primer_envio_en?: string; ultimo_envio_en?: string; ultima_apertura_en?: string; respuesta_en?: string; ultimo_evento?: string };
  web?: string; email?: string; telefono?: string; whatsapp?: string; empresa?: string; razon_social?: string; cif?: string; direccion?: string; ciudad?: string; linkedin?: string; facebook?: string; bio?: string; nicho?: string;
}

export type TipoDato = "telefono" | "whatsapp" | "email" | "web" | "red" | "otro";

const urlWeb = (u: string) => (u.startsWith("http") ? u : `https://${u}`);
const numWa = (w: string) => (w.match(/\d{7,}/)?.[0] ? `+${w.match(/\d{7,}/)![0]}` : w);
const soloDigitos = (t: string) => t.replace(/\D/g, "");

function Fila({ et, children }: { et: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr] gap-x-2">
      <span className="text-muted-foreground">{et}</span>
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

/** Pide confirmar dos veces antes de borrar algo. */
export function confirmarDoble(primera: string, segunda = "¿Seguro? Esto no se puede deshacer."): boolean {
  return window.confirm(primera) && window.confirm(segunda);
}

export function FichaContacto({ i: base, quitar }: { i: InfoContacto; quitar?: (tipo: TipoDato, valor: string) => void }) {
  const mn = base.manual || {};
  // Lo añadido a mano se suma a lo encontrado solo (sin duplicar) y se marca para poder quitarlo.
  const i: InfoContacto = { ...base };
  const emailsBase = base.emails && base.emails.length ? base.emails : base.email ? [{ email: base.email, valido: false, tipo: "" }] : [];
  i.emails = [...emailsBase, ...(mn.email || []).filter((e) => !emailsBase.some((x) => x.email.toLowerCase() === e.toLowerCase())).map((e) => ({ email: e, valido: true, tipo: "añadido a mano" }))];
  i.telefonos = [...(base.telefonos || []), ...(mn.telefono || [])];
  if (!i.whatsapp && mn.whatsapp?.length) i.whatsapp = mn.whatsapp[0];
  if (!i.web && mn.web?.length) i.web = mn.web[0];
  const extraWa = (mn.whatsapp || []).filter((w) => w !== i.whatsapp);
  const extraWeb = (mn.web || []).filter((w) => w !== i.web);
  const manualItems: { tipo: TipoDato; valor: string; texto: string }[] = [
    ...(mn.telefono || []).map((v) => ({ tipo: "telefono" as const, valor: v, texto: v })),
    ...(mn.whatsapp || []).map((v) => ({ tipo: "whatsapp" as const, valor: v, texto: v })),
    ...(mn.email || []).map((v) => ({ tipo: "email" as const, valor: v, texto: v })),
    ...(mn.web || []).map((v) => ({ tipo: "web" as const, valor: v, texto: v })),
    ...(mn.red || []).map((v) => ({ tipo: "red" as const, valor: v, texto: v })),
    ...(mn.otro || []).map((o) => ({ tipo: "otro" as const, valor: o.valor, texto: `${o.etiqueta}: ${o.valor}` })),
  ];
  const emails = i.emails;
  const tels = [...(i.telefonos || []), ...(i.telefono ? [i.telefono] : [])].filter((t, k, a) => a.findIndex((x) => soloDigitos(x) === soloDigitos(t)) === k);
  const waNum = i.whatsapp ? soloDigitos(numWa(i.whatsapp)) : "";
  const tels2 = tels.filter((t) => soloDigitos(t) !== waNum && !(waNum && waNum.endsWith(soloDigitos(t))));
  const redes = [i.linkedin && { t: "LinkedIn", u: i.linkedin }, i.facebook && { t: "Facebook", u: i.facebook }].filter(Boolean) as { t: string; u: string }[];
  return (
    <div className="space-y-1.5">
      <div>
        {(i.empresa || i.razon_social) && <div className="text-sm font-semibold">{i.empresa || i.razon_social}</div>}
        {(i.categoria || i.nicho || i.seguidores) && <div className="text-muted-foreground">{[i.categoria || i.nicho, i.seguidores ? `${Number(i.seguidores).toLocaleString("es-ES")} seguidores` : ""].filter(Boolean).join(" · ")}</div>}
        {i.razon_social && i.empresa && i.razon_social !== i.empresa && <div className="text-muted-foreground">{i.razon_social}{i.cif ? ` · CIF ${i.cif}` : ""}</div>}
        {i.bio && <div className="mt-0.5 line-clamp-3 text-muted-foreground" title={i.bio}>{i.bio}</div>}
      </div>
      <div className="space-y-0.5 rounded-md border bg-muted/30 p-2">
        {i.web && <Fila et="Web"><a className="text-blue-600 hover:underline dark:text-blue-400" href={urlWeb(i.web)} target="_blank" rel="noreferrer">{i.web.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a></Fila>}
        {emails.length > 0 && (
          <Fila et={emails.length > 1 ? "Emails" : "Email"}>
            {emails.slice(0, 5).map((e) => (
              <div key={e.email} title={e.valido ? "El dominio recibe correo" : "No se pudo comprobar que el dominio reciba correo"}>
                <span className={e.valido ? "text-green-600" : "text-amber-600"}>{e.valido ? "✓" : "?"}</span> <a className="hover:underline" href={`mailto:${e.email}`}>{e.email}</a>{e.tipo ? <span className="text-muted-foreground"> · {e.tipo}</span> : null}
              </div>
            ))}
          </Fila>
        )}
        {tels2.length > 0 && <Fila et="Teléfono">{tels2.slice(0, 4).map((t) => <div key={t}><a className="hover:underline" href={`tel:${t.replace(/\s/g, "")}`}>{t}</a><BotonLlamar tel={t} i={i} nombre={i.empresa} /></div>)}</Fila>}
        {i.whatsapp && <Fila et="WhatsApp"><a className="hover:underline" href={i.whatsapp.startsWith("http") ? i.whatsapp : `https://wa.me/${soloDigitos(i.whatsapp)}`} target="_blank" rel="noreferrer">{numWa(i.whatsapp)}</a><BotonLlamar tel={numWa(i.whatsapp)} i={i} nombre={i.empresa} /></Fila>}
        {redes.map((r) => <Fila key={r.t} et={r.t}><a className="hover:underline" href={urlWeb(r.u)} target="_blank" rel="noreferrer">{r.u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></Fila>)}
        {(i.direccion || i.ciudad) && <Fila et="Lugar">{i.direccion || i.ciudad}</Fila>}
        {extraWa.length > 0 && <Fila et="WhatsApp +">{extraWa.map((w) => <div key={w}><a className="hover:underline" href={`https://wa.me/${soloDigitos(w)}`} target="_blank" rel="noreferrer">{w}</a><BotonLlamar tel={numWa(w)} i={i} nombre={i.empresa} /></div>)}</Fila>}
        {extraWeb.length > 0 && <Fila et="Webs +">{extraWeb.map((w) => <div key={w}><a className="text-blue-600 hover:underline dark:text-blue-400" href={urlWeb(w)} target="_blank" rel="noreferrer">{w.replace(/^https?:\/\//, "")}</a></div>)}</Fila>}
        {(mn.red || []).length > 0 && <Fila et="Enlaces">{(mn.red || []).map((w) => <div key={w}><a className="text-blue-600 hover:underline dark:text-blue-400" href={urlWeb(w)} target="_blank" rel="noreferrer">{w.replace(/^https?:\/\/(www\.)?/, "")}</a></div>)}</Fila>}
        {(mn.otro || []).length > 0 && <Fila et="Otros">{(mn.otro || []).map((o) => <div key={o.etiqueta + o.valor}><span className="text-muted-foreground">{o.etiqueta}: </span>{o.valor}</div>)}</Fila>}
        {!i.web && !emails.length && !tels2.length && !i.whatsapp && !redes.length && !extraWa.length && !(mn.red || []).length && !(mn.otro || []).length && <span className="text-muted-foreground">Sin datos de contacto</span>}
      </div>
      {quitar && manualItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-muted-foreground">Añadido a mano:</span>
          {manualItems.map((m) => (
            <span key={m.tipo + m.valor} className="inline-flex items-center gap-1 rounded-full border bg-card px-2 py-0.5">
              {m.texto}
              <button type="button" className="text-muted-foreground hover:text-destructive" title="Quitar" onClick={() => { if (confirmarDoble(`¿Quitar el dato «${m.texto}»?`)) quitar(m.tipo, m.valor); }}>×</button>
            </span>
          ))}
        </div>
      )}
      {i.personas && i.personas.length > 0 && (
        <div>
          <div className="text-muted-foreground">Personas de contacto</div>
          {i.personas.slice(0, 4).map((x) => <div key={x.nombre}>{x.nombre} <span className="text-muted-foreground">· {x.cargo}</span></div>)}
        </div>
      )}
    </div>
  );
}

const PREFIJO_POR_DOMINIO: Record<string, string> = { co: "57", mx: "52", cl: "56", pe: "51", ar: "54", ve: "58", ec: "593", uy: "598", bo: "591", py: "595", es: "34" };

/** Número en formato internacional para marcar. Si no trae prefijo, lo deduce del WhatsApp de la misma ficha o del dominio de la web. */
export function numeroParaLlamar(tel: string, i: InfoContacto): string | null {
  const directo = aInternacional(tel);
  if (directo) return directo;
  const d = tel.replace(/\D/g, "");
  const wa = (i.whatsapp || "").match(/\d{9,15}/)?.[0];
  if (wa && wa.length > d.length && d.length >= 8) return "+" + wa.slice(0, wa.length - d.length) + d;
  const host = (i.web || "").replace(/^https?:\/\//, "").split("/")[0];
  const cc = PREFIJO_POR_DOMINIO[host.split(".").pop() || ""];
  if (cc && d.length >= 8 && d.length <= 10) return "+" + cc + d;
  return null;
}

export function BotonLlamar({ tel, i, nombre }: { tel: string; i: InfoContacto; nombre?: string }) {
  const softphone = useSoftphone();
  const numero = numeroParaLlamar(tel, i);
  return (
    <Button
      size="sm" variant="outline" className="ml-2 h-5 gap-1 px-1.5 text-[11px]"
      disabled={!softphone.disponible || softphone.ocupado}
      title={numero ? `Llamar a ${numero}` : "Sin prefijo de país: usa «Marcar un número» arriba"}
      onClick={(e) => { e.stopPropagation(); if (!numero) return toast.error("Este número no trae prefijo de país. Escríbelo con «Marcar un número» (arriba a la derecha)."); void softphone.llamar({ telefono: numero, nombre: nombre || numero, comercial: true }); }}
    ><Call className="size-3" /> Llamar</Button>
  );
}


const OPCIONES_DATO: { v: TipoDato; t: string; ph: string }[] = [
  { v: "telefono", t: "Teléfono", ph: "+57 310 765 2888" },
  { v: "whatsapp", t: "WhatsApp", ph: "+57 310 765 2888" },
  { v: "email", t: "Email", ph: "nombre@empresa.com" },
  { v: "web", t: "Web", ph: "www.empresa.com" },
  { v: "red", t: "Enlace / red social", ph: "https://…" },
  { v: "otro", t: "Otro dato", ph: "Lo que quieras guardar" },
];

/** Formulario para que el agente añada a mano un dato que el buscador no encontró. */
export function AnadirDato({ onAnadir }: { onAnadir: (tipo: TipoDato, valor: string, etiqueta: string) => Promise<boolean> }) {
  const [tipo, setTipo] = useState<TipoDato>("telefono");
  const [valor, setValor] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const op = OPCIONES_DATO.find((o) => o.v === tipo)!;
  async function enviar() {
    if (valor.trim().length < 3) return;
    setGuardando(true);
    const ok = await onAnadir(tipo, valor.trim(), etiqueta.trim());
    setGuardando(false);
    if (ok) { setValor(""); setEtiqueta(""); }
  }
  return (
    <div className="space-y-1.5 rounded-md border border-dashed p-2">
      <div className="text-muted-foreground">Añadir un dato (teléfono, enlace, email…). Se guarda con el contacto y pasa al lead.</div>
      <div className="flex flex-wrap gap-1.5">
        <select className="h-8 rounded-md border border-input bg-background px-2 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDato)}>
          {OPCIONES_DATO.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
        </select>
        {tipo === "otro" && <Input className="h-8 w-32" placeholder="Qué es (ej. Horario)" maxLength={40} value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} />}
        <Input className="h-8 min-w-48 flex-1" placeholder={op.ph} maxLength={300} value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void enviar(); }} />
        <Button size="sm" className="h-8" disabled={guardando || valor.trim().length < 3} onClick={() => void enviar()}>Añadir</Button>
      </div>
    </div>
  );
}

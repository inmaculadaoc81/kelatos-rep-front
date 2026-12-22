import type { ReactNode } from "react";
import { toast } from "sonner";
import { Call } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { useSoftphone } from "../(app)/softphone";
import { aInternacional } from "./header";

export interface InfoContacto {
  emails?: { email: string; valido: boolean; tipo: string }[]; telefonos?: string[]; personas?: { nombre: string; cargo: string }[]; seguidores?: number; categoria?: string; personal?: boolean; aviso?: string;
  web?: string; email?: string; telefono?: string; whatsapp?: string; empresa?: string; razon_social?: string; cif?: string; direccion?: string; ciudad?: string; linkedin?: string; facebook?: string; bio?: string; nicho?: string;
}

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

export function FichaContacto({ i }: { i: InfoContacto }) {
  const emails = i.emails && i.emails.length ? i.emails : i.email ? [{ email: i.email, valido: false, tipo: "" }] : [];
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
        {!i.web && !emails.length && !tels2.length && !i.whatsapp && !redes.length && <span className="text-muted-foreground">Sin datos de contacto</span>}
      </div>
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

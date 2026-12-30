"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSoftphone } from "../../(app)/softphone";
import { aInternacional } from "../header";
import { Call } from "@/lib/icons";
import { type InfoContacto } from "../ficha-contacto";

export interface EntradaSeguimiento { estado: string; nota?: string; por?: string; en?: string }
export interface Seguimiento extends EntradaSeguimiento { historial?: EntradaSeguimiento[] }
export interface Negocio {
  id: number; nombre: string; categoria: string | null; valoracion: number | null; resenas: number | null; direccion: string | null; telefono: string | null; web: string | null; url_maps: string | null;
  info: { analisis?: import("./analisis-negocio").AnalisisNegocio; emails?: string[]; telefonos?: string[]; whatsapp?: string[]; manual?: InfoContacto["manual"]; seguimiento?: Seguimiento; correo_estado?: Seguimiento; lead_en?: string; lead_por?: string; en_panel?: string }; estado: "nuevo" | "descartado" | "lead";
}


export function infoDe(n: Negocio): InfoContacto {
  const tels = [...(n.telefono ? [n.telefono] : []), ...(n.info.telefonos || [])];
  const wa = n.info.whatsapp?.[0];
  return {
    empresa: n.nombre, categoria: n.categoria || undefined, telefonos: tels.filter((t, k, a) => a.indexOf(t) === k), web: n.web || undefined, whatsapp: wa,
    emails: (n.info.emails || []).map((email) => ({ email, valido: false, tipo: "de su web" })), direccion: n.direccion || undefined, manual: n.info.manual,
  };
}

export const telsDe = (n: Negocio) => [n.telefono, ...(n.info.telefonos || []), ...(n.info.manual?.telefono || [])].filter((t): t is string => !!t);
export const emailsDe = (n: Negocio) => [...(n.info.emails || []), ...(n.info.manual?.email || [])];
export const webDe = (n: Negocio) => n.web || n.info.manual?.web?.[0] || null;

export function BotonLlamarNegocio({ n }: { n: Negocio }) {
  const sp = useSoftphone();
  const tel = telsDe(n)[0];
  if (!tel) return null;
  const numero = aInternacional(tel);
  return (
    <Button size="sm" variant="outline" className="gap-1" disabled={!sp.disponible || sp.ocupado} title={numero ? `Llamar a ${numero}` : "Sin prefijo de país: usa «Marcar un número» arriba"}
      onClick={() => { if (!numero) return toast.error("Este número no trae prefijo de país. Escríbelo con «Marcar un número»."); void sp.llamar({ telefono: numero, nombre: n.nombre, comercial: true }); }}>
      <Call className="size-3.5" /> Llamar
    </Button>
  );
}


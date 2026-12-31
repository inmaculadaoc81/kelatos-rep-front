"use client";

import { useEffect, useState } from "react";
import { apiComercial } from "@/lib/comercial";

type Cifra = { hoy: number; s7: number; total: number };
export type PersonaEnvios = { email: string; nombre: string; correo: Cifra; whatsapp: Cifra; dm: Cifra };
export type ResumenEnvios = { personas: PersonaEnvios[]; total: { correo: Cifra; whatsapp: Cifra; dm: Cifra } };

/** Cifras de envíos (correo, WhatsApp, mensaje de Instagram) por persona. Es la ÚNICA fuente: todas las vistas deben mostrar estos números. */
export function useResumenEnvios(refrescarCada = 60000) {
  const [d, setD] = useState<ResumenEnvios | null>(null);
  useEffect(() => {
    let vivo = true;
    const cargar = () => apiComercial<ResumenEnvios>("envios-resumen").then((x) => { if (vivo) setD(x); }).catch(() => {});
    void cargar();
    const t = setInterval(cargar, refrescarCada);
    return () => { vivo = false; clearInterval(t); };
  }, [refrescarCada]);
  return d;
}

const celda = (c: Cifra) => (
  <td className="p-2 text-center tabular-nums">
    <span className="font-semibold">{c.hoy}</span> <span className="text-muted-foreground">hoy</span>
    <span className="block text-[11px] text-muted-foreground">{c.s7} en 7 días · {c.total} en total</span>
  </td>
);

/** Tabla «quién envió qué»: una fila por persona, con correos, WhatsApp y mensajes de Instagram. Cada envío cuenta una sola vez. */
export function TablaEnvios({ datos }: { datos: ResumenEnvios | null }) {
  if (!datos) return null;
  if (!datos.personas.length) return <p className="text-sm text-muted-foreground">Todavía no hay envíos registrados.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <caption className="px-3 pt-2 text-left text-xs text-muted-foreground">Quién envió qué. Cada envío se cuenta una sola vez (aunque aparezca en varias vistas). «CRM de correos» son los correos automáticos.</caption>
        <thead className="text-left text-xs text-muted-foreground">
          <tr><th className="p-2">Persona</th><th className="p-2 text-center">Correos</th><th className="p-2 text-center">WhatsApp</th><th className="p-2 text-center">Mensajes de Instagram</th></tr>
        </thead>
        <tbody>
          {datos.personas.map((p) => (
            <tr key={p.email} className="border-t">
              <td className="p-2 font-medium whitespace-nowrap">{p.email === "crm-correos" ? "CRM de correos (automático)" : p.nombre}</td>
              {celda(p.correo)}{celda(p.whatsapp)}{celda(p.dm)}
            </tr>
          ))}
          <tr className="border-t bg-muted/40 font-medium">
            <td className="p-2">Total</td>{celda(datos.total.correo)}{celda(datos.total.whatsapp)}{celda(datos.total.dm)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

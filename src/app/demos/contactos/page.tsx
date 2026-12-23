"use client";

import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../negocio-demo";
import { useAgendaDemo } from "../agenda-datos";

const INTERES = { sin_datos: { t: "Sin datos", c: "bg-slate-500/10 text-slate-600" }, frio: { t: "Frío", c: "bg-sky-500/10 text-sky-700" }, tibio: { t: "Tibio", c: "bg-amber-500/10 text-amber-700" }, caliente: { t: "Caliente 🔥", c: "bg-red-500/10 text-red-700" } } as const;

/** Contactos (CRM) de la demo: cada persona que escribe al WhatsApp queda guardada con su interés, servicio y cita. */
export default function DemoContactosPage() {
  const { negocio } = useNegocioDemo();
  const { leads } = useAgendaDemo();
  const lista = leads(negocio.clave);
  return (
    <div>
      <h1 className="text-lg font-semibold">Contactos (CRM)</h1>
      <p className="mb-4 text-sm text-muted-foreground">Cada persona que escribe a {negocio.nombre} se guarda sola con lo que quiere, su nivel de interés y si ya tiene cita.</p>
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay contactos. Abre el «Chat en vivo», escribe como cliente y aparecerá aquí.</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2">Contacto</th><th className="p-2">Interés</th><th className="p-2">Servicio</th><th className="p-2">Cita</th><th className="p-2">Datos clave</th><th className="p-2">Siguiente paso</th><th className="p-2">Primer mensaje</th></tr></thead>
            <tbody>
              {lista.map((l) => (
                <tr key={l.id} className="border-t align-top">
                  <td className="p-2"><p className="font-medium">{l.ficha.nombre || "Cliente nuevo"}</p><p className="text-xs text-muted-foreground">{l.telefono}</p></td>
                  <td className="p-2"><span className={cn("rounded px-2 py-0.5 text-xs", INTERES[l.ficha.interes].c)}>{INTERES[l.ficha.interes].t}</span><p className="mt-1 max-w-[12rem] text-xs text-muted-foreground">{l.ficha.motivo_interes}</p></td>
                  <td className="p-2">{l.ficha.servicio || "—"}</td>
                  <td className="p-2">{l.cita ? <span className="text-emerald-700">{l.cita}</span> : "Sin cita"}</td>
                  <td className="max-w-[12rem] p-2 text-xs">{l.ficha.datos_clave || "—"}</td>
                  <td className="max-w-[12rem] p-2 text-xs">{l.ficha.siguiente_paso || "—"}</td>
                  <td className="p-2 text-xs text-muted-foreground">{l.primerMensaje}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

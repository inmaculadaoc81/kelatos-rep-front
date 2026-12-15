"use client";

import { Chart } from "@/lib/icons";
import { useNegocioDemo } from "../../negocio-demo";

const num = (n: number) => new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(n);

function Tarjeta({ titulo, valor, detalle, destacado }: { titulo: string; valor: string; detalle?: string; destacado?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 text-2xl font-semibold ${destacado ? "text-emerald-600" : ""}`}>{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-muted-foreground">{detalle}</p>}
    </div>
  );
}

/** Panel de resultados de DEMOSTRACIÓN: cifras inventadas del negocio elegido (se cambian en datos.ts). */
export default function DemoResultadosPage() {
  const { negocio } = useNegocioDemo();
  const k = negocio.kpis;
  const maxMes = Math.max(...negocio.meses.map((m) => Math.max(m.mensajes, m.antes)));
  const maxHora = Math.max(...negocio.horas);
  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-lg font-semibold"><Chart className="size-5" /> Panel de resultados</h1>
        <p className="text-sm text-muted-foreground">{negocio.nombre} · {k.periodo} · atención por WhatsApp con asistente automático</p>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tarjeta titulo="Tiempo medio de respuesta" valor={k.tiempoDespues} detalle={`Antes: ${k.tiempoAntes}`} destacado />
        <Tarjeta titulo="Mensajes atendidos al mes" valor={num(k.mensajesMes)} detalle="Todos contestados" />
        <Tarjeta titulo="Resueltos sin intervención humana" valor={`${k.sinHumanoPct} %`} detalle="El resto pasa al equipo" destacado />
        <Tarjeta titulo={`${k.citasEtiqueta} al mes`} valor={num(k.citasMes)} detalle="Creadas por el asistente" destacado />
        <Tarjeta titulo="Consultas fuera de horario" valor={`${k.fueraHorarioPct} %`} detalle="Antes se perdían o esperaban a abrir" />
        <Tarjeta titulo="Horas de trabajo ahorradas al mes" valor={`${k.horasAhorradasMes} h`} detalle="Tiempo del equipo liberado" />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <p className="mb-1 text-sm font-semibold">Mensajes atendidos por mes</p>
          <p className="mb-3 text-xs text-muted-foreground">Con el asistente (verde) frente a antes de instalarlo (gris)</p>
          <div className="flex h-44 items-end gap-4">
            {negocio.meses.map((m) => (
              <div key={m.mes} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-36 w-full items-end justify-center gap-1">
                  <div className="w-1/3 rounded-t bg-muted-foreground/30" style={{ height: `${(m.antes / maxMes) * 100}%` }} title={`Antes: ${m.antes}`} />
                  <div className="w-1/3 rounded-t bg-emerald-500" style={{ height: `${(m.mensajes / maxMes) * 100}%` }} title={`Ahora: ${m.mensajes}`} />
                </div>
                <span className="text-xs text-muted-foreground">{m.mes}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4">
          <p className="mb-1 text-sm font-semibold">¿A qué hora escriben los clientes?</p>
          <p className="mb-3 text-xs text-muted-foreground">Porcentaje de mensajes por hora del día. De noche el asistente sigue atendiendo.</p>
          <div className="flex h-44 items-end gap-0.5">
            {negocio.horas.map((v, h) => (
              <div key={h} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-36 w-full items-end">
                  <div className={`w-full rounded-t ${h < 9 || h >= 20 ? "bg-sky-500" : "bg-emerald-500"}`} style={{ height: `${(v / maxHora) * 100}%` }} title={`${h}:00 · ${v} %`} />
                </div>
                <span className="text-[9px] text-muted-foreground">{h % 3 === 0 ? h : ""}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 flex gap-3 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="inline-block size-2 rounded-sm bg-emerald-500" /> En horario</span><span className="flex items-center gap-1"><i className="inline-block size-2 rounded-sm bg-sky-500" /> Fuera de horario</span></p>
        </div>
      </div>
    </div>
  );
}

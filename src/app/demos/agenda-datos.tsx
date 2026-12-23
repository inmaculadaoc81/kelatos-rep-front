"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Agenda y contactos de las demos: lo que el asistente de WhatsApp va creando en la conversación aparece aquí (Agenda de citas y Contactos).
// Todo inventado y guardado solo en este navegador. No sale nada de la base real.

export type FichaCrm = { nombre: string; servicio: string; interes: "sin_datos" | "frio" | "tibio" | "caliente"; motivo_interes: string; cita: string; cita_fecha?: string; cita_hora?: string; cita_servicio?: string; datos_clave: string; siguiente_paso: string };
export const FICHA_VACIA: FichaCrm = { nombre: "", servicio: "", interes: "sin_datos", motivo_interes: "", cita: "", datos_clave: "", siguiente_paso: "" };

export type Cita = { id: string; negocio: string; fecha: string; hora: string; nombre: string; servicio: string; estado: "confirmada" | "pendiente" | "completada" | "cancelada"; origen: "base" | "asistente"; creada?: string };
export type Lead = { id: string; negocio: string; telefono: string; ficha: FichaCrm; primerMensaje: string; actualizada: string; cita?: string };

export const hoyIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const sumar = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** n-ésimo día laborable desde hoy (0 = hoy si es laborable, si no el siguiente). */
function laborable(desde: string, n: number): string {
  let d = desde, k = 0;
  for (let i = 0; i < 40; i++, d = sumar(d, 1)) { const w = new Date(`${d}T12:00:00Z`).getUTCDay(); if (w === 0 || w === 6) continue; if (k === n) return d; k++; }
  return d;
}

// [día laborable (0 = hoy), hora, nombre, servicio, estado]
const BASE: Record<string, [number, string, string, string, Cita["estado"]][]> = {
  veterinaria: [
    [0, "09:30", "Carmen Ortiz · Luna", "Consulta general", "completada"], [0, "10:15", "Javier Mora · Rex", "Vacuna polivalente", "completada"], [0, "12:00", "Elena Cruz · Nala", "Desparasitación", "confirmada"],
    [0, "17:00", "Sergio Blanco · Kira", "Limpieza dental", "confirmada"], [0, "18:30", "Marta Gil · Rocky", "Revisión anual", "pendiente"],
    [1, "10:00", "Pablo Ríos · Mía", "Desparasitación", "confirmada"], [1, "11:30", "Ana Soler · Bruno", "Microchip", "confirmada"], [1, "17:30", "Iván Lara · Coco", "Consulta general", "pendiente"],
    [2, "09:45", "Rosa Vega · Simba", "Analítica básica", "confirmada"], [2, "16:00", "Dani Prieto · Thor", "Vacuna antirrábica", "confirmada"],
    [3, "10:30", "Laura Pastor · Lola", "Peluquería canina", "confirmada"], [4, "12:00", "Hugo Marín · Max", "Consulta general", "pendiente"],
  ],
  clinica: [
    [0, "10:00", "Paula Martín", "Limpieza facial", "completada"], [0, "11:30", "Cristina Vera", "Radiofrecuencia facial", "completada"], [0, "13:00", "Beatriz León", "Valoración bótox", "confirmada"],
    [0, "17:30", "Marta López", "Valoración depilación láser", "confirmada"], [0, "19:00", "Irene Campos", "Peeling químico", "pendiente"],
    [1, "10:30", "Sara Gil", "Depilación láser", "confirmada"], [1, "12:00", "Lucía Fernández", "Ácido hialurónico", "confirmada"], [1, "18:00", "Noelia Ramos", "Limpieza facial", "pendiente"],
    [2, "11:00", "Alba Núñez", "Peeling químico", "confirmada"], [2, "17:00", "Carla Ibáñez", "Valoración", "confirmada"], [3, "10:00", "Eva Molina", "Radiofrecuencia facial", "confirmada"], [4, "13:00", "Rocío Haro", "Depilación láser", "pendiente"],
  ],
  inmobiliaria: [
    [0, "10:00", "Raúl Pérez · ático Chamberí", "Visita", "completada"], [0, "12:00", "Familia Duarte · piso Tetuán", "Visita", "completada"], [0, "16:30", "Isabel Soto · calle Sol", "Visita", "confirmada"],
    [0, "18:00", "Óscar Medina · estudio Malasaña", "Visita", "pendiente"], [1, "10:30", "Ana Ruiz · estudio Malasaña", "Visita", "confirmada"], [1, "12:00", "Tomás Gallego · piso Tetuán", "Firma de reserva", "confirmada"],
    [1, "17:00", "Pilar Sanz · calle Sol", "Visita", "pendiente"], [2, "11:00", "Jorge Paredes · ático Chamberí", "Visita", "confirmada"], [2, "18:00", "Nuria Calvo · calle Sol", "Visita", "confirmada"], [3, "10:00", "Víctor Rey · piso Tetuán", "Visita", "pendiente"],
  ],
  taller: [
    [0, "09:30", "Elena Vidal", "Recogida de portátil", "completada"], [0, "11:00", "Diego Herrera", "Revisión ThinkPad", "completada"], [0, "13:00", "Nuria Soto", "Entrega de móvil", "confirmada"],
    [0, "17:00", "Marcos Gil", "Presupuesto de placa", "confirmada"], [0, "18:30", "Sofía Prado", "Recogida de tablet", "pendiente"], [1, "10:00", "Álvaro Díaz", "Cambio de pantalla", "confirmada"],
    [1, "12:30", "Rita Campos", "Recuperación de datos", "confirmada"], [1, "17:30", "Hugo Santos", "Entrega de portátil", "pendiente"], [2, "10:30", "Clara Ríos", "Cambio de batería", "confirmada"], [3, "11:00", "Pedro Luna", "Limpieza y pasta térmica", "pendiente"],
  ],
};

export function citasBase(negocio: string): Cita[] {
  const hoy = hoyIso();
  return (BASE[negocio] ?? BASE.taller).map(([d, hora, nombre, servicio, estado], i) => ({ id: `base-${negocio}-${i}`, negocio, fecha: laborable(hoy, d), hora, nombre, servicio, estado, origen: "base" as const }));
}

type Valor = {
  citas: (negocio: string) => Cita[];
  leads: (negocio: string) => Lead[];
  guardarCita: (c: Cita) => void;
  guardarLead: (l: Lead) => void;
  reiniciar: (negocio: string) => void;
};
const Ctx = createContext<Valor>({ citas: () => [], leads: () => [], guardarCita: () => {}, guardarLead: () => {}, reiniciar: () => {} });
const CLAVE = "kelatos-demo-agenda-v1";
type Guardado = { citas: Cita[]; leads: Lead[] };

export function AgendaDemoProvider({ children }: { children: React.ReactNode }) {
  const [datos, setDatos] = useState<Guardado>({ citas: [], leads: [] });
  useEffect(() => {
    try { const g = window.localStorage.getItem(CLAVE); // eslint-disable-next-line react-hooks/set-state-in-effect
      if (g) setDatos(JSON.parse(g) as Guardado); } catch { /* sin almacenamiento */ }
    const alCambiar = (e: StorageEvent) => { if (e.key === CLAVE && e.newValue) { try { setDatos(JSON.parse(e.newValue) as Guardado); } catch { /* ignorar */ } } };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, []);
  const guardar = useCallback((f: (d: Guardado) => Guardado) => {
    setDatos((d) => { const n = f(d); try { window.localStorage.setItem(CLAVE, JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  }, []);
  const valor = useMemo<Valor>(() => ({
    citas: (negocio) => {
      const mias = datos.citas.filter((c) => c.negocio === negocio);
      return [...citasBase(negocio).filter((b) => !mias.some((m) => m.id === b.id)), ...mias]; // lo guardado pisa a la cita base con el mismo id
    },
    leads: (negocio) => datos.leads.filter((l) => l.negocio === negocio).sort((a, b) => (a.actualizada < b.actualizada ? 1 : -1)),
    guardarCita: (c) => guardar((d) => ({ ...d, citas: [...d.citas.filter((x) => x.id !== c.id), c] })),
    guardarLead: (l) => guardar((d) => ({ ...d, leads: [...d.leads.filter((x) => x.id !== l.id), l] })),
    reiniciar: (negocio) => guardar((d) => ({ citas: d.citas.filter((c) => c.negocio !== negocio), leads: d.leads.filter((l) => l.negocio !== negocio) })),
  }), [datos, guardar]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAgendaDemo = () => useContext(Ctx);

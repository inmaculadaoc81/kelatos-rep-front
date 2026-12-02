export type NivelCompatibilidad = "confirmada" | "usada" | "origen" | "equivalente" | "nombre" | "ia";

export interface EquipoCompatible {
  id: number;
  marca: string;
  modelo: string;
  origen: "ia" | "web" | "manual";
  estado: "sugerida" | "confirmada";
  seguridad: "alta" | "media" | "baja" | null;
  usuario: string | null;
}

export interface FichaCompatibilidad {
  referencia: string;
  analisis: { tipo: "modelo_concreto" | "generica" | "componente" | "insuficiente"; nota: string; conWeb: boolean; fecha: string } | null;
  pendiente: boolean;
  error: string | null;
  equipos: EquipoCompatible[];
  usadas: { equipo: string; veces: number }[];
  equipoOrigen: string;
}

export interface ResultadoCompatibilidad {
  referencia: string;
  nivel: NivelCompatibilidad;
  seguridad: "alta" | "media" | "baja" | null;
  equipos: string[];
}

export const NIVELES: Record<NivelCompatibilidad, { etiqueta: string; clase: string }> = {
  confirmada: { etiqueta: "Confirmada", clase: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  usada: { etiqueta: "Usada en reparación", clase: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  origen: { etiqueta: "Equipo de origen", clase: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  equivalente: { etiqueta: "Por equivalencia de modelo", clase: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  nombre: { etiqueta: "Lo dice el nombre", clase: "bg-muted text-foreground" },
  ia: { etiqueta: "Sugerida por IA · sin verificar", clase: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
};

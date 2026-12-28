"use client";

import { createContext, useContext } from "react";

/** Quién está usando el panel: un administrador (ve y gestiona todo) o un agente (solo lo suyo). Lo decide el servidor en el layout. */
export interface ContextoComercial {
  admin: boolean;
  email: string;
  nombre: string;
  /** setter = llama en frío; seller = cierra lo que le pasa el setter. El administrador ve todo. */
  rol: "setter" | "seller";
}

const Ctx = createContext<ContextoComercial>({ admin: false, email: "", nombre: "", rol: "setter" });

export function ComercialProvider({ valor, children }: { valor: ContextoComercial; children: React.ReactNode }) {
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useComercial = () => useContext(Ctx);

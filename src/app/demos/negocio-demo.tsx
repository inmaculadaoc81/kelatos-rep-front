"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { NEGOCIOS, NEGOCIO_POR_DEFECTO, negocioPorClave, type Negocio } from "./datos";

const CLAVE = "kelatos-demo-negocio";
type Valor = { negocio: Negocio; elegir: (clave: string) => void };
const Ctx = createContext<Valor>({ negocio: negocioPorClave(NEGOCIO_POR_DEFECTO), elegir: () => {} });

/** Negocio ficticio activo en las demos (se recuerda en el navegador). Todo el módulo lo lee de aquí. */
export function NegocioDemoProvider({ children }: { children: React.ReactNode }) {
  const [clave, setClave] = useState(NEGOCIO_POR_DEFECTO);
  useEffect(() => {
    const g = typeof window !== "undefined" ? window.localStorage.getItem(CLAVE) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (g && NEGOCIOS.some((n) => n.clave === g)) setClave(g);
  }, []);
  const elegir = (c: string) => { setClave(c); try { window.localStorage.setItem(CLAVE, c); } catch { /* sin almacenamiento */ } };
  return <Ctx.Provider value={{ negocio: negocioPorClave(clave), elegir }}>{children}</Ctx.Provider>;
}

export const useNegocioDemo = () => useContext(Ctx);

export function SelectorNegocioDemo() {
  const { negocio, elegir } = useNegocioDemo();
  return (
    <label className="ml-auto flex items-center gap-2 text-xs text-primary-foreground/80">
      <span className="hidden sm:inline">Negocio de la demo</span>
      <select aria-label="Negocio de la demo" value={negocio.clave} onChange={(e) => elegir(e.target.value)}
        className="h-8 rounded-md border border-white/30 bg-white/10 px-2 text-xs text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-white/50">
        {NEGOCIOS.map((n) => <option key={n.clave} value={n.clave} className="text-black">{n.nombre} · {n.sector}</option>)}
      </select>
    </label>
  );
}

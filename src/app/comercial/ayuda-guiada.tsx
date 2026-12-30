"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft2, ArrowRight2, CloseCircle, MessageQuestion } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { tourDe, type PasoTour } from "./ayuda-tours";

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };

/** Localiza en pantalla la parte a la que apunta un paso. Devuelve null si ahora no está (el paso se muestra centrado). */
function buscar(p: PasoTour): HTMLElement | null {
  let raiz: ParentNode = document;
  if (p.en === "lateral") raiz = document.querySelector("[data-sidebar='sidebar']") || document.querySelector("aside") || document;
  else if (p.en === "cabecera") raiz = document.querySelector("header") || document;
  const fuera = (el: Element) => !!el.closest("[data-ayuda-guiada]");
  if (p.sel && !p.txt) {
    for (const el of Array.from(raiz.querySelectorAll<HTMLElement>(p.sel))) if (visible(el) && !fuera(el)) return el;
    return null;
  }
  const q = norm(p.txt || "");
  const candidatos = p.sel ? p.sel : "a,button,label,h1,h2,h3,h4,th,[role=tab],p,span,li,input,textarea,select";
  for (const el of Array.from(raiz.querySelectorAll<HTMLElement>(candidatos))) {
    if (fuera(el) || !visible(el)) continue;
    const t = norm(el.textContent || "") + " " + norm((el as HTMLInputElement).placeholder || "");
    if (!t.includes(q) || (el.textContent || "").length > 160 + q.length * 2) continue;
    if (el.tagName === "SPAN" || el.tagName === "P" || el.tagName === "LI") return (el.closest("button,a") as HTMLElement | null) || el;
    return el;
  }
  return null;
}

const ANCHO = 360;

function Recorrido({ onCerrar }: { onCerrar: () => void }) {
  const ruta = usePathname();
  const tour = useMemo(() => tourDe(ruta), [ruta]);
  // Paso 0 = presentación de la vista; luego cada parte.
  const pasos: (PasoTour | null)[] = useMemo(() => (tour ? [null, ...tour.pasos] : []), [tour]);
  const [i, setI] = useState(0);
  const [caja, setCaja] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const paso = pasos[i] ?? null;
  const total = pasos.length;

  const medir = useCallback(() => {
    if (!paso) { setCaja(null); return; }
    const el = buscar(paso);
    if (!el) { setCaja(null); return; }
    const r = el.getBoundingClientRect();
    setCaja({ x: r.left, y: r.top, w: r.width, h: r.height });
  }, [paso]);

  useLayoutEffect(() => {
    if (!paso) { setCaja(null); return; }
    const el = buscar(paso);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    }
    medir();
    const t = setTimeout(medir, 250);
    return () => clearTimeout(t);
  }, [paso, medir]);

  useEffect(() => {
    const f = () => medir();
    window.addEventListener("resize", f); window.addEventListener("scroll", f, true);
    return () => { window.removeEventListener("resize", f); window.removeEventListener("scroll", f, true); };
  }, [medir]);

  const sig = useCallback(() => setI((n) => (n + 1 < total ? n + 1 : n)), [total]);
  const ant = useCallback(() => setI((n) => Math.max(0, n - 1)), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); if (i + 1 >= total) onCerrar(); else sig(); }
      else if (e.key === "ArrowLeft") ant();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar, sig, ant, i, total]);

  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const ancho = Math.min(ANCHO, vw - 24);
  let estilo: React.CSSProperties;
  if (caja) {
    const bajo = caja.y + caja.h + 14;
    const cabeAbajo = bajo + 190 < vh;
    const arriba = Math.max(12, caja.y - 14 - 190);
    let left = caja.x + caja.w / 2 - ancho / 2;
    // En el menú lateral la tarjeta va a la derecha del elemento.
    if (caja.x + caja.w < 300 && caja.w < 300) { left = caja.x + caja.w + 16; estilo = { left: Math.min(left, vw - ancho - 12), top: Math.max(12, Math.min(caja.y - 10, vh - 230)), width: ancho }; }
    else estilo = { left: Math.max(12, Math.min(left, vw - ancho - 12)), top: cabeAbajo ? bajo : arriba, width: ancho };
  } else estilo = { left: Math.max(12, (vw - ancho) / 2), top: Math.max(12, vh / 2 - 130), width: ancho };

  if (!tour) {
    return createPortal(
      <div data-ayuda-guiada className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50" onClick={onCerrar}>
        <div className="max-w-sm rounded-xl bg-popover p-5 text-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <p className="mb-3">Esta vista todavía no tiene ayuda guiada.</p>
          <Button size="sm" onClick={onCerrar}>Cerrar</Button>
        </div>
      </div>, document.body);
  }

  const ultimo = i + 1 >= total;
  return createPortal(
    <div data-ayuda-guiada className="fixed inset-0 z-[80]" role="dialog" aria-label="Ayuda guiada">
      {/* Capa que recoge los clics: así un clic suelto no activa nada de la pantalla mientras la ayuda está abierta. */}
      <div className="absolute inset-0" />
      {caja ? (() => {
        const x = Math.max(0, caja.x - 5), y = Math.max(0, caja.y - 5), w = caja.w + 10, h = caja.h + 10;
        const sombra = "pointer-events-none absolute bg-slate-900/60";
        return (
          <>
            <div className={sombra} style={{ left: 0, top: 0, width: "100%", height: y }} />
            <div className={sombra} style={{ left: 0, top: y + h, width: "100%", bottom: 0 }} />
            <div className={sombra} style={{ left: 0, top: y, width: x, height: h }} />
            <div className={sombra} style={{ left: x + w, top: y, right: 0, height: h }} />
            <div className="pointer-events-none absolute rounded-lg ring-2 ring-sky-400" style={{ left: x, top: y, width: w, height: h }} />
          </>
        );
      })() : <div className="pointer-events-none absolute inset-0 bg-slate-900/60" />}
      <div className="absolute rounded-xl border bg-popover p-4 text-sm text-popover-foreground shadow-2xl" style={estilo}>
        <button type="button" onClick={onCerrar} aria-label="Salir de la ayuda" title="Salir de la ayuda (Esc)" className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><CloseCircle className="size-5" /></button>
        {paso ? (
          <>
            <p className="mb-1 pr-6 text-[11px] font-medium uppercase tracking-wide text-sky-600 dark:text-sky-400">{tour.titulo}</p>
            <h3 className="mb-1 pr-6 text-base font-semibold">{paso.titulo}</h3>
            <p className="text-muted-foreground">{paso.texto}</p>
            {!caja && paso.txt && <p className="mt-2 text-xs italic text-muted-foreground">(Esta parte no se ve ahora en pantalla.)</p>}
          </>
        ) : (
          <>
            <p className="mb-1 pr-6 text-[11px] font-medium uppercase tracking-wide text-sky-600 dark:text-sky-400">Ayuda de esta vista</p>
            <h3 className="mb-1 pr-6 text-base font-semibold">{tour.titulo}</h3>
            <p className="text-muted-foreground">{tour.resumen}</p>
            {total === 1 && <p className="mt-2 text-xs text-muted-foreground">Esta vista no tiene más partes que explicar.</p>}
          </>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">{pasos.map((_, k) => <span key={k} className={cn("size-1.5 rounded-full", k === i ? "bg-sky-500" : "bg-muted-foreground/30")} />)}</div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground" onClick={onCerrar}>Salir</Button>
            {i > 0 && <Button size="sm" variant="outline" className="h-8 gap-1" onClick={ant}><ArrowLeft2 className="size-3.5" />Anterior</Button>}
            {total > 1 && !ultimo && <Button size="sm" className="h-8 gap-1" onClick={sig}>{i === 0 ? "Empezar" : "Siguiente"}<ArrowRight2 className="size-3.5" /></Button>}
            {(ultimo || total <= 1) && <Button size="sm" className="h-8" onClick={onCerrar}>Terminar</Button>}
          </div>
        </div>
      </div>
    </div>, document.body);
}

/** Botón «Ayuda» de la cabecera: abre el recorrido de la vista actual; vuelve a pulsarlo (o Esc, o la X) para quitarlo. */
export function BotonAyuda() {
  const [activo, setActivo] = useState(false);
  const ruta = usePathname();
  useEffect(() => { setActivo(false); }, [ruta]); // al cambiar de vista, la ayuda se cierra sola
  return (
    <>
      <Button size="sm" variant={activo ? "default" : "secondary"} className="gap-1.5" onClick={() => setActivo((a) => !a)} aria-pressed={activo} title={activo ? "Quitar la ayuda" : "Explícame esta vista"}>
        <MessageQuestion className="size-4" /> {activo ? "Quitar ayuda" : "Ayuda"}
      </Button>
      {activo && <Recorrido onCerrar={() => setActivo(false)} />}
    </>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArrowDown2, Location } from "@/lib/icons";
import { cn } from "@/lib/utils";

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// ── Categorías de Google Business Profile (3.866) ────────────────────────────
let cacheCats: [string, string][] | null = null;
function useCategorias() {
  const [cats, setCats] = useState<[string, string][] | null>(cacheCats);
  useEffect(() => {
    if (cacheCats) return;
    fetch("/datos/categorias-gbp.json").then((r) => r.json()).then((d: [string, string][]) => { cacheCats = d; setCats(d); }).catch(() => {});
  }, []);
  return cats;
}

/** Casilla de texto libre con desplegable de las categorías de Google Maps. Escribe para filtrar; si no está la tuya, se queda lo que escribas. */
export function SelectorCategoria({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const cats = useCategorias();
  const [abierto, setAbierto] = useState(false);
  const idx = useMemo(() => (cats || []).map(([id, es]) => ({ id, es, n: norm(es) })), [cats]);
  const q = norm(value);
  const lista = useMemo(() => {
    if (!idx.length) return [];
    if (!q) return idx.slice().sort((a, b) => a.es.localeCompare(b.es, "es"));
    const empieza = idx.filter((c) => c.n.startsWith(q));
    const contiene = idx.filter((c) => !c.n.startsWith(q) && c.n.includes(q));
    return [...empieza, ...contiene].slice(0, 60);
  }, [idx, q]);
  return (
    <div className="relative">
      <Input value={value} onChange={(e) => { onChange(e.target.value); setAbierto(true); }} onFocus={() => setAbierto(true)} onBlur={() => setTimeout(() => setAbierto(false), 150)} placeholder={placeholder} autoComplete="off" className="pr-9" />
      <button type="button" tabIndex={-1} aria-label="Ver categorías" onMouseDown={(e) => { e.preventDefault(); setAbierto((a) => !a); }} className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent"><ArrowDown2 className={cn("size-4 transition", abierto && "rotate-180")} /></button>
      {abierto && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover p-1 text-sm shadow-lg">
          {!cats ? <p className="px-2 py-1.5 text-xs text-muted-foreground">Cargando categorías…</p>
            : lista.length === 0 ? <p className="px-2 py-1.5 text-xs text-muted-foreground">Ninguna categoría coincide. Se buscará con lo que has escrito.</p>
            : (
              <>
                <p className="px-2 pb-1 pt-0.5 text-[11px] text-muted-foreground">{q ? `${lista.length}${lista.length >= 60 ? "+" : ""} categorías de Google Maps` : `${lista.length} categorías de Google Maps (por orden alfabético; escribe para filtrar)`}</p>
                {lista.map((c) => (
                  <button key={c.id} type="button" onMouseDown={(e) => { e.preventDefault(); onChange(c.es); setAbierto(false); }} className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-accent">{c.es}</button>
                ))}
              </>
            )}
        </div>
      )}
    </div>
  );
}

// ── Códigos postales de España (Comunidad de Madrid primero) ─────────────────
interface Provincia { n: string; cps: [string, string][] }
interface Comunidad { n: string; p: Provincia[] }
let cacheCps: Comunidad[] | null = null;

/** Botón + ventana para elegir un código postal. Devuelve «28001, Madrid, España» (código, provincia, país). */
export function BotonCodigoPostal({ onElegir }: { onElegir: (zona: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<Comunidad[] | null>(cacheCps);
  const [ccaa, setCcaa] = useState(0);
  const [prov, setProv] = useState<string>("");
  const [texto, setTexto] = useState("");
  const ref = useRef(false);
  useEffect(() => {
    if (!abierto || cacheCps || ref.current) return;
    ref.current = true;
    fetch("/datos/codigos-postales-es.json").then((r) => r.json()).then((d: Comunidad[]) => { cacheCps = d; setDatos(d); }).catch(() => { ref.current = false; });
  }, [abierto]);
  const comunidad = datos?.[ccaa];
  const provincias = comunidad?.p || [];
  const filas = useMemo(() => {
    const q = norm(texto);
    const prs = prov ? provincias.filter((p) => p.n === prov) : provincias;
    const out: { cp: string; lugares: string; prov: string }[] = [];
    for (const p of prs) for (const [cp, lug] of p.cps) if (!q || cp.startsWith(q) || norm(lug).includes(q)) out.push({ cp, lugares: lug, prov: p.n });
    return out;
  }, [provincias, prov, texto]);
  const sel = "h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm";
  return (
    <>
      <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setAbierto(true)}><Location className="size-3.5" /> Códigos postales</Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="overflow-x-hidden sm:max-w-2xl">
          <DialogTitle>Elegir código postal</DialogTitle>
          <DialogDescription>Empieza por la Comunidad de Madrid. Elige una y se rellena «Ciudad o zona».</DialogDescription>
          {!datos ? <p className="text-sm text-muted-foreground">Cargando códigos postales…</p> : (
            <div className="min-w-0 space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <select className={sel} value={ccaa} onChange={(e) => { setCcaa(Number(e.target.value)); setProv(""); }}>{datos.map((c, i) => <option key={c.n} value={i}>{c.n}</option>)}</select>
                <select className={sel} value={prov} onChange={(e) => setProv(e.target.value)}><option value="">Todas las provincias</option>{provincias.map((p) => <option key={p.n} value={p.n}>{p.n}</option>)}</select>
              </div>
              <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Filtrar: 28001 o nombre del barrio/municipio" autoFocus />
              <div className="max-h-[50vh] overflow-y-auto overflow-x-hidden rounded-lg border">
                {filas.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Ningún código coincide.</p> : filas.slice(0, 400).map((f) => (
                  <button key={f.cp + f.lugares} type="button" onClick={() => { onElegir(`${f.cp}, ${f.prov}, España`); setAbierto(false); }} className={cn("flex w-full items-center gap-3 border-b px-3 py-1.5 text-left text-sm last:border-0 hover:bg-accent")}>
                    <span className="w-14 shrink-0 font-mono font-medium">{f.cp}</span><span className="truncate text-muted-foreground">{f.lugares}</span>
                  </button>
                ))}
                {filas.length > 400 && <p className="p-2 text-center text-xs text-muted-foreground">Mostrando 400 de {filas.length}: filtra para ver el resto.</p>}
              </div>
              <p className="text-xs text-muted-foreground">{filas.length} códigos postales.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

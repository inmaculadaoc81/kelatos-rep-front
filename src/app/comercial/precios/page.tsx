"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial } from "@/lib/comercial";
import {
  AUTOMATIZACIONES, CATEGORIAS_CATALOGO, PACKS_SECTOR, porNumero,
  type Automatizacion, type PackNivel,
} from "@/lib/catalogo-n8nlabs";
import { cn } from "@/lib/utils";

interface Linea { n: number; nombre: string; descripcion: string; precio: number; mant: number | null }

const eur = (n: number) => `${n.toLocaleString("es-ES", { maximumFractionDigits: 2 })} €`;
const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const aLinea = (a: Automatizacion): Linea => ({ n: a.n, nombre: a.nombre, descripcion: a.descripcion, precio: a.precio, mant: a.mant });

/** Catálogo de n8nlabs + creador de presupuestos en PDF (con IA local para los textos). */
export default function PreciosPage() {
  return <Suspense fallback={null}><Presupuestos /></Suspense>;
}

function Presupuestos() {
  const q = useSearchParams();
  const contactoId = Number(q.get("contacto")) || null;
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<string>("Todas");
  const [vista, setVista] = useState<"catalogo" | "packs">("catalogo");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [pack, setPack] = useState("");
  const [descuento, setDescuento] = useState("0");

  const [cliente, setCliente] = useState(q.get("empresa") ?? "");
  const [contacto, setContacto] = useState(q.get("nombre") ?? "");
  const [email, setEmail] = useState(q.get("email") ?? "");
  const [sector, setSector] = useState(q.get("sector") ?? "");
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<"completo" | "resumido">("completo");
  const [diasPrueba, setDiasPrueba] = useState("10");
  const [entrega, setEntrega] = useState("7–14 días");
  const [garantia, setGarantia] = useState("12");
  const [mesesGratis, setMesesGratis] = useState("1");
  const [pagoInicial, setPagoInicial] = useState("50");
  const [validez, setValidez] = useState("15");
  const [contexto, setContexto] = useState("");
  const [usarIA, setUsarIA] = useState(true);
  const [gantt, setGantt] = useState(false);
  const [creando, setCreando] = useState(false);

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return AUTOMATIZACIONES.filter((a) => (categoria === "Todas" || a.categoria === categoria) && (!q || sinTildes(`${a.nombre} ${a.descripcion} ${a.categoria} ${a.n}`).includes(q)));
  }, [busca, categoria]);

  const bruto = lineas.reduce((s, l) => s + l.precio, 0);
  const pct = Math.min(50, Math.max(0, Number(descuento.replace(",", ".")) || 0));
  const total = Math.round(bruto * (100 - pct)) / 100;
  const mant = lineas.reduce((s, l) => s + (l.mant || 0), 0);
  const estaEn = (n: number) => lineas.some((l) => l.n === n);

  function alternar(a: Automatizacion) {
    setLineas((ls) => (ls.some((l) => l.n === a.n) ? ls.filter((l) => l.n !== a.n) : [...ls, aLinea(a)]));
  }
  function aplicarPack(sector: string, p: PackNivel) {
    const ls = p.ids.map(porNumero).filter((a): a is Automatizacion => !!a).map(aLinea);
    const suma = ls.reduce((s, l) => s + l.precio, 0);
    setLineas(ls);
    setPack(`Pack ${sector} · ${p.nivel}`);
    setDescuento(suma > 0 && p.precio < suma ? String(Math.round((1 - p.precio / suma) * 1000) / 10) : "0");
    setSector((s) => s || sector);
    toast.success(`Pack aplicado: ${ls.length} automatizaciones`);
  }
  function editar(n: number, campo: "precio" | "mant", valor: string) {
    const v = valor.trim() === "" ? null : Number(valor.replace(",", "."));
    setLineas((ls) => ls.map((l) => (l.n === n ? { ...l, [campo]: campo === "precio" ? (v ?? 0) : v } : l)));
  }

  async function crear() {
    if (!cliente.trim()) return toast.error("Escribe el nombre de la empresa");
    if (lineas.length === 0) return toast.error("Elige al menos una automatización");
    setCreando(true);
    try {
      const r = await apiComercial<{ ok: boolean; nombre: string; total: number; ia: boolean; pdf: string }>("presupuesto", {
        metodo: "POST",
        cuerpo: {
          cliente, contacto, email, sector, titulo, tipo, pack, lineas,
          descuentoPct: pct, diasPrueba: Number(diasPrueba), entrega, garantiaMeses: Number(garantia),
          mesesGratis: Number(mesesGratis), pagoInicialPct: Number(pagoInicial), validezDias: Number(validez),
          contexto, usarIA, gantt, contactoId,
        },
      });
      const bin = atob(r.pdf);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url; a.download = r.nombre; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(r.ia ? "Presupuesto creado (textos redactados con IA)" : "Presupuesto creado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el presupuesto");
    } finally {
      setCreando(false);
    }
  }

  const campo = (etiqueta: string, valor: string, set: (v: string) => void, extra?: { placeholder?: string; tipo?: string }) => (
    <div className="space-y-1">
      <Label className="text-xs">{etiqueta}</Label>
      <Input value={valor} onChange={(e) => set(e.target.value)} placeholder={extra?.placeholder} type={extra?.tipo} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Catálogo y presupuestos</h1>
        <p className="text-sm text-muted-foreground">
          146 automatizaciones y 13 packs por sector (euros, sin IVA). Elige lo que encaja, rellena los datos del cliente y crea el PDF con el diseño de n8nlabs.
        </p>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_26rem]">
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border p-0.5" role="group" aria-label="Vista">
              {([["catalogo", "Automatizaciones"], ["packs", "Packs por sector"]] as const).map(([k, t]) => (
                <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)} className={cn("rounded px-3 py-1 text-sm", vista === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{t}</button>
              ))}
            </div>
            {vista === "catalogo" && <Input className="max-w-xs" placeholder="Buscar (ej. WhatsApp, citas, factura…)" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar automatización" />}
          </div>

          {vista === "catalogo" ? (
            <>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categoría">
                {["Todas", ...CATEGORIAS_CATALOGO].map((c) => (
                  <button key={c} type="button" aria-pressed={categoria === c} onClick={() => setCategoria(c)} className={cn("rounded-full border px-2.5 py-0.5 text-xs", categoria === c ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{c}</button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{visibles.length} resultado(s)</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {visibles.map((a) => {
                  const marcado = estaEn(a.n);
                  return (
                    <li key={a.n} className={cn("flex min-w-0 flex-col gap-1.5 rounded-xl border bg-card p-3 shadow-sm", marcado && "border-primary ring-1 ring-primary")}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold break-words"><span className="pr-1 font-normal text-muted-foreground">{a.n}</span>{a.nombre}</h2>
                          <Badge variant="secondary" className="mt-0.5">{a.categoria}</Badge>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-base font-semibold">{eur(a.precio)}</div>
                          <div className="text-xs text-muted-foreground">{a.mant ? `${eur(a.mant)}/mes` : "sin mant."}</div>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">{a.descripcion}</p>
                      <Button size="sm" variant={marcado ? "secondary" : "outline"} className="mt-auto w-fit" onClick={() => alternar(a)}>{marcado ? "Quitar del presupuesto" : "Añadir al presupuesto"}</Button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {PACKS_SECTOR.map((p) => (
                <li key={p.sector} className="space-y-2 rounded-xl border bg-card p-3 shadow-sm">
                  <div><h2 className="text-sm font-semibold">{p.sector}</h2><p className="text-xs text-muted-foreground">{p.descripcion}</p></div>
                  {[p.esencial, p.completo].map((n) => (
                    <div key={n.nivel} className="rounded-lg bg-muted/50 p-2.5 text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{n.nivel} <span className="text-xs font-normal text-muted-foreground">· {n.ids.length} automatizaciones</span></span>
                        <span className="font-semibold">{eur(n.precio)}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">Por separado {eur(n.separado)} · mantenimiento {eur(n.mant)}/mes</div>
                      {n.vista && <p className="pt-1 text-xs text-muted-foreground">{n.vista}</p>}
                      <Button size="sm" variant="outline" className="mt-1.5" onClick={() => aplicarPack(p.sector, n)}>Usar en el presupuesto</Button>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-3 xl:sticky xl:top-20" aria-label="Crear presupuesto">
          <section className="space-y-3 rounded-xl border bg-card p-3.5 shadow-sm">
            <h2 className="text-sm font-semibold">Crear presupuesto{contactoId ? " · desde la ficha del contacto" : ""}</h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">{campo("Empresa del cliente *", cliente, setCliente)}</div>
              {campo("Persona de contacto", contacto, setContacto)}
              {campo("Email", email, setEmail, { tipo: "email" })}
              {campo("Sector", sector, setSector, { placeholder: "Clínica dental…" })}
              {campo("Título (opcional)", titulo, setTitulo)}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Qué incluye ({lineas.length}){pack ? ` · ${pack}` : ""}</Label>
              {lineas.length === 0 ? (
                <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">Añade automatizaciones desde la lista o aplica un pack.</p>
              ) : (
                <ul className="max-h-64 space-y-1 overflow-y-auto">
                  {lineas.map((l) => (
                    <li key={l.n} className="flex items-center gap-1.5 text-xs">
                      <span className="min-w-0 flex-1 truncate" title={l.nombre}>{l.nombre}</span>
                      <Input className="h-7 w-20 px-1.5 text-right" inputMode="decimal" defaultValue={String(l.precio)} onBlur={(e) => editar(l.n, "precio", e.target.value)} aria-label={`Precio de ${l.nombre}`} />
                      <Input className="h-7 w-14 px-1.5 text-right" inputMode="decimal" placeholder="mant." defaultValue={l.mant == null ? "" : String(l.mant)} onBlur={(e) => editar(l.n, "mant", e.target.value)} aria-label={`Mantenimiento de ${l.nombre}`} />
                      <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => setLineas((ls) => ls.filter((x) => x.n !== l.n))} aria-label={`Quitar ${l.nombre}`}>✕</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-2 items-end gap-2">
                {campo("Descuento %", descuento, setDescuento)}
                <div className="space-y-0.5 text-right text-sm">
                  <div className="text-xs text-muted-foreground">Mant. {eur(mant)}/mes</div>
                  <div className="text-base font-semibold">Total {eur(total)}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {campo("Días de prueba", diasPrueba, setDiasPrueba)}
              {campo("Entrega", entrega, setEntrega)}
              {campo("Garantía (meses)", garantia, setGarantia)}
              {campo("Mant. gratis (meses)", mesesGratis, setMesesGratis)}
              {campo("Pago inicial %", pagoInicial, setPagoInicial)}
              {campo("Validez (días)", validez, setValidez)}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Qué necesita el cliente (la IA lo usa para redactar)</Label>
              <Textarea rows={3} value={contexto} onChange={(e) => setContexto(e.target.value)} placeholder="Ej. Pierde citas por no contestar al WhatsApp fuera de horario…" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex w-fit rounded-md border p-0.5" role="group" aria-label="Tipo de documento">
                {([["completo", "Completo"], ["resumido", "Resumido"]] as const).map(([k, t]) => (
                  <button key={k} type="button" aria-pressed={tipo === k} onClick={() => setTipo(k)} className={cn("rounded px-2.5 py-0.5 text-xs", tipo === k ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{t}</button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs"><Switch checked={usarIA} onCheckedChange={setUsarIA} /> Redactar con IA local</label>
              <label className="flex items-center gap-2 text-xs"><Switch checked={gantt} onCheckedChange={setGantt} /> Añadir plazos (Gantt)</label>
            </div>
            <p className="text-xs text-muted-foreground">Resumido: menos texto, solo lo esencial, para que el cliente no se maree.</p>

            <Button className="w-full" onClick={crear} disabled={creando}>{creando ? "Creando PDF… (hasta 30 s)" : "Crear presupuesto en PDF"}</Button>
          </section>
        </aside>
      </div>
    </div>
  );
}

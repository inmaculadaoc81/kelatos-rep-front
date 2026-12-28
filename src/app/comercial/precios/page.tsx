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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiComercial } from "@/lib/comercial";
import { useComercial } from "../contexto";
import {
  AUTOMATIZACIONES, CATEGORIAS_CATALOGO, PACKS_SECTOR, porNumero,
  type Automatizacion, type PackNivel,
} from "@/lib/catalogo-n8nlabs";
import { cn } from "@/lib/utils";

interface Linea { n: number; nombre: string; descripcion: string; categoria: string; precio: number; mant: number | null }

const eur = (n: number) => `${n.toLocaleString("es-ES", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: true })} €`;
const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const aLinea = (a: Automatizacion): Linea => ({ n: a.n, nombre: a.nombre, descripcion: a.descripcion, categoria: a.categoria, precio: a.precio, mant: a.mant });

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
  const [entrega, setEntrega] = useState("");
  const [garantia, setGarantia] = useState("12");
  const [mesesGratis, setMesesGratis] = useState("1");
  const [pagoInicial, setPagoInicial] = useState("50");
  const [validez, setValidez] = useState("15");
  const [contexto, setContexto] = useState("");
  const [usarIA, setUsarIA] = useState(true);
  const [gantt, setGantt] = useState(false);
  const [creando, setCreando] = useState(false);
  const { nombre: agenteNombre } = useComercial();
  // Presupuesto recién creado desde la ficha de un contacto: se puede enviar por correo con el PDF adjunto.
  const [listo, setListo] = useState<{ pdf: string; nombre: string; total: number } | null>(null);
  const [envPara, setEnvPara] = useState("");
  const [envAsunto, setEnvAsunto] = useState("");
  const [envTexto, setEnvTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);
  const [modal, setModal] = useState(!!q.get("contacto"));
  const [orden, setOrden] = useState("n");

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    const l = AUTOMATIZACIONES.filter((a) => (categoria === "Todas" || a.categoria === categoria) && (!q || sinTildes(`${a.nombre} ${a.descripcion} ${a.categoria} ${a.n}`).includes(q)));
    return orden === "menor" ? [...l].sort((x, y) => x.precio - y.precio) : orden === "mayor" ? [...l].sort((x, y) => y.precio - x.precio) : l;
  }, [busca, categoria, orden]);

  /** En qué packs entra cada automatización (para enseñarlo en la tarjeta). */
  const enPacks = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const p of PACKS_SECTOR) for (const n of [p.esencial, p.completo]) for (const id of n.ids) {
      const arr = m.get(id) ?? [];
      const et = `${p.sector} · ${n.nivel}`;
      if (!arr.includes(et)) arr.push(et);
      m.set(id, arr);
    }
    return m;
  }, []);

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
      const ini = await apiComercial<{ id: string }>("presupuesto/iniciar", {
        metodo: "POST",
        cuerpo: {
          cliente, contacto, email, sector, titulo, tipo, pack, lineas,
          descuentoPct: pct, diasPrueba: Number(diasPrueba), entrega, garantiaMeses: Number(garantia),
          mesesGratis: Number(mesesGratis), pagoInicialPct: Number(pagoInicial), validezDias: Number(validez),
          contexto, usarIA, gantt, contactoId,
        },
      });
      type Estado = { estado: "trabajando" | "listo" | "error"; error?: string; nombre: string; total: number; ia: boolean; pdf: string };
      let r: Estado | null = null;
      for (let i = 0; i < 120 && !r; i++) {
        await new Promise((x) => setTimeout(x, 3000));
        const e = await apiComercial<Estado>(`presupuesto/estado/${ini.id}`);
        if (e.estado === "error") throw new Error(e.error || "No se pudo crear el presupuesto");
        if (e.estado === "listo") r = e;
      }
      if (!r) throw new Error("Tarda demasiado. Inténtalo otra vez, o sin IA.");
      const bin = atob(r.pdf);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url; a.download = r.nombre; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(r.ia ? "Presupuesto creado (textos redactados con IA)" : "Presupuesto creado");
      if (contactoId) {
        const hola = contacto.trim() ? `Hola ${contacto.trim()}:` : "Hola:";
        setEnvPara(email.trim()); setEnvAsunto(`Presupuesto de automatización — ${cliente.trim()}`); setEnvError(null);
        setEnvTexto(`${hola}\n\nTal y como hablamos, le adjunto el presupuesto de automatización para ${cliente.trim()}. Incluye lo que automatizamos, los plazos y las condiciones, con ${diasPrueba} días de prueba para que lo vea funcionando antes de decidir.\n\nSi tiene cualquier duda, o quiere que lo repasemos juntos en una llamada o reunión de 30 minutos, respóndame a este correo.\n\nUn saludo,\n${agenteNombre}`);
        setListo({ pdf: r.pdf, nombre: r.nombre, total: r.total });
        setModal(false);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el presupuesto");
    } finally {
      setCreando(false);
    }
  }

  async function enviarAlCliente() {
    if (!listo || !contactoId) return;
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(envPara.trim())) return setEnvError("Escribe el correo del cliente (una sola dirección)");
    if (!envAsunto.trim() || !envTexto.trim()) return setEnvError("Faltan el asunto o el mensaje");
    setEnviando(true); setEnvError(null);
    try {
      const d = await apiComercial<{ aviso: string | null }>(`contactos/${contactoId}/correo`, {
        metodo: "POST",
        cuerpo: { para: envPara.trim(), asunto: envAsunto, texto: envTexto, adjunto: { nombre: listo.nombre, base64: listo.pdf } },
      });
      if (d.aviso) toast.warning(d.aviso, { duration: 10000 });
      else toast.success("Presupuesto enviado. El contacto pasa a «propuesta» y a los 3 días sin respuesta te lo recordaremos en Avisos.", { duration: 8000 });
      setListo(null);
    } catch (e) {
      setEnvError(e instanceof Error ? e.message : "No se pudo enviar");
    } finally {
      setEnviando(false);
    }
  }

  const campo = (etiqueta: string, valor: string, set: (v: string) => void, extra?: { placeholder?: string; tipo?: string }) => (
    <div className="space-y-1">
      <Label className="text-xs">{etiqueta}</Label>
      <Input value={valor} onChange={(e) => set(e.target.value)} placeholder={extra?.placeholder} type={extra?.tipo} />
    </div>
  );

  const barra = (etiqueta: string, valor: string, set: (v: string) => void, min: number, max: number, paso: number, sufijo: string) => (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between"><Label className="text-xs">{etiqueta}</Label><span className="text-xs font-semibold tabular-nums">{valor || min}{sufijo}</span></div>
      <input type="range" min={min} max={max} step={paso} value={Number(valor) || 0} onChange={(e) => set(e.target.value)} aria-label={etiqueta} className="h-2 w-full cursor-pointer accent-primary" />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Catálogo y presupuestos</h1>
          <p className="text-sm text-muted-foreground">146 automatizaciones y 13 packs por sector (euros, sin IVA). Elige lo que encaja y crea el PDF del presupuesto.</p>
        </div>
        <Button onClick={() => setModal(true)} className="gap-2">
          Presupuesto{lineas.length > 0 ? ` · ${lineas.length} · ${eur(total)}` : ""}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={vista} onValueChange={(v) => v && setVista(v as "catalogo" | "packs")}>
          <SelectTrigger className="h-9 w-52" aria-label="Qué ver"><SelectValue>{(v: string) => (v === "packs" ? "Packs por sector (13)" : "Automatizaciones (146)")}</SelectValue></SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectItem value="catalogo">Automatizaciones (146)</SelectItem>
            <SelectItem value="packs">Packs por sector (13)</SelectItem>
          </SelectContent>
        </Select>
        {vista === "catalogo" && (
          <>
            <Input className="h-9 w-64" placeholder="Buscar: WhatsApp, citas, factura…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar automatización" />
            <Select value={categoria} onValueChange={(v) => v && setCategoria(v)}>
              <SelectTrigger className="h-9 w-56" aria-label="Categoría"><SelectValue>{(v: string) => (v === "Todas" ? "Todas las categorías" : v)}</SelectValue></SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value="Todas">Todas las categorías</SelectItem>
                {CATEGORIAS_CATALOGO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={orden} onValueChange={(v) => v && setOrden(v)}>
              <SelectTrigger className="h-9 w-44" aria-label="Ordenar"><SelectValue>{(v: string) => ({ n: "Orden del catálogo", menor: "Precio: menor a mayor", mayor: "Precio: mayor a menor" }[v] ?? v)}</SelectValue></SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value="n">Orden del catálogo</SelectItem>
                <SelectItem value="menor">Precio: menor a mayor</SelectItem>
                <SelectItem value="mayor">Precio: mayor a menor</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">{visibles.length} resultado(s)</span>
          </>
        )}
      </div>

      {vista === "catalogo" ? (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {visibles.map((a) => {
            const marcado = estaEn(a.n);
            const packs = enPacks.get(a.n) ?? [];
            return (
              <li key={a.n} className={cn("flex min-w-0 flex-col gap-2.5 rounded-xl border bg-card p-4 shadow-sm", marcado && "border-primary ring-1 ring-primary")}>
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">{a.n}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm leading-snug font-semibold break-words">{a.nombre}</h2>
                    <Badge variant="secondary" className="mt-1">{a.categoria}</Badge>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{a.descripcion}</p>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-2.5 text-sm">
                  <div><div className="text-xs text-muted-foreground">Implantación (pago único)</div><div className="text-lg font-semibold">{eur(a.precio)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Mantenimiento opcional</div><div className="text-lg font-semibold">{a.mant ? `${eur(a.mant)}/mes` : "—"}</div></div>
                </div>
                {packs.length > 0 && (
                  <p className="text-xs text-muted-foreground"><b className="font-medium text-foreground">Entra en {packs.length} pack(s):</b> {packs.slice(0, 3).join(", ")}{packs.length > 3 ? ` y ${packs.length - 3} más` : ""}</p>
                )}
                <Button size="sm" variant={marcado ? "secondary" : "outline"} className="mt-auto w-full" onClick={() => alternar(a)}>{marcado ? "Quitar del presupuesto" : "Añadir al presupuesto"}</Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {PACKS_SECTOR.map((p) => (
            <li key={p.sector} className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
              <div><h2 className="text-base font-semibold">{p.sector}</h2><p className="text-sm text-muted-foreground">{p.descripcion}</p></div>
              {[p.esencial, p.completo].map((n) => {
                const items = n.ids.map(porNumero).filter((a): a is Automatizacion => !!a);
                return (
                  <div key={n.nivel} className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{n.nivel} <span className="text-xs font-normal text-muted-foreground">· {items.length} automatizaciones</span></span>
                      <span className="text-lg font-semibold">{eur(n.precio)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">Por separado {eur(n.separado)} · <span className="font-medium text-primary">ahorras {eur(n.separado - n.precio)}</span> · mantenimiento {eur(n.mant)}/mes</div>
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Ver qué incluye</summary>
                      <ul className="mt-1 space-y-0.5">{items.map((a) => <li key={a.n} className="flex justify-between gap-2"><span>{a.n}. {a.nombre}</span><span className="shrink-0 text-muted-foreground">{eur(a.precio)}</span></li>)}</ul>
                    </details>
                    {n.vista && <p className="rounded-md bg-background p-2 text-xs text-muted-foreground"><b className="font-medium text-foreground">Panel:</b> {n.vista}</p>}
                    <Button size="sm" variant="outline" className="w-full" onClick={() => { aplicarPack(p.sector, n); setModal(true); }}>Usar en el presupuesto</Button>
                  </div>
                );
              })}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={modal} onOpenChange={setModal}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
          <DialogTitle>Crear presupuesto{contactoId ? " · desde la ficha del contacto" : ""}</DialogTitle>
          <DialogDescription>Rellena los datos del cliente y las condiciones. Se crea un PDF con el diseño de n8nlabs.</DialogDescription>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">1</span>Cliente</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">{campo("Empresa del cliente *", cliente, setCliente)}</div>
                {campo("Persona de contacto", contacto, setContacto)}
                {campo("Email", email, setEmail, { tipo: "email" })}
                {campo("Sector", sector, setSector, { placeholder: "Clínica dental…" })}
                {campo("Título (opcional)", titulo, setTitulo)}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Qué necesita el cliente (la IA lo usa para redactar)</Label>
                <Textarea rows={4} value={contexto} onChange={(e) => setContexto(e.target.value)} placeholder="Ej. Pierde citas por no contestar al WhatsApp fuera de horario…" />
              </div>
              <h3 className="flex items-center gap-2 pt-1 text-sm font-semibold"><span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">3</span>Condiciones</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                {barra("Días de prueba", diasPrueba, setDiasPrueba, 0, 30, 1, " d")}
                {barra("Garantía", garantia, setGarantia, 0, 36, 1, " meses")}
                {barra("Mant. gratis", mesesGratis, setMesesGratis, 0, 6, 1, " meses")}
                {barra("Pago inicial", pagoInicial, setPagoInicial, 0, 100, 5, " %")}
                {barra("Validez", validez, setValidez, 5, 60, 5, " días")}
                {campo("Entrega", entrega, setEntrega, { placeholder: "Automática: 7–18 días" })}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">2</span>Qué incluye ({lineas.length}){pack ? <Badge variant="secondary" className="font-normal">{pack}</Badge> : null}</h3>
              {lineas.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Todavía no hay nada. Cierra esta ventana y pulsa «Añadir al presupuesto» en las automatizaciones, o usa un pack.</p>
              ) : (
                <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  <li className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="flex-1">Automatización</span><span className="w-20 text-right">Precio</span><span className="w-14 text-right">Mant./mes</span><span className="w-4" /></li>
                  {lineas.map((l) => (
                    <li key={l.n} className="flex items-center gap-1.5 text-xs">
                      <span className="min-w-0 flex-1 truncate" title={l.nombre}>{l.nombre}</span>
                      <Input className="h-7 w-20 px-1.5 text-right" inputMode="decimal" defaultValue={String(l.precio)} onBlur={(e) => editar(l.n, "precio", e.target.value)} aria-label={`Precio de ${l.nombre}`} />
                      <Input className="h-7 w-14 px-1.5 text-right" inputMode="decimal" placeholder="—" defaultValue={l.mant == null ? "" : String(l.mant)} onBlur={(e) => editar(l.n, "mant", e.target.value)} aria-label={`Mantenimiento de ${l.nombre}`} />
                      <button type="button" className="w-4 text-muted-foreground hover:text-destructive" onClick={() => setLineas((ls) => ls.filter((x) => x.n !== l.n))} aria-label={`Quitar ${l.nombre}`}>✕</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-3 rounded-xl border bg-gradient-to-br from-primary/5 to-primary/10 p-4">
                {barra("Descuento", descuento, setDescuento, 0, 50, 0.5, " %")}
                <dl className="space-y-1 border-t pt-2 text-sm">
                  <div className="flex justify-between"><dt className="text-muted-foreground">Suma de automatizaciones</dt><dd>{eur(bruto)}</dd></div>
                  {pct > 0 && <div className="flex justify-between text-primary"><dt>Descuento {pct}%</dt><dd>−{eur(bruto - total)}</dd></div>}
                  <div className="flex items-baseline justify-between pt-1"><dt className="font-semibold">Total implantación</dt><dd className="text-2xl font-bold tabular-nums">{eur(total)}</dd></div>
                  <div className="flex justify-between text-xs text-muted-foreground"><dt>Sin IVA · pago único</dt><dd>Mantenimiento opcional {eur(mant)}/mes</dd></div>
                </dl>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span>Tipo de documento</span>
                  <Select value={tipo} onValueChange={(v) => v && setTipo(v as "completo" | "resumido")}>
                    <SelectTrigger className="h-8 w-44"><SelectValue>{(v: string) => (v === "resumido" ? "Resumido (menos texto)" : "Completo")}</SelectValue></SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectItem value="completo">Completo</SelectItem>
                      <SelectItem value="resumido">Resumido (menos texto)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center justify-between gap-2"><span>Redactar con IA local</span><Switch checked={usarIA} onCheckedChange={setUsarIA} /></label>
                <label className="flex items-center justify-between gap-2"><span>Añadir plazos (Gantt, opcional)</span><Switch checked={gantt} onCheckedChange={setGantt} /></label>
              </div>
              <Button size="lg" className="w-full text-base" onClick={crear} disabled={creando}>{creando ? "Creando PDF… (hasta 2–3 min con IA)" : "Crear presupuesto en PDF"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!listo} onOpenChange={(o) => { if (!o && !enviando) setListo(null); }}>
        <DialogContent className="max-h-[92vh] gap-3 overflow-y-auto sm:max-w-2xl">
          <DialogTitle>Presupuesto listo · enviar al cliente</DialogTitle>
          <DialogDescription>
            El PDF ya se ha descargado. Si lo envías desde aquí, sale adjunto con tu mensaje, queda anotado en la ficha y el contacto pasa a «propuesta».
            {listo ? ` Total: ${eur(listo.total)} sin IVA.` : ""}
          </DialogDescription>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs">Para</Label><Input value={envPara} onChange={(e) => setEnvPara(e.target.value)} placeholder="correo@cliente.com" type="email" /></div>
            <div className="space-y-1"><Label className="text-xs">Asunto</Label><Input value={envAsunto} onChange={(e) => setEnvAsunto(e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Mensaje</Label><Textarea value={envTexto} onChange={(e) => setEnvTexto(e.target.value)} rows={9} /></div>
            <p className="text-xs text-muted-foreground">Adjunto: {listo?.nombre}</p>
            {envError && <p className="text-sm text-destructive">{envError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setListo(null)} disabled={enviando}>Ahora no</Button>
              <Button onClick={() => void enviarAlCliente()} disabled={enviando}>{enviando ? "Enviando…" : "Enviar al cliente"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

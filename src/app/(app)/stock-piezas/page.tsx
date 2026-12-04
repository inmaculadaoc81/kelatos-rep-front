"use client";

import { useEffect, useMemo, useState } from "react";
import { Refresh2, SearchNormal1, Warning2, Add, Edit2, ScanBarcode, TickCircle } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { StockPieza } from "@/lib/stock-piezas";
import { imprimirEtiquetaPieza } from "@/lib/imprimir-etiqueta";
import { usePuedeCrearPiezas, usePuedeEditarPiezas } from "@/hooks/use-es-superadmin";
import { useConfirm } from "@/components/confirm-provider";
import { PiezaStockFormDialog } from "./pieza-stock-form-dialog";
import { ResumenStock } from "./resumen-stock";
import { PasarAStockDialog, CAT_RESERVADA, CAT_DEVOLUCION } from "./pasar-a-stock-dialog";
import { CompatibilidadDialog } from "./panel-compatibilidad";
import { ConsolidarDialog } from "./consolidar-dialog";
import { ReservarDialog } from "./reservar-dialog";
import { CompatibleConDialog } from "./compatible-con-dialog";
import { usePuedeCorregirCompatibilidad } from "@/hooks/use-es-superadmin";
import { BuscadorCompatibilidad, useBusquedaCompatibilidad } from "./buscador-compatibilidad";
import { NIVELES } from "@/lib/compatibilidad";

function euros(n: number): string {
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const sinAcentos = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

const PALABRAS_VACIAS = new Set(["de", "para", "con", "la", "el", "y", "compatible", "repuesto", "original", "dyson", "bateria", "reemplazo", "nuevo", "nueva"]);
function palabrasDe(p: StockPieza): Set<string> {
  return new Set(sinAcentos(p.nombreInternoProveedor || p.nombre || "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !PALABRAS_VACIAS.has(w)));
}

/** Piezas que parecen la misma (mismo tipo, mismo coste y nombres muy parecidos): solo una ayuda para detectarlas, la persona decide. */
function detectarRepetidas(piezas: StockPieza[]): Map<string, { refs: string[]; n: number }> {
  const aptas = piezas.filter((p) => p.stockDisponible >= 0 && p.categoria !== CAT_RESERVADA && p.categoria !== CAT_DEVOLUCION && p.costeInterno > 0);
  const palabras = aptas.map(palabrasDe);
  const padre = aptas.map((_, i) => i);
  const raiz = (i: number): number => (padre[i] === i ? i : (padre[i] = raiz(padre[i])));
  for (let i = 0; i < aptas.length; i++) {
    for (let j = i + 1; j < aptas.length; j++) {
      if (aptas[i].categoria !== aptas[j].categoria || Math.abs(aptas[i].costeInterno - aptas[j].costeInterno) > 0.01) continue;
      const a = palabras[i], b = palabras[j];
      if (a.size < 2 || b.size < 2) continue;
      let comunes = 0;
      a.forEach((w) => { if (b.has(w)) comunes++; });
      if (comunes / (a.size + b.size - comunes) >= 0.6) padre[raiz(i)] = raiz(j);
    }
  }
  const grupos = new Map<number, string[]>();
  aptas.forEach((p, i) => { const r = raiz(i); grupos.set(r, [...(grupos.get(r) || []), p.referencia]); });
  const salida = new Map<string, { refs: string[]; n: number }>();
  grupos.forEach((refs) => { if (refs.length >= 2) refs.forEach((ref) => salida.set(ref, { refs, n: refs.length })); });
  return salida;
}

export default function StockPiezasPage() {
  const [piezas, setPiezas] = useState<StockPieza[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [soloBajo, setSoloBajo] = useState(false);
  const [pasandoAStock, setPasandoAStock] = useState<StockPieza | null>(null);
  const [formAbierto, setFormAbierto] = useState(false);
  const [imprimiendoEtiqueta, setImprimiendoEtiqueta] = useState<string | null>(null);
  const confirmar = useConfirm();
  const compat = useBusquedaCompatibilidad();
  const [viendoCompat, setViendoCompat] = useState<{ referencia: string; nombre: string } | null>(null);

  async function imprimirEtiqueta(p: StockPieza) {
    const ok0 = await confirmar(`¿Imprimir la etiqueta de "${p.descripcion || p.nombre}" (ref ${p.referencia})?`, {
      titulo: "Imprimir etiqueta",
      detalle: "Se mandará a la impresora conectada a este PC ahora mismo.",
    });
    if (!ok0) return;

    setImprimiendoEtiqueta(p.referencia);
    try {
      const ok = await imprimirEtiquetaPieza(p.referencia, p.descripcion || p.nombre);
      if (ok) toast.success("Etiqueta enviada a la impresora");
      else toast.error("No se pudo imprimir — comprueba que el puente de impresión esté corriendo en este PC");
    } finally {
      setImprimiendoEtiqueta(null);
    }
  }
  const [editando, setEditando] = useState<StockPieza | null>(null);
  const puedeCrearPiezas = usePuedeCrearPiezas();
  const puedeEditarPiezas = usePuedeEditarPiezas();
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [soloRepetidas, setSoloRepetidas] = useState(false);
  const [sinPrecio, setSinPrecio] = useState<"" | "compra" | "venta" | "ambos">("");
  const [reservando, setReservando] = useState<StockPieza | null>(null);
  const [juntando, setJuntando] = useState(false);
  const [marcandoCompatibles, setMarcandoCompatibles] = useState(false);
  const puedeCorregirCompat = usePuedeCorregirCompatibilidad();

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/stock-piezas");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setPiezas(data.piezas as StockPieza[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const categorias = useMemo(() => {
    const set = new Set(piezas.map((p) => p.categoria).filter(Boolean));
    return Array.from(set).sort();
  }, [piezas]);

  const repetidas = useMemo(() => detectarRepetidas(piezas), [piezas]);
  const seleccionadas = useMemo(() => piezas.filter((p) => seleccion.has(p.referencia)), [piezas, seleccion]);
  const alternarSeleccion = (ref: string) => setSeleccion((s) => { const n = new Set(s); if (n.has(ref)) n.delete(ref); else n.add(ref); return n; });

  const filtradas = useMemo(() => {
    let lista = piezas;
    if (soloRepetidas) lista = lista.filter((p) => repetidas.has(p.referencia));
    if (soloBajo) lista = lista.filter((p) => p.stockBajo);
    // Piezas con el precio de compra y/o de venta sin rellenar (petición de Ricardo, 2026-12-03: todas deben tener los dos).
    if (sinPrecio === "compra") lista = lista.filter((p) => !(p.costeInterno > 0));
    else if (sinPrecio === "venta") lista = lista.filter((p) => !(p.precioCliente > 0));
    else if (sinPrecio === "ambos") lista = lista.filter((p) => !(p.costeInterno > 0) && !(p.precioCliente > 0));
    if (categoria) lista = lista.filter((p) => p.categoria === categoria);
    // Cada palabra escrita debe aparecer en algún campo de la pieza (incluida la categoría, que suele llevar la marca:
    // «Thermomix»), sin distinguir mayúsculas ni acentos: así «thermomix tm31» o «cuchilla thermomix» también la encuentran.
    const palabras = sinAcentos(busqueda).split(/\s+/).filter(Boolean);
    if (palabras.length) {
      lista = lista.filter((p) => {
        const campos = sinAcentos([
          p.referencia, p.nombre, p.categoria, p.nombreInternoProveedor, ...p.nombresInternoProveedorAlt, ...p.codigosInternoProveedorAlt, p.codigoProveedor, p.idPedidoProveedor, p.descripcion, p.proveedor, p.ubicacion, p.ubicacion2,
        ].join(" "));
        return palabras.every((w) => campos.includes(w));
      });
    }
    // Buscando por compatibilidad solo quedan las piezas encontradas, de la prueba más fiable a la menos.
    if (compat.resultados) {
      const orden = new Map([...compat.resultados.keys()].map((ref, i) => [ref, i]));
      lista = lista.filter((p) => orden.has(p.referencia)).sort((a, b) => orden.get(a.referencia)! - orden.get(b.referencia)!);
    }
    return lista;
  }, [piezas, busqueda, categoria, soloBajo, sinPrecio, soloRepetidas, repetidas, compat.resultados]);

  const conteoSinPrecio = useMemo(() => ({
    compra: piezas.filter((p) => !(p.costeInterno > 0)).length,
    venta: piezas.filter((p) => !(p.precioCliente > 0)).length,
    ambos: piezas.filter((p) => !(p.costeInterno > 0) && !(p.precioCliente > 0)).length,
  }), [piezas]);

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Stock de Piezas</h1>
          <p className="text-sm text-muted-foreground">Catálogo de piezas de repuesto para reparaciones</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="size-8" onClick={cargar} title="Actualizar">
            <Refresh2 className={`size-4 ${cargando ? "animate-spin" : ""}`} />
          </Button>
          {puedeCrearPiezas && (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setEditando(null);
                setFormAbierto(true);
              }}
            >
              <Add className="size-4" /> Nueva Pieza
            </Button>
          )}
        </div>
      </div>

      <ResumenStock piezas={piezas} soloBajo={soloBajo} onSoloBajo={setSoloBajo} onCategoria={setCategoria} />

      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Error al cargar: {error}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <SearchNormal1 className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Referencia, nombre, marca, proveedor..." className="pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <Select value={categoria || "__todas__"} onValueChange={(v) => setCategoria(!v || v === "__todas__" ? "" : v)}>
          <SelectTrigger className="w-48">
            <SelectValue>{(v: string) => (v === "__todas__" ? "Todas las categorías" : v)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todas__">Todas las categorías</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={soloBajo} onCheckedChange={(v) => setSoloBajo(v === true)} />
          Solo stock bajo
        </label>
        <Select value={sinPrecio || "__todos__"} onValueChange={(v) => setSinPrecio(!v || v === "__todos__" ? "" : (v as "compra" | "venta" | "ambos"))}>
          <SelectTrigger className="w-56" title="Piezas con el precio de compra o de venta sin rellenar">
            <SelectValue>{(v: string) => (v === "__todos__" ? "Precios: todas" : v === "compra" ? `Sin precio de compra (${conteoSinPrecio.compra})` : v === "venta" ? `Sin precio de venta (${conteoSinPrecio.venta})` : `Sin ningún precio (${conteoSinPrecio.ambos})`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Precios: todas</SelectItem>
            <SelectItem value="compra">Sin precio de compra ({conteoSinPrecio.compra})</SelectItem>
            <SelectItem value="venta">Sin precio de venta ({conteoSinPrecio.venta})</SelectItem>
            <SelectItem value="ambos">Sin ningún precio ({conteoSinPrecio.ambos})</SelectItem>
          </SelectContent>
        </Select>
        {puedeEditarPiezas && repetidas.size > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm" title="Piezas que parecen la misma, creadas varias veces (mismo tipo, mismo coste y nombres muy parecidos)">
            <Checkbox checked={soloRepetidas} onCheckedChange={(v) => setSoloRepetidas(v === true)} />
            Posibles repetidas <span className="rounded bg-amber-500/15 px-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">{repetidas.size}</span>
          </label>
        )}
        {!cargando && <span className="ml-auto text-sm text-muted-foreground">{filtradas.length} de {piezas.length} piezas</span>}
      </div>

      <BuscadorCompatibilidad compat={compat} encontradas={filtradas.length} />

      {puedeEditarPiezas && seleccion.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span><strong>{seleccion.size}</strong> pieza{seleccion.size !== 1 ? "s" : ""} seleccionada{seleccion.size !== 1 ? "s" : ""}</span>
          <Button size="sm" className="gap-1.5" disabled={seleccion.size < 2} onClick={() => setJuntando(true)} title="Junta las piezas seleccionadas en una sola: suma el stock y conserva los nombres de proveedor">
            Juntar en una
          </Button>
          {seleccion.size < 2 && <span className="text-xs text-muted-foreground">Marca al menos otra pieza que sea la misma.</span>}
          {puedeCorregirCompat && (
            <Button size="sm" variant="outline" onClick={() => setMarcandoCompatibles(true)} title="Marca las piezas seleccionadas como compatibles con un equipo (para que salgan al buscar por compatibilidad)">
              Es compatible con…
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSeleccion(new Set())}>Quitar selección</Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {puedeEditarPiezas && <TableHead className="w-8" aria-label="Seleccionar" />}
              <TableHead>Ref.</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead className="text-right">Coste</TableHead>
              <TableHead className="text-right" title="Precio cliente (sin IVA)">Precio</TableHead>
              <TableHead className="text-right">M. obra</TableHead>
              <TableHead className="text-right" title="Total cliente, con IVA incluido">Total</TableHead>
              <TableHead className="text-right" title="En almacén · reservadas para reparaciones en curso · libres para usar">Stock</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}

            {!cargando && filtradas.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                  Sin resultados
                </TableCell>
              </TableRow>
            )}

            {!cargando &&
              filtradas.map((p) => (
                <TableRow key={p.referencia} className={seleccion.has(p.referencia) ? "bg-primary/5" : undefined}>
                  {puedeEditarPiezas && (
                    <TableCell className="w-8 py-1">
                      <Checkbox checked={seleccion.has(p.referencia)} onCheckedChange={() => alternarSeleccion(p.referencia)} aria-label={`Seleccionar ${p.referencia}`} />
                    </TableCell>
                  )}
                  <TableCell className="py-1">
                    <Badge variant="outline" className="font-mono">{p.referencia}</Badge>
                  </TableCell>
                  <TableCell className="w-full max-w-0 py-1">
                    {(() => {
                      // Una sola línea por pieza: nombre + categoría + (si aporta algo distinto) descripción / nombre interno, recortados.
                      const nombreVisible = p.nombre || p.nombreInternoProveedor || "(sin nombre)";
                      const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
                      const extras = [p.descripcion, p.nombre ? p.nombreInternoProveedor : ""].filter((x): x is string => !!x && !igual(x, nombreVisible));
                      const unicos = extras.filter((x, k) => extras.findIndex((y) => igual(x, y)) === k);
                      return (
                        <div className="flex min-w-0 items-center gap-1.5" title={[nombreVisible, ...unicos].join(" · ")}>
                          {p.nombreInternoProveedor ? (
                            <span title={`Equivalente: tiene nombre interno (${p.nombreInternoProveedor}) y la IA de «Subir pedido con IA» la reconoce`} className="shrink-0 text-emerald-600 dark:text-emerald-400"><TickCircle className="size-3.5" /></span>
                          ) : (
                            <span title="Sin nombre interno (proveedor): la IA de «Subir pedido con IA» no podrá reconocerla por nombre" className="shrink-0 text-amber-600 dark:text-amber-400"><Warning2 className="size-3.5" /></span>
                          )}
                          <button type="button" onClick={() => setViendoCompat({ referencia: p.referencia, nombre: nombreVisible })} title="Ver equipos compatibles" className={`max-w-[65%] shrink-0 cursor-pointer truncate text-left font-medium hover:text-primary hover:underline ${p.nombre ? "" : "text-amber-600 dark:text-amber-400"}`}>{nombreVisible}</button>
                          {p.categoria && <span className="shrink-0 rounded bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">{p.categoria}</span>}
                          {puedeEditarPiezas && repetidas.get(p.referencia) && (
                            <button type="button" className="shrink-0 cursor-pointer rounded bg-amber-500/15 px-1.5 text-[10px] font-medium text-amber-700 hover:bg-amber-500/25 dark:text-amber-300" title="Parece la misma pieza que otras: clic para seleccionarlas todas y poder juntarlas" onClick={() => setSeleccion(new Set(repetidas.get(p.referencia)!.refs))}>
                              Repetida ×{repetidas.get(p.referencia)!.n}
                            </button>
                          )}
                          {p.categoria === CAT_RESERVADA && p.stockDisponible > 0 && <span className="shrink-0 rounded bg-amber-500/15 px-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-300" title="Está en el almacén pero reservada para una reparación: no está disponible para otras">Reservada · no disponible</span>}
                          {p.categoria === CAT_RESERVADA && p.reservadaCliente && <span className="shrink-0 rounded bg-sky-500/15 px-1.5 text-[10px] font-medium text-sky-700 dark:text-sky-300" title={`Reservada para ${p.reservadaCliente} (${p.reservadaPedido || ""})`}>Para {p.reservadaCliente}{p.reservadaPedido ? ` · ${p.reservadaPedido}` : ""}</span>}
                          {p.categoria === CAT_DEVOLUCION && <span className="shrink-0 rounded bg-red-500/15 px-1.5 text-[10px] font-medium text-red-700 dark:text-red-300" title="En devolución al proveedor: no está disponible">En devolución · no disponible</span>}
                          {unicos.length > 0 && <span className="min-w-0 truncate text-xs text-muted-foreground">{unicos.join(" · ")}</span>}
                        </div>
                      );
                    })()}
                    {(() => {
                      const c = compat.resultados?.get(p.referencia);
                      if (!c) return null;
                      return (
                        <div className="flex min-w-0 items-center gap-1.5 pl-5 text-xs">
                          <span className={`shrink-0 rounded px-1.5 text-[10px] font-medium ${NIVELES[c.nivel].clase}`}>{NIVELES[c.nivel].etiqueta}{c.nivel === "ia" && c.seguridad ? ` · ${c.seguridad}` : ""}</span>
                          {c.equipos.length > 0 && <span className="min-w-0 truncate text-muted-foreground" title={c.equipos.join(" · ")}>{c.equipos.join(" · ")}</span>}
                        </div>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="py-1 text-right text-sm tabular-nums">{euros(p.costeInterno)}</TableCell>
                  <TableCell className="py-1 text-right text-sm font-medium tabular-nums">{euros(p.precioCliente)}</TableCell>
                  <TableCell className="py-1 text-right text-sm tabular-nums text-emerald-600 dark:text-emerald-400">{euros(p.manoObra)}</TableCell>
                  <TableCell className="py-1 text-right text-sm tabular-nums">
                    <span className="font-semibold text-primary">{euros(p.totalCliente)}</span>
                  </TableCell>
                  <TableCell className={`py-1 text-right text-sm tabular-nums ${p.stockBajo ? "font-semibold text-destructive" : ""}`}>
                    {p.stockDisponible}
                    {p.stockMinimo > 0 && <span className="text-xs text-muted-foreground" title="Stock mínimo"> / {p.stockMinimo}</span>}
                    {(p.stockReservado || 0) > 0 && (
                      <span className={`block text-[10px] font-medium ${p.stockDisponible - (p.stockReservado || 0) <= 0 ? "text-destructive" : "text-amber-700 dark:text-amber-300"}`} title="Reservadas: ya asignadas a reparaciones en curso con presupuesto aceptado. Libres = en almacén − reservadas">
                        {p.stockReservado} reserv.{(p.stockReservadoPedidos || 0) > 0 ? ` (${p.stockReservadoPedidos} para pedidos de clientes)` : ""} · {Math.max(0, p.stockDisponible - (p.stockReservado || 0))} libres
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="py-1 max-w-[9rem] text-sm">
                    {!p.ubicacion2 && p.stockUbicacion2 === 0 ? (
                      <span className="block truncate" title={p.ubicacion || undefined}>{p.ubicacion || <span className="text-muted-foreground">-</span>}</span>
                    ) : (
                      // Con dos ubicaciones, cada una con las unidades que tiene.
                      [{ lugar: p.ubicacion || "Ubicación 1", n: p.stockDisponible - p.stockUbicacion2 }, { lugar: p.ubicacion2 || "Ubicación 2", n: p.stockUbicacion2 }].map((u, i) => (
                        <span key={i} className="flex items-baseline gap-1 text-xs" title={`${u.lugar}: ${u.n}`}>
                          <span className="min-w-0 truncate">{u.lugar}</span>
                          <strong className="shrink-0 tabular-nums">{u.n}</strong>
                        </span>
                      ))
                    )}
                  </TableCell>
                  <TableCell className="py-1 max-w-[7rem] truncate text-sm text-muted-foreground" title={p.proveedor || undefined}>{p.proveedor || "-"}</TableCell>
                  <TableCell className="py-1">
                    <div className="flex justify-end gap-0.5">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="h-7 w-7"
                        title={puedeEditarPiezas ? "Editar" : "Ver"}
                        aria-label={puedeEditarPiezas ? "Editar" : "Ver"}
                        onClick={() => {
                          setEditando(p);
                          setFormAbierto(true);
                        }}
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      {p.categoria !== CAT_RESERVADA && p.categoria !== CAT_DEVOLUCION && (p.stockDisponible > 0 || (p.stockReservadoPedidos || 0) > 0) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          title="Reservar esta pieza para un pedido de cliente que está esperando (reparación o venta): deja de contar como stock libre"
                          onClick={() => setReservando(p)}
                        >
                          Reservar
                        </Button>
                      )}
                      {((p.categoria === CAT_RESERVADA && p.stockDisponible > 0) || p.categoria === CAT_DEVOLUCION) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          title={p.categoria === CAT_DEVOLUCION ? "Está en devolución al proveedor: pásala al catálogo si te la quedas" : "Reservada para una reparación: pásala al catálogo si no se usa"}
                          onClick={() => setPasandoAStock(p)}
                        >
                          Pasar a stock
                        </Button>
                      )}
                      {p.categoria === "CARGADOR" && (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={imprimiendoEtiqueta === p.referencia}
                          onClick={() => imprimirEtiqueta(p)}
                          title={imprimiendoEtiqueta === p.referencia ? "Imprimiendo..." : "Imprimir etiqueta con código de barras para pegar en el cargador"}
                          aria-label="Imprimir etiqueta"
                        >
                          <ScanBarcode className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      <CompatibleConDialog referencias={seleccionadas.map((p) => p.referencia)} inicial={compat.texto} open={marcandoCompatibles} onOpenChange={setMarcandoCompatibles} onHecho={() => { setSeleccion(new Set()); compat.repetir(); }} />

      <ConsolidarDialog piezas={seleccionadas} open={juntando} onOpenChange={setJuntando} onHecho={() => { setSeleccion(new Set()); setSoloRepetidas(false); cargar(); }} />

      <ReservarDialog referencia={reservando?.referencia ?? null} nombre={reservando?.nombre} onOpenChange={(o) => { if (!o) setReservando(null); }} onHecho={cargar} />

      <PasarAStockDialog pieza={pasandoAStock} categorias={categorias} onOpenChange={(o) => { if (!o) setPasandoAStock(null); }} onHecho={cargar} />

      <PiezaStockFormDialog
        key={editando?.referencia || "__nueva__"}
        piezaExistente={editando}
        categorias={categorias}
        puedeEditarCatalogo={puedeEditarPiezas}
        open={formAbierto}
        onOpenChange={setFormAbierto}
        onGuardado={(referenciaCreada) => {
          cargar();
          // Pieza recién creada: se muestra enseguida con qué equipos es compatible.
          if (referenciaCreada) setViendoCompat({ referencia: referenciaCreada, nombre: "Pieza creada" });
        }}
      />

      <CompatibilidadDialog pieza={viendoCompat} onOpenChange={(o) => { if (!o) { setViendoCompat(null); compat.repetir(); } }} />
    </div>
  );
}

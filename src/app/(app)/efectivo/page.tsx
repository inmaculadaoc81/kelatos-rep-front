"use client";

import { useEffect, useMemo, useState } from "react";
import { Refresh2, SearchNormal1, MoneySend, MoneyRecive, ArrowRotateLeft, Coin1, CloseCircle, Verify, Warning2, Paperclip2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { EFECTIVO_INICIO_CONTEO, MovimientoConSaldo, MovimientoEfectivo, TipoMovimientoEfectivo, conSaldoAcumulado, resumir } from "@/lib/efectivo";
import { RetirarEfectivoDialog } from "./retirar-efectivo-dialog";
import { ContarEfectivoDialog } from "./contar-efectivo-dialog";
import { RegistrarFaltanteDialog } from "./registrar-faltante-dialog";
import { AnularRetiradaDialog } from "./anular-retirada-dialog";
import { JustificantesEfectivoDialog } from "./justificantes-efectivo";

const TIMEZONE = "Europe/Madrid";

const ETIQUETA_DESTINO: Record<string, string> = {
  retirada_socio: "Retirada del socio",
  retirada_gasto: "Gasto menor",
  retirada_material: "Compra de material",
  retirada_alimentacion_personal: "Alimentación ocasional del personal",
  retirada_agua_personal: "Agua para consumo del personal",
  retirada_bolsas_embalajes: "Bolsas y embalajes",
  retirada_limpieza: "Productos y útiles de limpieza",
  retirada_publicidad: "Publicidad, banners y carteles promocionales",
  retirada_material_oficina: "Material de oficina",
  deposito_banco: "Retirada para ingreso en banco",
};

type ModoConteo = "desde_inicio" | "todo";
const CLAVE_MODO = "kelatos-efectivo-modo-conteo";
const INICIO_ETIQUETA = EFECTIVO_INICIO_CONTEO.split("-").reverse().join("/");

const ESTILO_TIPO: Record<TipoMovimientoEfectivo, { etiqueta: string; clase: string }> = {
  cobro: { etiqueta: "Cobro", clase: "bg-green-500/10 text-green-600" },
  devolucion: { etiqueta: "Devolución", clase: "bg-red-500/10 text-red-600" },
  retirada: { etiqueta: "Retirada", clase: "bg-amber-500/10 text-amber-600" },
  faltante: { etiqueta: "Faltante", clase: "bg-red-500/10 text-red-600" },
  conteo: { etiqueta: "Conteo", clase: "bg-blue-500/10 text-blue-600" },
};

function euros(n: number): string {
  // `|| 0` normaliza -0 (p. ej. -resumen.devoluciones sin devoluciones) para no pintar "-0,00 €".
  return (n || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

/** Importe con signo explícito: "+12,00 €" / "−12,00 €". */
function eurosConSigno(n: number): string {
  if (n === 0) return euros(0);
  return `${n > 0 ? "+" : "−"}${euros(Math.abs(n))}`;
}

function diaMadrid(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("sv-SE", { timeZone: TIMEZONE });
}

/** Hora del movimiento (la fecha ya la da la cabecera del día). Los
    documentos que solo guardan el día llegan a medianoche de Madrid: sin
    hora real, se enseña "—" en vez de un falso "00:00". */
function formatearHora(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const hora = d.toLocaleTimeString("es-ES", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false });
  return hora === "00:00" ? "—" : hora;
}

function hoyMadrid(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: TIMEZONE });
}

/** Suma `n` días a una fecha "AAAA-MM-DD" (aritmética en UTC, sin husos). */
function sumarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function etiquetaDia(dia: string): string {
  if (!dia) return "Sin fecha";
  const txt = new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

/** Atajos de periodo: cada uno da el rango [desde, hasta] respecto a hoy. */
const PERIODOS: { id: string; etiqueta: string; rango: (hoy: string) => [string, string] }[] = [
  { id: "hoy", etiqueta: "Hoy", rango: (h) => [h, h] },
  { id: "ayer", etiqueta: "Ayer", rango: (h) => [sumarDias(h, -1), sumarDias(h, -1)] },
  { id: "7d", etiqueta: "Últimos 7 días", rango: (h) => [sumarDias(h, -6), h] },
  { id: "mes", etiqueta: "Este mes", rango: (h) => [`${h.slice(0, 8)}01`, h] },
];

type FilaTabla = { clase: "dia"; dia: string; n: number; neto: number } | { clase: "mov"; m: MovimientoConSaldo };

export default function EfectivoPage() {
  const [movimientos, setMovimientos] = useState<MovimientoEfectivo[]>([]);
  // Por defecto la caja cuenta desde EFECTIVO_INICIO_CONTEO; "todo" suma también
  // lo anterior. La elección se recuerda en este navegador.
  const [modoConteo, setModoConteo] = useState<ModoConteo>("desde_inicio");
  const [puedeRetirar, setPuedeRetirar] = useState(false);
  const [puedeContar, setPuedeContar] = useState(false);
  const [vista, setVista] = useState<"movimientos" | "conteos">("movimientos");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroOrigen, setFiltroOrigen] = useState("");
  const [filtroConcepto, setFiltroConcepto] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [retirarAbierto, setRetirarAbierto] = useState(false);
  const [contarAbierto, setContarAbierto] = useState(false);
  const [faltanteAbierto, setFaltanteAbierto] = useState(false);
  const [anulando, setAnulando] = useState<MovimientoEfectivo | null>(null);
  const [verJustificantes, setVerJustificantes] = useState<number | null>(null);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/efectivo");
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setMovimientos(data.movimientos as MovimientoEfectivo[]);
      setPuedeRetirar(!!data.puedeRetirar);
      setPuedeContar(!!data.puedeContar);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
    try {
      if (window.localStorage.getItem(CLAVE_MODO) === "todo") setModoConteo("todo");
    } catch {
      /* sin almacenamiento (ventana privada…): se queda en el valor por defecto */
    }
  }, []);

  function cambiarModo(modo: ModoConteo) {
    setModoConteo(modo);
    try {
      window.localStorage.setItem(CLAVE_MODO, modo);
    } catch {
      /* ignorar */
    }
  }

  // Movimientos que cuentan según el modo: desde el día de inicio de caja, o todos.
  // Los conteos de caja tienen su propia pestaña (otras columnas): no se mezclan con los movimientos ni con sus totales.
  const visibles = useMemo(
    () => movimientos.filter((m) => m.tipo !== "conteo" && (modoConteo === "todo" || diaMadrid(m.fecha) >= EFECTIVO_INICIO_CONTEO)),
    [movimientos, modoConteo]
  );
  const conteos = useMemo(() => movimientos.filter((m) => m.tipo === "conteo").sort((a, b) => ((a.fecha ?? "") < (b.fecha ?? "") ? 1 : -1)), [movimientos]);
  const textoAlcance = modoConteo === "todo" ? "Todo el historial" : `Desde el ${INICIO_ETIQUETA}`;

  // El saldo se calcula sobre todo lo que cuenta (una fila filtrada sigue
  // mostrando cuánto había en caja justo después de ese movimiento).
  const todos = useMemo(() => conSaldoAcumulado(visibles), [visibles]);
  const saldoActual = todos.length ? todos[0].saldo : 0;
  // Último conteo de caja vigente: si no cuadró, se avisa arriba hasta que haya otro que sí cuadre.
  const ultimoConteo = useMemo(
    () => movimientos.filter((m) => m.tipo === "conteo" && !m.anulada).sort((a, b) => ((a.fecha ?? "") < (b.fecha ?? "") ? 1 : -1))[0],
    [movimientos],
  );
  // El aviso se quita solo cuando la diferencia ya se resolvió: el sistema, recalculado con lo anotado después (a la hora del conteo o ahora), coincide con lo contado.
  const conteoResuelto = useMemo(() => {
    if (!ultimoConteo || ultimoConteo.contado === undefined) return false;
    const tConteo = ultimoConteo.fecha ? new Date(ultimoConteo.fecha).getTime() : 0;
    const enConteo = todos.find((m) => (m.fecha ? new Date(m.fecha).getTime() : 0) <= tConteo);
    const saldoEnConteo = enConteo ? enConteo.saldo : 0;
    return Math.abs(saldoEnConteo - ultimoConteo.contado) < 0.005 || Math.abs(saldoActual - ultimoConteo.contado) < 0.005;
  }, [ultimoConteo, todos, saldoActual]);
  const origenes = useMemo(() => Array.from(new Set(visibles.map((m) => m.origen).filter(Boolean))).sort(), [visibles]);

  const conceptos = useMemo(
    () => Array.from(new Set(visibles.filter((m) => m.retiradaId === undefined).map((m) => m.concepto).filter(Boolean))).sort(),
    [visibles]
  );

  // Todos los filtros MENOS el de tipo: los KPI se calculan sobre esto, para
  // que al pulsar "Cobrado" (filtro por tipo) los otros KPI no se pongan a 0.
  const baseSinTipo = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return todos.filter((m) => {
      if (filtroOrigen && m.origen !== filtroOrigen) return false;
      if (filtroConcepto && m.concepto !== filtroConcepto) return false;
      if (desde || hasta) {
        const dia = diaMadrid(m.fecha);
        if (!dia) return false;
        if (desde && dia < desde) return false;
        if (hasta && dia > hasta) return false;
      }
      if (q) {
        const texto = `${m.referencia} ${m.numero} ${m.cliente} ${m.concepto} ${m.origen} ${m.usuario || ""}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [todos, busqueda, filtroOrigen, filtroConcepto, desde, hasta]);

  const filtrados = useMemo(() => (filtroTipo ? baseSinTipo.filter((m) => m.tipo === filtroTipo) : baseSinTipo), [baseSinTipo, filtroTipo]);

  const resumen = useMemo(() => resumir(baseSinTipo), [baseSinTipo]);
  const hayFiltros = !!(busqueda || filtroTipo || filtroOrigen || filtroConcepto || desde || hasta);
  // Los KPI ignoran el filtro de tipo: solo dicen "Según filtros" si hay alguno de los demás.
  const soloFiltroTipo = !(busqueda || filtroOrigen || filtroConcepto || desde || hasta);

  // Filas de la tabla con una cabecera gris por cada día (la lista ya viene
  // ordenada de más reciente a más antiguo).
  const filas = useMemo(() => {
    const out: FilaTabla[] = [];
    let cabecera: Extract<FilaTabla, { clase: "dia" }> | null = null;
    for (const m of filtrados) {
      const dia = diaMadrid(m.fecha);
      if (!cabecera || cabecera.dia !== dia) {
        cabecera = { clase: "dia", dia, n: 0, neto: 0 };
        out.push(cabecera);
      }
      cabecera.n += 1;
      if (!m.anulada) cabecera.neto = Math.round((cabecera.neto + m.importe) * 100) / 100;
      out.push({ clase: "mov", m });
    }
    return out;
  }, [filtrados]);

  const hoy = hoyMadrid();
  const periodoActivo = PERIODOS.find((p) => {
    const [d, h] = p.rango(hoy);
    return d === desde && h === hasta;
  })?.id;

  function aplicarPeriodo(id: string) {
    if (periodoActivo === id) {
      setDesde("");
      setHasta("");
      return;
    }
    const p = PERIODOS.find((x) => x.id === id);
    if (!p) return;
    const [d, h] = p.rango(hoy);
    setDesde(d);
    setHasta(h);
  }

  /** Los KPI son filtros: pulsar uno filtra por ese tipo, pulsarlo otra vez
      (o "En caja ahora") vuelve a mostrar todos los movimientos. */
  function alternarTipo(tipo: TipoMovimientoEfectivo) {
    setFiltroTipo((actual) => (actual === tipo ? "" : tipo));
  }

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroTipo("");
    setFiltroOrigen("");
    setFiltroConcepto("");
    setDesde("");
    setHasta("");
  }

  const columnas = puedeRetirar ? 10 : 9;

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Efectivo</h1>
          <p className="text-sm text-muted-foreground">Cobros y devoluciones en efectivo de tickets y facturas, y retiradas de caja</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border bg-card p-0.5" role="group" aria-label="Qué días cuentan en la caja">
            <Button
              type="button"
              size="sm"
              variant={modoConteo === "desde_inicio" ? "default" : "ghost"}
              className="h-7"
              aria-pressed={modoConteo === "desde_inicio"}
              title={`La caja cuenta desde el ${INICIO_ETIQUETA}`}
              onClick={() => cambiarModo("desde_inicio")}
            >
              Desde el {INICIO_ETIQUETA}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modoConteo === "todo" ? "default" : "ghost"}
              className="h-7"
              aria-pressed={modoConteo === "todo"}
              title="Contar también todo lo anterior"
              onClick={() => cambiarModo("todo")}
            >
              Todos los días
            </Button>
          </div>
          <Button variant="outline" size="icon" className="size-8" onClick={cargar} title="Actualizar">
            <Refresh2 className={`size-4 ${cargando ? "animate-spin" : ""}`} />
          </Button>
          {puedeContar && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setContarAbierto(true)}>
              <Verify className="size-4" /> Conteo
            </Button>
          )}
          {puedeRetirar && (
            <Button size="sm" className="gap-1.5" onClick={() => setRetirarAbierto(true)}>
              <MoneySend className="size-4" /> Retirar efectivo
            </Button>
          )}
          {puedeRetirar && (
            <Button size="sm" variant="outline" className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setFaltanteAbierto(true)}>
              <Warning2 className="size-4" /> Dinero faltante
            </Button>
          )}
        </div>
      </div>

      {ultimoConteo && Math.abs(ultimoConteo.importe) >= 0.005 && !conteoResuelto && (
        <div className="mb-4 flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          <Warning2 className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>El último conteo de caja no cuadró:</strong> {ultimoConteo.importe > 0 ? "sobran" : "faltan"} {euros(Math.abs(ultimoConteo.importe))} ({new Date(ultimoConteo.fecha ?? 0).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}, {ultimoConteo.usuario}). Revisa el motivo en la lista.
          </span>
        </div>
      )}

      <div role="tablist" className="mb-4 flex gap-4 border-b">
        {([["movimientos", "Movimientos de caja"], ["conteos", "Conteos de caja"]] as const).map(([v, t]) => (
          <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
            className={`-mb-px flex items-center gap-1.5 border-b-2 py-2 text-sm font-medium transition-colors ${vista === v ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t}
            {v === "conteos" && conteos.some((c) => !c.anulada && Math.abs(c.importe) >= 0.005) && <span className="size-2 rounded-full bg-red-600" title="Hay conteos que no cuadraron" />}
          </button>
        ))}
      </div>

      {vista === "conteos" ? (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha y hora</TableHead>
                <TableHead>Quién contó</TableHead>
                <TableHead className="text-right">Contado</TableHead>
                <TableHead className="text-right">Sistema</TableHead>
                <TableHead className="text-right">Diferencia</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Billetes y monedas</TableHead>
                {puedeRetirar && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {conteos.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">Todavía no hay conteos. Pulsa «Conteo» para registrar el primero.</TableCell></TableRow>
              )}
              {conteos.map((c) => {
                const dif = c.importe;
                const cuadra = Math.abs(dif) < 0.005;
                return (
                  <TableRow key={c.id} className={c.anulada ? "opacity-50" : ""}>
                    <TableCell className="whitespace-nowrap text-sm">{new Date(c.fecha ?? 0).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</TableCell>
                    <TableCell className="text-sm">{c.usuario}</TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">{euros(c.contado ?? 0)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">{euros(c.saldoSistema ?? 0)}</TableCell>
                    <TableCell className={`whitespace-nowrap text-right text-sm font-medium tabular-nums ${cuadra ? "text-green-600" : dif < 0 ? "text-red-600" : "text-amber-600"}`}>
                      {cuadra ? "Cuadra" : `${dif < 0 ? "Faltan" : "Sobran"} ${euros(Math.abs(dif))}`}
                      {c.anulada && <span className="ml-1 text-xs font-normal text-muted-foreground">(anulado)</span>}
                    </TableCell>
                    <TableCell className="min-w-40 max-w-64 whitespace-normal break-words text-sm">{c.motivoConteo || "-"}</TableCell>
                    <TableCell className="min-w-56 max-w-72 whitespace-normal break-words text-xs text-muted-foreground">{c.desgloseConteo || "-"}</TableCell>
                    {puedeRetirar && (
                      <TableCell className="whitespace-nowrap">
                        {!c.anulada && (
                          <Button size="sm" variant="ghost" className="h-7 gap-1 text-destructive" onClick={() => setAnulando(c)} title="Anular este conteo">
                            <CloseCircle className="size-3.5" /> Anular
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
      <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFiltroTipo("")}
          aria-pressed={!filtroTipo}
          title="Ver todos los movimientos"
          className={`rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/40 ${!filtroTipo ? "ring-2 ring-primary/50" : ""}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="mb-1 text-sm text-muted-foreground">En caja ahora</p>
              <p className="text-2xl font-bold tabular-nums">{cargando ? "…" : euros(saldoActual)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{textoAlcance} · ver todos</p>
            </div>
            <Coin1 className="size-8 text-primary/40" />
          </div>
        </button>
        <button
          type="button"
          onClick={() => alternarTipo("cobro")}
          aria-pressed={filtroTipo === "cobro"}
          title="Filtrar por cobros"
          className={`rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/40 ${filtroTipo === "cobro" ? "ring-2 ring-green-600/60" : ""}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="mb-1 text-sm text-muted-foreground">Cobrado</p>
              <p className="text-2xl font-bold tabular-nums text-green-600">{cargando ? "…" : euros(resumen.cobros)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{hayFiltros && !soloFiltroTipo ? "Según filtros" : textoAlcance}</p>
            </div>
            <MoneyRecive className="size-8 text-green-600/40" />
          </div>
        </button>
        <button
          type="button"
          onClick={() => alternarTipo("devolucion")}
          aria-pressed={filtroTipo === "devolucion"}
          title="Filtrar por devoluciones"
          className={`rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/40 ${filtroTipo === "devolucion" ? "ring-2 ring-red-600/60" : ""}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="mb-1 text-sm text-muted-foreground">Devuelto</p>
              <p className="text-2xl font-bold tabular-nums text-red-600">{cargando ? "…" : euros(-resumen.devoluciones)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Rectificativas en efectivo</p>
            </div>
            <ArrowRotateLeft className="size-8 text-red-600/40" />
          </div>
        </button>
        <button
          type="button"
          onClick={() => alternarTipo("retirada")}
          aria-pressed={filtroTipo === "retirada"}
          title="Filtrar por retiradas"
          className={`rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/40 ${filtroTipo === "retirada" ? "ring-2 ring-amber-600/60" : ""}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="mb-1 text-sm text-muted-foreground">Retirado</p>
              <p className="text-2xl font-bold tabular-nums text-amber-600">{cargando ? "…" : euros(-resumen.retiradas)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Retiradas de caja</p>
            </div>
            <MoneySend className="size-8 text-amber-600/40" />
          </div>
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative">
          <SearchNormal1 className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Resguardo, nº documento, cliente…" className="w-72 pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <Select value={filtroTipo || "__todos__"} onValueChange={(v) => setFiltroTipo(!v || v === "__todos__" ? "" : v)}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: string) => (v && v !== "__todos__" ? ESTILO_TIPO[v as TipoMovimientoEfectivo]?.etiqueta || v : "Todos los movimientos")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Todos los movimientos</SelectItem>
            <SelectItem value="cobro">Cobros</SelectItem>
            <SelectItem value="devolucion">Devoluciones</SelectItem>
            <SelectItem value="retirada">Retiradas</SelectItem>
            <SelectItem value="faltante">Faltantes</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filtroOrigen || "__todos__"} onValueChange={(v) => setFiltroOrigen(!v || v === "__todos__" ? "" : v)}>
          <SelectTrigger className="w-44">
            <SelectValue>{(v: string) => (v && v !== "__todos__" ? v : "Todos los orígenes")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Todos los orígenes</SelectItem>
            {origenes.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filtroConcepto || "__todos__"} onValueChange={(v) => setFiltroConcepto(!v || v === "__todos__" ? "" : v)}>
          <SelectTrigger className="w-52">
            <SelectValue>{(v: string) => (v && v !== "__todos__" ? v : "Todos los conceptos")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Todos los conceptos</SelectItem>
            {conceptos.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span>Desde</span>
          <Input type="date" className="w-40" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          <span>hasta</span>
          <Input type="date" className="w-40" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div className="flex items-center gap-1">
          {PERIODOS.map((p) => (
            <Button key={p.id} type="button" size="sm" variant={periodoActivo === p.id ? "default" : "outline"} className="h-8" onClick={() => aplicarPeriodo(p.id)}>
              {p.etiqueta}
            </Button>
          ))}
        </div>
        {hayFiltros && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={limpiarFiltros}>
            Limpiar filtros
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Error al cargar: {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hora</TableHead>
              <TableHead>Movimiento</TableHead>
              <TableHead>Origen</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead>Resguardo / Ref.</TableHead>
              <TableHead>Nº documento</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="text-right">Importe</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              {puedeRetirar && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: columnas }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}

            {!cargando && filas.length === 0 && (
              <TableRow>
                <TableCell colSpan={columnas} className="py-8 text-center text-muted-foreground">
                  {hayFiltros
                    ? "Ningún movimiento coincide con los filtros"
                    : modoConteo === "todo"
                      ? "Todavía no hay movimientos en efectivo"
                      : `Todavía no hay movimientos en efectivo desde el ${INICIO_ETIQUETA}`}
                </TableCell>
              </TableRow>
            )}

            {!cargando &&
              filas.map((fila) => {
                if (fila.clase === "dia") {
                  return (
                    <TableRow key={`dia:${fila.dia}`} className="bg-muted hover:bg-muted">
                      <TableCell colSpan={columnas} className="py-1.5">
                        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted-foreground">
                          <span>{etiquetaDia(fila.dia)}</span>
                          <span className="font-normal tabular-nums">
                            {fila.n} {fila.n === 1 ? "movimiento" : "movimientos"} · {eurosConSigno(fila.neto)}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }
                const m = fila.m;
                const estilo = ESTILO_TIPO[m.tipo];
                return (
                  <TableRow key={m.id} className={m.anulada ? "opacity-50" : undefined}>
                    <TableCell className="whitespace-nowrap text-sm">{formatearHora(m.fecha)}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${estilo.clase}`}>{estilo.etiqueta}</span>
                      {m.anulada && (
                        <span className="ml-1 inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground" title={m.anuladaMotivo}>
                          Anulada
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{m.origen || "-"}</TableCell>
                    <TableCell className="max-w-56 text-sm">
                      <span className="line-clamp-2">{m.concepto}</span>
                      {m.retiradaId !== undefined && m.usuario && <span className="block text-xs text-muted-foreground">{m.usuario}</span>}
                      {m.tipo === "retirada" && m.retiradaId !== undefined && !m.anulada && m.categoria && (
                        <span className="block text-xs text-muted-foreground">{ETIQUETA_DESTINO[m.categoria] || m.categoria}</span>
                      )}
                      {m.tipo === "retirada" && m.retiradaId !== undefined && !m.anulada && m.categoria !== "deposito_banco" && (
                        <button
                          type="button"
                          onClick={() => setVerJustificantes(m.retiradaId ?? null)}
                          className={`mt-0.5 inline-flex items-center gap-1 text-xs hover:underline ${m.justificantes?.length ? "text-green-700" : "text-muted-foreground"}`}
                          title={m.justificantes?.length ? "Ver los justificantes" : "Sin justificante: pulsa para adjuntar la factura o el ticket de compra"}
                        >
                          <Paperclip2 className="size-3" /> {m.justificantes?.length ? `${m.justificantes.length} justificante${m.justificantes.length > 1 ? "s" : ""}` : "Sin justificante"}
                        </button>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{m.referencia || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{m.numero || "-"}</TableCell>
                    <TableCell className="max-w-40 truncate text-sm">{m.cliente || "-"}</TableCell>
                    <TableCell
                      className={`whitespace-nowrap text-right text-sm font-medium tabular-nums ${m.importe < 0 ? "text-red-600" : "text-green-600"} ${m.anulada ? "line-through" : ""}`}
                    >
                      {m.sinImporte ? (
                        <span className="font-normal text-muted-foreground" title="Devolución anterior a que se guardara el importe: consta, pero no se puede restar">
                          Sin importe
                        </span>
                      ) : (
                        eurosConSigno(m.importe)
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">{euros(m.saldo)}</TableCell>
                    {puedeRetirar && (
                      <TableCell>
                        {m.retiradaId !== undefined && !m.anulada && (
                          <Button size="sm" variant="ghost" className="h-7 gap-1 text-destructive" onClick={() => setAnulando(m)} title="Anular este movimiento">
                            <CloseCircle className="size-3.5" /> Anular
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </div>
      </>
      )}

      <JustificantesEfectivoDialog
        movimiento={verJustificantes === null ? null : movimientos.find((x) => x.retiradaId === verJustificantes && x.tipo === "retirada") ?? null}
        puedeEditar={puedeRetirar}
        onOpenChange={(o) => !o && setVerJustificantes(null)}
        onCambiado={cargar}
      />
      {puedeRetirar && <RetirarEfectivoDialog open={retirarAbierto} onOpenChange={setRetirarAbierto} saldo={saldoActual} onRegistrada={cargar} />}
      {puedeContar && <ContarEfectivoDialog open={contarAbierto} onOpenChange={setContarAbierto} saldo={saldoActual} onRegistrado={cargar} puedeAnadir={puedeRetirar} />}
      {puedeRetirar && <RegistrarFaltanteDialog open={faltanteAbierto} onOpenChange={setFaltanteAbierto} saldo={saldoActual} onRegistrado={cargar} />}
      {puedeRetirar && <AnularRetiradaDialog retirada={anulando} onOpenChange={(o) => !o && setAnulando(null)} onAnulada={cargar} />}
    </div>
  );
}

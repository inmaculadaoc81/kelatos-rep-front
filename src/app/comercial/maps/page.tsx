"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Call, Global, Location, SearchNormal1, Sms, Star1, UserAdd } from "@/lib/icons";
import { AnadirDato, FichaContacto, type TipoDato } from "../ficha-contacto";
import { SelectorCategoria, BotonCodigoPostal } from "./selectores";
import { PanelAnalisis, ESTADOS_CORREO } from "./analisis-negocio";
import { type Negocio, infoDe, telsDe, emailsDe, webDe, BotonLlamarNegocio } from "./compartido";

interface Busqueda {
  id: number; consulta: string; lugar: string; limite: number; estado: "pendiente" | "en_curso" | "hecho" | "error" | "cancelado"; progreso: string | null; error: string | null;
  creado_por: string; creado_en: string; negocios: number; con_telefono: number;
}
interface Trabajador { visto: string | null; conectado: boolean; hoy: number; limiteDia: number }
const ESTADO_TXT: Record<string, { t: string; c: string }> = {
  pendiente: { t: "En cola", c: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  en_curso: { t: "Leyendo…", c: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  hecho: { t: "Lista", c: "bg-green-500/10 text-green-700 dark:text-green-400" },
  error: { t: "Error", c: "bg-red-500/10 text-red-700 dark:text-red-400" },
  cancelado: { t: "Cancelada", c: "bg-slate-500/10 text-slate-600" },
};
const fechaCorta = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "");

export default function GoogleMapsPage() {
  const [consulta, setConsulta] = useState("");
  const [lugar, setLugar] = useState("");
  const [limite, setLimite] = useState(40);
  const [enviando, setEnviando] = useState(false);
  const [busquedas, setBusquedas] = useState<Busqueda[] | null>(null);
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [negocios, setNegocios] = useState<Negocio[] | null>(null);
  const [filtro, setFiltro] = useState<"utiles" | "sin_telefono" | "descartados" | "todos">("utiles");
  const [fichaId, setFichaId] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const [soloWeb, setSoloWeb] = useState(false);
  const [soloEmail, setSoloEmail] = useState(false);
  const [minVal, setMinVal] = useState(0);
  const [orden, setOrden] = useState<"resenas" | "valoracion" | "nombre">("resenas");
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [fAnal, setFAnal] = useState<"" | "analizados" | "sin_analizar" | "sin_web" | "web_mala">("");
  const [fCorreoEst, setFCorreoEst] = useState("");
  const [prog, setProg] = useState<{ total: number; hechos: number; fallos: number; activa: boolean } | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ busquedas: Busqueda[]; trabajador: Trabajador }>("maps/busquedas");
      setBusquedas(d.busquedas); setTrabajador(d.trabajador); setError(null);
      if (abierta) {
        const x = await apiComercial<{ negocios: Negocio[] }>(`maps/busquedas/${abierta}/negocios`);
        setNegocios(x.negocios);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [abierta]);

  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    if (!abierta) return;
    void apiComercial<{ progreso: typeof prog }>(`maps/busquedas/${abierta}/analizar-progreso`).then((d) => setProg(d.progreso)).catch(() => {});
  }, [abierta]);
  useEffect(() => {
    if (!abierta || !prog?.activa) return;
    const t = setInterval(() => {
      void apiComercial<{ progreso: typeof prog }>(`maps/busquedas/${abierta}/analizar-progreso`).then((d) => { setProg(d.progreso); if (d.progreso && !d.progreso.activa) { toast.success(`Análisis terminado: ${d.progreso.hechos - d.progreso.fallos} listos`); void cargar(); } }).catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [abierta, prog?.activa, cargar]);
  async function analizarTodos() {
    if (!abierta) return;
    try {
      const d = await apiComercial<{ progreso: typeof prog }>(`maps/busquedas/${abierta}/analizar-todos`, { metodo: "POST" });
      setProg(d.progreso);
      if (!d.progreso?.total) toast.info("No quedan negocios con web por analizar");
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo lanzar"); }
  }
  const hayActivas = !!busquedas?.some((b) => b.estado === "pendiente" || b.estado === "en_curso");
  useEffect(() => {
    const t = setInterval(() => void cargar(), hayActivas ? 6000 : 30000);
    return () => clearInterval(t);
  }, [cargar, hayActivas]);

  async function buscar() {
    setEnviando(true);
    try {
      await apiComercial("maps/busquedas", { metodo: "POST", cuerpo: { consulta, lugar, limite } });
      toast.success("Búsqueda en cola: tarda unos minutos");
      setConsulta("");
      await cargar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo crear"); } finally { setEnviando(false); }
  }
  async function cancelar(b: Busqueda) {
    try { await apiComercial(`maps/busquedas/${b.id}/cancelar`, { metodo: "POST" }); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo cancelar"); }
  }
  async function accion(n: Negocio, ruta: string, ok: string, cuerpo?: object) {
    setOcupado(n.id);
    try { await apiComercial(`maps/negocios/${n.id}/${ruta}`, { metodo: "POST", cuerpo }); toast.success(ok); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); } finally { setOcupado(null); }
  }
  async function anadirDato(id: number, tipo: TipoDato, valor: string, etiqueta: string): Promise<boolean> {
    try { await apiComercial(`maps/negocios/${id}/dato`, { metodo: "POST", cuerpo: { tipo, valor, etiqueta } }); toast.success("Dato añadido"); await cargar(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo añadir"); return false; }
  }
  async function quitarDato(id: number, tipo: TipoDato, valor: string) {
    try { await apiComercial(`maps/negocios/${id}/dato-quitar`, { metodo: "POST", cuerpo: { tipo, valor } }); await cargar(); } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo quitar"); }
  }

  const tieneTel = (n: Negocio) => telsDe(n).length > 0;
  const todos = negocios || [];
  const cuentas = {
    utiles: todos.filter((n) => n.estado !== "descartado" && tieneTel(n)).length,
    sin_telefono: todos.filter((n) => n.estado !== "descartado" && !tieneTel(n)).length,
    descartados: todos.filter((n) => n.estado === "descartado").length,
    todos: todos.filter((n) => n.estado !== "descartado").length,
  };
  const q = texto.trim().toLowerCase();
  const lista = todos
    .filter((n) => (filtro === "descartados" ? n.estado === "descartado" : n.estado !== "descartado" && (filtro === "utiles" ? tieneTel(n) : filtro === "sin_telefono" ? !tieneTel(n) : true)))
    .filter((n) => !q || `${n.nombre} ${n.categoria || ""} ${n.direccion || ""} ${telsDe(n).join(" ")}`.toLowerCase().includes(q))
    .filter((n) => !soloWeb || !!webDe(n))
    .filter((n) => !soloEmail || emailsDe(n).length > 0)
    .filter((n) => !minVal || (n.valoracion ?? 0) >= minVal)
    .filter((n) => fAnal === "" || (fAnal === "analizados" ? !!n.info.analisis : fAnal === "sin_analizar" ? !n.info.analisis : fAnal === "sin_web" ? !webDe(n) : (n.info.analisis?.seo?.puntuacion ?? 100) < 50))
    .filter((n) => !fCorreoEst || (fCorreoEst === "ninguno" ? !n.info.correo_estado : n.info.correo_estado?.estado === fCorreoEst))
    .sort((a, b) => orden === "nombre" ? a.nombre.localeCompare(b.nombre, "es") : orden === "valoracion" ? (b.valoracion ?? 0) - (a.valoracion ?? 0) : (b.resenas ?? 0) - (a.resenas ?? 0) || (b.valoracion ?? 0) - (a.valoracion ?? 0));
  const busquedaAbierta = busquedas?.find((b) => b.id === abierta);

  const kpi = {
    total: cuentas.todos,
    tel: todos.filter((n) => n.estado !== "descartado" && tieneTel(n)).length,
    correo: todos.filter((n) => n.estado !== "descartado" && emailsDe(n).length > 0).length,
    web: todos.filter((n) => n.estado !== "descartado" && !!webDe(n)).length,
    leads: todos.filter((n) => n.estado === "lead").length,
    analizados: todos.filter((n) => n.estado !== "descartado" && !!n.info.analisis).length,
    enviados: todos.filter((n) => n.info.correo_estado?.estado === "enviado").length,
    respondio: todos.filter((n) => n.info.correo_estado?.estado === "respondio").length,
    reunion: todos.filter((n) => n.info.correo_estado?.estado === "reunion").length,
  };
  const pctHoy = trabajador && trabajador.limiteDia ? Math.min(100, Math.round((trabajador.hoy / trabajador.limiteDia) * 100)) : 0;
  const iniciales = (t: string) => t.replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "N";
  const VAL_OPC: { t: string; v: number }[] = [{ t: "Cualquier valoración", v: 0 }, { t: "3,5 o más", v: 3.5 }, { t: "4 o más", v: 4 }, { t: "4,5 o más", v: 4.5 }];
  const ORD_OPC: { t: string; v: typeof orden }[] = [{ t: "Más reseñas", v: "resenas" }, { t: "Mejor valorados", v: "valoracion" }, { t: "Nombre (A-Z)", v: "nombre" }];
  const SUGERENCIAS = ["clínicas dentales", "peluquerías", "talleres mecánicos", "restaurantes", "gimnasios", "inmobiliarias", "abogados"];
  const ZONAS = ["Madrid, España", "Barcelona, España", "Valencia, España", "Sevilla, España"];

  const estrellas = (n: Negocio) => n.valoracion ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium"><Star1 className="size-3.5 text-amber-500" variant="Bold" />{String(n.valoracion).replace(".", ",")}{n.resenas ? <span className="text-xs font-normal text-muted-foreground">({n.resenas})</span> : null}</span>
  ) : <span className="text-muted-foreground">—</span>;

  const acciones = (n: Negocio) => n.estado === "lead" ? <Badge className="bg-emerald-600 text-white">Lead creado</Badge> : n.info.en_panel ? <Badge variant="outline" title={`Ese teléfono ya está en el panel: ${n.info.en_panel}`}>Ya en el panel</Badge> : n.estado === "descartado"
    ? <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Recuperado", { volver: true })}>Recuperar</Button>
    : (
      <>
        <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Descartado: está en «Descartados»")}>Descartar</Button>
        <Button size="sm" className="gap-1" disabled={ocupado === n.id} onClick={() => void accion(n, "lead", "Lead creado: lo encuentras en «Leads de Google Maps»")}><UserAdd className="size-3.5" /> Crear lead</Button>
      </>
    );

  return (
    <div className="space-y-5 p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white"><Location className="size-5" variant="Bold" /></div>
        <div>
          <h1 className="text-xl font-semibold">Google Maps: buscar negocios</h1>
          <p className="text-sm text-muted-foreground">Dime qué negocios buscas y dónde. Los leo de Google Maps con pausas (nombre, teléfono, web, correo, valoración) y los puedes llamar o pasar a lead.</p>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_8rem_auto]">
            <div className="space-y-1"><label className="text-xs font-medium text-muted-foreground">Tipo de negocio</label><SelectorCategoria value={consulta} onChange={setConsulta} placeholder="ej. clínicas dentales (elige de la lista de Google)" /></div>
            <div className="space-y-1"><div className="flex items-center justify-between"><label className="text-xs font-medium text-muted-foreground">Ciudad o zona</label><BotonCodigoPostal onElegir={setLugar} /></div><Input value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="ej. Madrid, España" /></div>
            <div className="space-y-1"><label className="text-xs font-medium text-muted-foreground">Cuántos (5–120)</label><Input type="number" min={5} max={120} value={limite} onChange={(e) => setLimite(Number(e.target.value) || 40)} /></div>
            <div className="flex items-end"><Button className="w-full gap-1.5" disabled={enviando || consulta.trim().length < 3 || lugar.trim().length < 2} onClick={() => void buscar()}><SearchNormal1 className="size-4" />{enviando ? "Enviando…" : "Buscar"}</Button></div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Ideas:</span>
            {SUGERENCIAS.map((s) => <button key={s} type="button" onClick={() => setConsulta(s)} className="rounded-full border px-2.5 py-0.5 text-muted-foreground transition hover:border-primary hover:text-foreground">{s}</button>)}
            <span className="ml-2 text-muted-foreground">Zonas:</span>
            {ZONAS.map((z) => <button key={z} type="button" onClick={() => setLugar(z)} className="rounded-full border px-2.5 py-0.5 text-muted-foreground transition hover:border-primary hover:text-foreground">{z.split(",")[0]}</button>)}
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 px-3 py-2 text-xs">
            {trabajador ? (
              <>
                <Badge variant="outline" className={cn("gap-1.5", trabajador.conectado ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400" : "border-amber-500/40 text-amber-700 dark:text-amber-400")}>
                  <span className={cn("size-1.5 rounded-full", trabajador.conectado ? "bg-emerald-500" : "bg-amber-500")} />{trabajador.conectado ? "Lector conectado" : "Lector descansando"}
                </Badge>
                <div className="flex min-w-48 flex-1 items-center gap-2 sm:max-w-md"><Progress value={pctHoy} className="h-1.5" /><span className="whitespace-nowrap text-muted-foreground">{trabajador.hoy} de {trabajador.limiteDia} negocios hoy</span></div>
              </>
            ) : <span className="text-muted-foreground">Comprobando el lector…</span>}
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card>
        <CardHeader><CardTitle>Búsquedas</CardTitle><CardDescription>Pulsa una fila para ver sus negocios.</CardDescription></CardHeader>
        <CardContent>
          {!busquedas ? <Skeleton className="h-20 w-full" /> : busquedas.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay búsquedas. Prueba con una de las ideas de arriba.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Búsqueda</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Negocios</TableHead><TableHead className="text-right">Con teléfono</TableHead><TableHead>Quién · cuándo</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {busquedas.map((b) => {
                  const e = ESTADO_TXT[b.estado];
                  const activa = b.estado === "pendiente" || b.estado === "en_curso";
                  return (
                    <TableRow key={b.id} className={cn(b.negocios > 0 && "cursor-pointer", abierta === b.id && "bg-muted/50")} onClick={() => { if (b.negocios > 0) { setNegocios(null); setFichaId(null); setAbierta(abierta === b.id ? null : b.id); } }}>
                      <TableCell className="font-medium">{b.consulta} <span className="font-normal text-muted-foreground">· {b.lugar}</span></TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("gap-1.5", e.c)}>{b.estado === "en_curso" && <span className="size-1.5 animate-pulse rounded-full bg-sky-500" />}{e.t}</Badge>
                        {(b.estado === "en_curso" || b.estado === "error") && <div className="mt-0.5 max-w-[16rem] whitespace-normal text-xs text-muted-foreground">{b.error || b.progreso}</div>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{b.negocios}</TableCell>
                      <TableCell className="text-right tabular-nums">{b.con_telefono}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{b.creado_por.split("@")[0]} · {fechaCorta(b.creado_en)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right" onClick={(ev) => ev.stopPropagation()}>
                        {activa && <Button size="sm" variant="outline" onClick={() => void cancelar(b)}>Cancelar</Button>}{" "}
                        {b.negocios > 0 && <Button size="sm" variant={abierta === b.id ? "default" : "outline"} onClick={() => { setNegocios(null); setFichaId(null); setAbierta(abierta === b.id ? null : b.id); }}>{abierta === b.id ? "Cerrar" : "Ver negocios"}</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {abierta && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold">{busquedaAbierta ? `${busquedaAbierta.consulta} · ${busquedaAbierta.lugar}` : "Negocios"}</h2>
          <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
            <Button size="sm" disabled={!!prog?.activa} onClick={() => void analizarTodos()}>{prog?.activa ? "Analizando…" : "Analizar todos los de esta búsqueda"}</Button>
            {prog && prog.total > 0 && <div className="flex min-w-48 flex-1 items-center gap-2 sm:max-w-md"><Progress value={Math.round((prog.hechos / prog.total) * 100)} className="h-1.5" /><span className="whitespace-nowrap text-xs text-muted-foreground">{prog.hechos} de {prog.total}{prog.fallos ? ` · ${prog.fallos} sin web legible` : ""}</span></div>}
            <span className="text-xs text-muted-foreground">Analiza hasta 60 negocios con web de golpe. No envía nada.</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-9">
            {([["Analizados", kpi.analizados, "analizados"], ["Correos enviados", kpi.enviados, "enviado"], ["Respondieron", kpi.respondio, "respondio"], ["Reunión", kpi.reunion, "reunion"]] as const).map(([t, v, k]) => {
              const act = k === "analizados" ? fAnal === "analizados" : fCorreoEst === k;
              return (
                <button key={t} type="button" onClick={() => { if (k === "analizados") { setFAnal(act ? "" : "analizados"); } else { setFCorreoEst(act ? "" : k); } }} className={cn("rounded-xl text-left transition", act && "ring-2 ring-primary/50")}>
                  <Card size="sm"><CardContent className="flex items-center gap-3"><div className="flex size-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600"><Sms className="size-4" /></div><div><p className="text-xl font-semibold leading-none tabular-nums">{v}</p><p className="mt-1 text-xs text-muted-foreground">{t}</p></div></CardContent></Card>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {([["Negocios", kpi.total, SearchNormal1], ["Con teléfono", kpi.tel, Call], ["Con correo", kpi.correo, Sms], ["Con web", kpi.web, Global], ["Leads creados", kpi.leads, UserAdd]] as const).map(([t, v, Ic]) => (
              <Card key={t} size="sm"><CardContent className="flex items-center gap-3"><div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Ic className="size-4" /></div><div><p className="text-xl font-semibold leading-none tabular-nums">{v}</p><p className="mt-1 text-xs text-muted-foreground">{t}</p></div></CardContent></Card>
            ))}
          </div>

          <Card>
            <CardContent className="space-y-3">
              <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
                <TabsList>
                  {([["utiles", "Con teléfono"], ["sin_telefono", "Sin teléfono"], ["descartados", "Descartados"], ["todos", "Todos"]] as const).map(([k, t]) => <TabsTrigger key={k} value={k}>{t} ({cuentas[k]})</TabsTrigger>)}
                </TabsList>
              </Tabs>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <div className="relative"><SearchNormal1 className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-8 w-64 pl-8" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, calle o teléfono" /></div>
                <label className="flex cursor-pointer items-center gap-1.5"><Checkbox checked={soloWeb} onCheckedChange={(c) => setSoloWeb(!!c)} /> Con web</label>
                <label className="flex cursor-pointer items-center gap-1.5"><Checkbox checked={soloEmail} onCheckedChange={(c) => setSoloEmail(!!c)} /> Con correo</label>
                <Select value={VAL_OPC.find((o) => o.v === minVal)!.t} onValueChange={(t) => setMinVal(VAL_OPC.find((o) => o.t === t)?.v ?? 0)}>
                  <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>{VAL_OPC.map((o) => <SelectItem key={o.t} value={o.t}>{o.t}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={ORD_OPC.find((o) => o.v === orden)!.t} onValueChange={(t) => setOrden(ORD_OPC.find((o) => o.t === t)?.v ?? "resenas")}>
                  <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>{ORD_OPC.map((o) => <SelectItem key={o.t} value={o.t}>{o.t}</SelectItem>)}</SelectContent>
                </Select>
                <select className="h-8 rounded-md border bg-background px-2 text-sm" value={fAnal} onChange={(e) => setFAnal(e.target.value as typeof fAnal)}>
                  <option value="">Análisis: todos</option><option value="analizados">Analizados</option><option value="sin_analizar">Sin analizar</option><option value="sin_web">Sin web</option><option value="web_mala">Web mala (SEO &lt; 50)</option>
                </select>
                <select className="h-8 rounded-md border bg-background px-2 text-sm" value={fCorreoEst} onChange={(e) => setFCorreoEst(e.target.value)}>
                  <option value="">Correo: todos</option><option value="ninguno">Sin estado</option>{ESTADOS_CORREO.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
                </select>
                <span className="ml-auto text-xs text-muted-foreground">{lista.length} negocios</span>
              </div>

              {!negocios ? <Skeleton className="h-24 w-full" /> : lista.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No hay negocios en esta vista. Prueba a quitar algún filtro.</p> : (
                <Table>
                  <TableHeader><TableRow><TableHead>Negocio</TableHead><TableHead>Valoración</TableHead><TableHead>Contacto</TableHead><TableHead>Web</TableHead><TableHead>SEO</TableHead><TableHead>Ya usa</TableHead><TableHead>Le encajaría</TableHead><TableHead>Correo</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>
                    {lista.map((n) => (
                      <TableRow key={n.id} className={cn("cursor-pointer", n.estado === "lead" && "bg-emerald-500/5")} onClick={() => setFichaId(n.id)}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar><AvatarFallback>{iniciales(n.nombre)}</AvatarFallback></Avatar>
                            <div className="min-w-0"><p className="max-w-[16rem] truncate font-medium" title={n.nombre}>{n.nombre}</p>{n.info.analisis && <Badge className="mr-1 mt-0.5 h-4 bg-violet-500/10 px-1.5 text-[10px] font-normal text-violet-700 dark:text-violet-400">Analizado</Badge>}{n.categoria && <Badge variant="secondary" className="mt-0.5 h-4 px-1.5 text-[10px] font-normal">{n.categoria}</Badge>}</div>
                          </div>
                        </TableCell>
                        <TableCell>{estrellas(n)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="font-medium tabular-nums">{n.telefono || telsDe(n)[0] || <span className="font-normal text-muted-foreground">Sin teléfono</span>}</span>
                          {emailsDe(n).length > 0 && <div className="flex max-w-[13rem] items-center gap-1 truncate text-xs text-muted-foreground" title={emailsDe(n).join(", ")}><Sms className="size-3 shrink-0" />{emailsDe(n)[0]}</div>}
                        </TableCell>
                        <TableCell>{webDe(n) ? <a className="inline-flex max-w-[12rem] items-center gap-1 truncate text-sky-600 hover:underline" onClick={(e) => e.stopPropagation()} href={webDe(n)!} target="_blank" rel="noreferrer"><Global className="size-3.5 shrink-0" />{webDe(n)!.replace(/^https?:\/\/(www\.)?/, "").replace(/[/?].*$/, "")}</a> : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="text-xs">{n.info.analisis?.seo?.puntuacion != null ? <span className={cn("rounded-md px-1.5 py-0.5 font-medium", n.info.analisis.seo.puntuacion >= 70 ? "bg-green-500/10 text-green-700" : n.info.analisis.seo.puntuacion >= 50 ? "bg-amber-500/10 text-amber-700" : "bg-red-500/10 text-red-700")}>{n.info.analisis.seo.puntuacion}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="max-w-[11rem] whitespace-normal text-xs text-muted-foreground">{n.info.analisis ? (n.info.analisis.ya_tiene.slice(0, 3).join(", ") || "Nada detectado") : "—"}</TableCell>
                        <TableCell className="max-w-[13rem] whitespace-normal text-xs">{n.info.analisis ? (n.info.analisis.faltan.slice(0, 2).map((f) => f.nombre).join(" · ") || "—") : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="text-xs">{n.info.correo_estado ? <Badge variant="outline" className="font-normal">{ESTADOS_CORREO.find((o) => o.v === n.info.correo_estado?.estado)?.t || n.info.correo_estado.estado}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <BotonLlamarNegocio n={n} />
                            <Button size="sm" variant="outline" onClick={() => setFichaId(n.id)}>Ficha</Button>
                            {acciones(n)}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {(() => {
        const n = (negocios || []).find((x) => x.id === fichaId);
        return (
          <Dialog open={!!n} onOpenChange={(o) => { if (!o) setFichaId(null); }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              {n && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Avatar size="lg"><AvatarFallback>{iniciales(n.nombre)}</AvatarFallback></Avatar>
                    <div className="min-w-0">
                      <DialogTitle className="text-lg">{n.nombre}</DialogTitle>
                      <DialogDescription className="flex flex-wrap items-center gap-2">
                        {n.categoria && <Badge variant="secondary">{n.categoria}</Badge>}
                        {estrellas(n)}
                        <Badge variant="outline" className={n.estado === "lead" ? "border-emerald-500/40 text-emerald-700" : ""}>{n.estado === "lead" ? "Lead creado" : n.estado === "descartado" ? "Descartado" : "Nuevo"}</Badge>
                      </DialogDescription>
                    </div>
                  </div>
                  <div className="grid gap-x-4 gap-y-1.5 rounded-lg border p-3 text-sm sm:grid-cols-[7rem_1fr]">
                    <span className="text-muted-foreground">Dirección</span><span>{n.direccion || "—"}</span>
                    <span className="text-muted-foreground">Teléfono</span><span>{telsDe(n).join(" · ") || "—"}</span>
                    <span className="text-muted-foreground">Web</span><span>{webDe(n) ? <a className="break-all text-sky-600 hover:underline" href={webDe(n)!} target="_blank" rel="noreferrer">{webDe(n)}</a> : "—"}</span>
                    <span className="text-muted-foreground">Correo</span><span className="break-all">{emailsDe(n).join(" · ") || "—"}</span>
                  </div>
                  <div className="rounded-lg border p-3 text-xs">
                    <p className="mb-1 text-sm font-medium">Datos encontrados y añadidos a mano</p>
                    <FichaContacto i={infoDe(n)} quitar={(tp, v) => void quitarDato(n.id, tp, v)} />
                    <div className="mt-2"><AnadirDato onAnadir={(tp, v, et) => anadirDato(n.id, tp, v, et)} /></div>
                  </div>
                  <PanelAnalisis key={n.id} negocioId={n.id} inicial={n.info.analisis} correoNegocio={emailsDe(n)[0]} estadoCorreo={n.info.correo_estado?.estado} onCambio={() => void cargar()} />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {n.url_maps && <a className="mr-auto inline-flex items-center gap-1 text-sm text-sky-600 hover:underline" href={n.url_maps} target="_blank" rel="noreferrer"><Location className="size-4" /> Abrir en Google Maps</a>}
                    <BotonLlamarNegocio n={n} />
                    {n.estado === "lead" ? <Badge className="bg-emerald-600 text-white">Lead creado</Badge> : n.estado === "descartado"
                      ? <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={() => void accion(n, "descartar", "Recuperado", { volver: true })}>Recuperar</Button>
                      : <>
                        <Button size="sm" variant="outline" disabled={ocupado === n.id} onClick={async () => { await accion(n, "descartar", "Descartado: está en «Descartados»"); setFichaId(null); }}>Descartar</Button>
                        <Button size="sm" className="gap-1" disabled={ocupado === n.id} onClick={async () => { await accion(n, "lead", "Lead creado: lo encuentras en «Leads de Google Maps»"); }}><UserAdd className="size-3.5" /> Crear lead</Button>
                      </>}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        );
      })()}
    </div>
  );
}

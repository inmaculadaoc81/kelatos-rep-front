"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { fechaHora } from "../compartido";

interface Fila { id: string; empresa: string; contacto: string | null; cargo: string | null; telefono: string; sector: string | null; ciudad: string | null; estado: string; intentos: number; lista: string; ultima_llamada: string | null; disponible_desde?: string | null }
interface FilaManual extends Fila { bloqueo: string | null }
interface Cola {
  mas_tarde: { total: number; grupos: { lista_id: number; nombre: string; n: number }[]; sueltos: number; filas: Fila[] };
  manual: FilaManual[]; excluidos: { id: string; empresa: string; telefono: string; lista: string }[];
  config: { activo: boolean; modo: string; desde: string; hasta: string; max_dia: number; pausa_seg: number; max_intentos: number; reintento_horas: number };
  modo_real: boolean; dentro_de_horario: boolean; llamadas_hoy: number; quedan_hoy: number; en_curso: number; espera_seg: number;
  total_listos: number; total_espera: number; cola: Fila[]; esperando: Fila[];
}

const faltaPara = (iso: string | null | undefined) => {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "ya";
  const m = Math.round(ms / 60000);
  if (m < 60) return `en ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `en ${h} h` : `en ${Math.round(h / 24)} días`;
};

function Aviso({ c }: { c: Cola }) {
  let texto = "El robot está llamando por turnos."; let tono = "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
  if (!c.config.activo) { texto = "El robot está APAGADO: esta es la lista a la que llamaría cuando se encienda."; tono = "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300"; }
  else if (!c.dentro_de_horario) { texto = `Fuera de horario: llama de ${c.config.desde} a ${c.config.hasta} los días configurados.`; tono = "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"; }
  else if (c.quedan_hoy <= 0) { texto = "Ha llegado al máximo de llamadas de hoy. Sigue mañana."; tono = "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"; }
  else if (c.config.modo !== "real") { texto = "Modo simulación: no se marca ningún número de verdad."; tono = "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300"; }
  return <div className={cn("rounded-xl border px-3 py-2 text-sm", tono)}>{texto}{c.config.activo && c.dentro_de_horario && c.quedan_hoy > 0 && c.total_listos > 0 ? ` Siguiente llamada ${c.en_curso ? "cuando termine la actual" : c.espera_seg > 0 ? `en ${c.espera_seg} s` : "en unos segundos"}.` : ""}</div>;
}


interface Hallado { id: string; empresa: string; contacto: string | null; telefono: string; sector: string | null; ciudad: string | null; lista: string; en_cola: boolean }
interface Sector { id: number; nombre: string; total: number; por_llamar: number; en_mas_tarde: boolean }
interface FuenteFila { id: string; empresa: string; sector: string; telefono: string; pais?: string; usuario?: string; direccion?: string }
interface Fuentes { sectores: Sector[]; ig: FuenteFila[]; maps: FuenteFila[] }
type Pestana = "contactos" | "instagram" | "maps" | "pegar";

function DialogoAnadir({ abierto, onClose, onHecho }: { abierto: boolean; onClose: () => void; onHecho: () => void }) {
  const [modo, setModo] = useState<Pestana>("contactos");
  const [f, setF] = useState<Fuentes | null>(null);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Hallado[]>([]);
  const [selSec, setSelSec] = useState<Set<number>>(new Set());
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [filtroSec, setFiltroSec] = useState("");
  const [sector, setSector] = useState<Sector | null>(null);
  const [qSec, setQSec] = useState("");
  const [resSec, setResSec] = useState<Hallado[] | null>(null);
  const [totalSec, setTotalSec] = useState(0);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto && !f) apiComercial<Fuentes>("robot/cola/fuentes").then(setF).catch((e) => setMsg(e instanceof Error ? e.message : "Error")); }, [abierto, f]);
  useEffect(() => {
    if (!abierto || modo !== "contactos" || q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => { apiComercial<{ contactos: Hallado[] }>("robot/cola/buscar", { params: { q: q.trim() } }).then((d) => setRes(d.contactos)).catch((e) => setMsg(e instanceof Error ? e.message : "Error")); }, 300);
    return () => clearTimeout(t);
  }, [q, abierto, modo]);
  useEffect(() => {
    if (!abierto || !sector) { setResSec(null); return; }
    const t = setTimeout(() => { apiComercial<{ contactos: Hallado[]; total: number }>("robot/cola/buscar", { params: { listaId: sector.id, q: qSec.trim().length >= 2 ? qSec.trim() : undefined, limit: 100, offset: 0 } }).then((d) => { setResSec(d.contactos); setTotalSec(d.total); }).catch((e) => setMsg(e instanceof Error ? e.message : "Error")); }, qSec ? 300 : 0);
    return () => clearTimeout(t);
  }, [sector, qSec, abierto]);
  const cambiaModo = (m: Pestana) => { setModo(m); setSel(new Set()); setMsg(null); setSector(null); };
  const cerrar = () => { setQ(""); setRes([]); setSel(new Set()); setSelSec(new Set()); setTexto(""); setMsg(null); setF(null); setSector(null); setQSec(""); onClose(); };
  const tog = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; };
  const ejecutar = async (fn: () => Promise<string>) => { setOcupado(true); setMsg(null); try { setMsg(await fn()); onHecho(); setF(null); } catch (e) { setMsg(e instanceof Error ? e.message : "Error"); } finally { setOcupado(false); } };
  const sectoresATarde = () => ejecutar(async () => { await apiComercial("robot/cola/mas-tarde", { metodo: "POST", cuerpo: { listas: [...selSec] } }); setSelSec(new Set()); return "Sectores añadidos a «Llamar más tarde» (abajo, en la página)."; });
  const ultimo = useRef<number>(-1);
  const cargarMas = async () => {
    if (!sector || !resSec) return;
    setCargandoMas(true);
    try {
      const d = await apiComercial<{ contactos: Hallado[]; total: number }>("robot/cola/buscar", { params: { listaId: sector.id, q: qSec.trim().length >= 2 ? qSec.trim() : undefined, limit: 200, offset: resSec.length } });
      setResSec((x) => [...(x ?? []), ...d.contactos]); setTotalSec(d.total);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Error"); } finally { setCargandoMas(false); }
  };
  const clicSector = (i: number, shift: boolean) => {
    if (!resSec) return;
    const disp = resSec;
    setSel((s) => {
      const n = new Set(s);
      if (shift && ultimo.current >= 0) {
        const [a, b] = [Math.min(ultimo.current, i), Math.max(ultimo.current, i)];
        const poner = !n.has(disp[i].id);
        for (let k = a; k <= b; k++) if (!disp[k].en_cola) { if (poner) n.add(disp[k].id); else n.delete(disp[k].id); }
      } else if (n.has(disp[i].id)) n.delete(disp[i].id); else n.add(disp[i].id);
      return n;
    });
    ultimo.current = i;
  };
  const aMasTarde = () => ejecutar(async () => { await apiComercial("robot/cola/mas-tarde", { metodo: "POST", cuerpo: { ids: [...sel] } }); setSel(new Set()); return "Añadidos a «Llamar más tarde»."; });
  const directoACola = (arriba: boolean) => ejecutar(async () => { await apiComercial("robot/cola/anadir", { metodo: "POST", cuerpo: { ids: [...sel], arriba } }); setSel(new Set()); return "Añadidos a la cola manual."; });
  const importarFuente = (fuente: "ig" | "maps") => ejecutar(async () => {
    const d = await apiComercial<{ importados: number; sin_telefono: number }>("robot/cola/importar-fuente", { metodo: "POST", cuerpo: { fuente, ids: [...sel] } });
    setSel(new Set());
    return `${d.importados} añadidos a «Llamar más tarde».${d.sin_telefono ? ` ${d.sin_telefono} sin teléfono válido, no se importaron.` : ""}`;
  });
  const importarTexto = () => ejecutar(async () => {
    const d = await apiComercial<{ anadidos: number; encontrados: number; creados: number; invalidos: string[] }>("robot/cola/importar", { metodo: "POST", cuerpo: { texto } });
    if (!d.invalidos.length) setTexto("");
    return `Añadidos ${d.anadidos} a la cola manual (${d.encontrados} ya existían, ${d.creados} nuevos).${d.invalidos.length ? ` No válidos: ${d.invalidos.slice(0, 5).join(" | ")}${d.invalidos.length > 5 ? "…" : ""}` : ""}`;
  });
  const secs = (f?.sectores ?? []).filter((x) => !filtroSec || x.nombre.toLowerCase().includes(filtroSec.toLowerCase()));
  const TABS: [Pestana, string][] = [["contactos", "Contactos"], ["instagram", "Instagram"], ["maps", "Google Maps"], ["pegar", "Pegar teléfonos"]];
  const filasFuente = modo === "instagram" ? f?.ig : modo === "maps" ? f?.maps : undefined;
  const validas = (filasFuente ?? []).filter((x) => x.telefono);
  return (
    <Dialog open={abierto} onOpenChange={(o) => { if (!o) cerrar(); }}>
      <DialogContent className="h-[92vh] w-[96vw] overflow-x-hidden sm:max-w-6xl">
        <DialogHeader><DialogTitle>Añadir contactos al robot</DialogTitle></DialogHeader>
        <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
          {TABS.map(([m, t]) => <button key={m} type="button" onClick={() => cambiaModo(m)} className={cn("flex-1 rounded-md px-3 py-1.5", modo === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground")}>{t}</button>)}
        </div>

        {modo === "contactos" && sector && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setSector(null); setQSec(""); setSel(new Set()); }}>← Sectores</Button>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{sector.nombre.replace(/^Campaña · /, "")} <span className="font-normal text-muted-foreground">· {sector.por_llamar.toLocaleString("es-ES")} por llamar</span></span>
            </div>
            <Input autoFocus placeholder="Buscar dentro de este sector (empresa, teléfono, ciudad)…" value={qSec} onChange={(e) => setQSec(e.target.value)} />
            <div className="max-h-[52vh] overflow-y-auto rounded-md border">
              {resSec && resSec.length > 0 && (
                <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-xs">
                  <input type="checkbox" aria-label="Todos" checked={resSec.filter((x) => !x.en_cola).every((x) => sel.has(x.id)) && resSec.some((x) => !x.en_cola)} onChange={(e) => setSel(e.target.checked ? new Set(resSec.filter((x) => !x.en_cola).map((x) => x.id)) : new Set())} /> Seleccionar los {resSec.length} mostrados
                </div>
              )}
              {!resSec && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando…</p>}
              {resSec?.map((x, i) => (
                <label key={x.id} className={cn("flex cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-sm select-none last:border-0 hover:bg-muted/40", x.en_cola && "opacity-50", sel.has(x.id) && "bg-primary/5")}>
                  <input type="checkbox" disabled={x.en_cola} checked={sel.has(x.id)} onChange={() => undefined} onClick={(e) => clicSector(i, e.shiftKey)} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.empresa}</span><span className="block truncate text-xs text-muted-foreground">{[x.contacto, x.sector, x.ciudad].filter(Boolean).join(" · ")}</span></span>
                  <span className="text-xs whitespace-nowrap">{x.telefono}{x.en_cola ? " · ya en cola" : ""}</span>
                </label>
              ))}
              {resSec && !resSec.length && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Sin resultados.</p>}
              {resSec && resSec.length < totalSec && <div className="p-2 text-center"><Button variant="outline" size="sm" disabled={cargandoMas} onClick={() => void cargarMas()}>{cargandoMas ? "Cargando…" : `Cargar 200 más (${resSec.length.toLocaleString("es-ES")} de ${totalSec.toLocaleString("es-ES")})`}</Button></div>}
            </div>
            <p className="text-xs text-muted-foreground">{resSec ? `Mostrando ${resSec.length.toLocaleString("es-ES")} de ${totalSec.toLocaleString("es-ES")}. ` : ""}Usa «Cargar más» o el buscador. Mantén Mayús para marcar un rango. La selección se conserva al buscar. Para llevarte el sector entero, vuelve atrás y márcalo.</p>
            {sel.size > 0 && <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={ocupado} onClick={() => void aMasTarde()}>A «Llamar más tarde» ({sel.size})</Button><Button disabled={ocupado} onClick={() => void directoACola(true)}>A la cola manual, primeros ({sel.size})</Button></div>}
          </div>
        )}

        {modo === "contactos" && !sector && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">Por sector: marca varios o pulsa «Ver ›» para elegir contactos de uno</span><Input className="ml-auto h-8 w-40 shrink-0" placeholder="Filtrar sectores…" value={filtroSec} onChange={(e) => setFiltroSec(e.target.value)} /></div>
              <div className="grid max-h-[38vh] grid-cols-1 gap-x-3 overflow-y-auto rounded-md border p-1 sm:grid-cols-2 lg:grid-cols-3">
                {!f && <p className="col-span-2 p-3 text-sm text-muted-foreground">Cargando…</p>}
                {secs.map((x) => (
                  <label key={x.id} className={cn("flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted/50", x.en_mas_tarde && "opacity-50")}>
                    <input type="checkbox" disabled={x.en_mas_tarde} checked={selSec.has(x.id)} onChange={() => setSelSec((s) => tog(s, x.id))} />
                    <span className="min-w-0 flex-1 truncate">{x.nombre.replace(/^Campaña · /, "")}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{x.en_mas_tarde ? "ya añadido" : x.por_llamar.toLocaleString("es-ES")}</span>
                    <button type="button" title="Entrar y elegir contactos uno a uno" className="rounded border px-1.5 text-xs text-primary hover:bg-primary/10" onClick={(e) => { e.preventDefault(); setSector(x); setQSec(""); setSel(new Set()); }}>Ver ›</button>
                  </label>
                ))}
              </div>
              <div className="flex justify-end"><Button disabled={!selSec.size || ocupado} onClick={() => void sectoresATarde()}>Pasar a «Llamar más tarde» ({selSec.size} sectores)</Button></div>
            </div>
            <div className="space-y-1.5 border-t pt-3">
              <span className="text-sm font-medium">O busca contactos uno a uno</span>
              <Input placeholder="Empresa, persona, teléfono, sector o ciudad (mín. 2 letras)…" value={q} onChange={(e) => setQ(e.target.value)} />
              {q.trim().length >= 2 && (
                <div className="max-h-[28vh] overflow-y-auto rounded-md border">
                  {res.map((x) => (
                    <label key={x.id} className={cn("flex cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-sm last:border-0 hover:bg-muted/40", x.en_cola && "opacity-50")}>
                      <input type="checkbox" disabled={x.en_cola} checked={sel.has(x.id)} onChange={() => setSel((s) => tog(s, x.id))} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.empresa}</span><span className="block truncate text-xs text-muted-foreground">{[x.contacto, x.sector, x.ciudad, x.lista].filter(Boolean).join(" · ")}</span></span>
                      <span className="text-xs whitespace-nowrap">{x.telefono}{x.en_cola ? " · ya en cola" : ""}</span>
                    </label>
                  ))}
                  {!res.length && <p className="px-3 py-4 text-center text-sm text-muted-foreground">Sin resultados.</p>}
                </div>
              )}
              {sel.size > 0 && <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={ocupado} onClick={() => void directoACola(false)}>A la cola manual, al final ({sel.size})</Button><Button disabled={ocupado} onClick={() => void directoACola(true)}>A la cola manual, al principio ({sel.size})</Button></div>}
            </div>
          </div>
        )}

        {(modo === "instagram" || modo === "maps") && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{modo === "instagram" ? "Leads de Instagram" : "Negocios de Google Maps"} con teléfono válido. Se crean como contactos y quedan en «Llamar más tarde», abajo en la página, desde donde los subes a la cola manual.</p>
            <div className="max-h-[52vh] overflow-y-auto rounded-md border">
              <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-xs">
                <input type="checkbox" aria-label="Todos" checked={!!validas.length && validas.every((x) => sel.has(x.id))} onChange={(e) => setSel(e.target.checked ? new Set(validas.map((x) => x.id)) : new Set())} /> Seleccionar todos con teléfono ({validas.length})
              </div>
              {!f && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando…</p>}
              {(filasFuente ?? []).map((x) => (
                <label key={x.id} className={cn("flex cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-sm last:border-0 hover:bg-muted/40", !x.telefono && "opacity-40")}>
                  <input type="checkbox" disabled={!x.telefono} checked={sel.has(x.id)} onChange={() => setSel((s) => tog(s, x.id))} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.empresa}</span><span className="block truncate text-xs text-muted-foreground">{[x.sector, x.usuario ? `@${x.usuario}` : x.direccion, x.pais].filter(Boolean).join(" · ")}</span></span>
                  <span className="text-xs whitespace-nowrap">{x.telefono || "sin teléfono"}</span>
                </label>
              ))}
              {f && !filasFuente?.length && <p className="px-3 py-6 text-center text-sm text-muted-foreground">No hay nada aquí todavía.</p>}
            </div>
            <div className="flex justify-end"><Button disabled={!sel.size || ocupado} onClick={() => void importarFuente(modo === "instagram" ? "ig" : "maps")}>Importar a «Llamar más tarde» ({sel.size})</Button></div>
          </div>
        )}

        {modo === "pegar" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Un contacto por línea: «teléfono», «empresa; teléfono» o «teléfono; empresa». Los de 9 cifras se toman como España (+34). Si el teléfono ya existe se usa esa ficha; si no, se crea en la lista «Cola manual». Va directo a la cola manual. Máx. 300 líneas.</p>
            <Textarea rows={9} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={"Taller López; 612345678\n+34 911 22 33 44\nPanadería Sol; +51 953 307 665"} />
            <div className="flex justify-end"><Button disabled={!texto.trim() || ocupado} onClick={() => void importarTexto()}>Importar a la cola manual</Button></div>
          </div>
        )}
        {msg && <p className="rounded-md border bg-muted/40 p-2 text-sm">{msg}</p>}
      </DialogContent>
    </Dialog>
  );
}

const TAMANOS = [12, 25, 50, 100];
function Quitados({ lista, ocupado, accion }: { lista: Cola["excluidos"]; ocupado: boolean; accion: (ruta: string, cuerpo: Record<string, unknown>) => Promise<void> | void }) {
  const [q, setQ] = useState("");
  const [tam, setTam] = useState(25);
  const [pag, setPag] = useState(0);
  const t = q.trim().toLowerCase();
  const filtradas = t ? lista.filter((x) => `${x.empresa} ${x.telefono} ${x.lista}`.toLowerCase().includes(t)) : lista;
  const paginas = Math.max(1, Math.ceil(filtradas.length / tam));
  const p = Math.min(pag, paginas - 1);
  const vista = filtradas.slice(p * tam, p * tam + tam);
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center gap-2 pb-2">
        <CardTitle className="mr-auto text-sm">Quitados de la cola ({lista.length}) · el robot no los llamará</CardTitle>
        <input className="h-8 w-56 rounded-md border bg-background px-2 text-sm" placeholder="Buscar empresa o teléfono…" value={q} onChange={(e) => { setQ(e.target.value); setPag(0); }} />
        <select className="h-8 rounded-md border bg-background px-2 text-sm" value={tam} onChange={(e) => { setTam(Number(e.target.value)); setPag(0); }}>{[12, 25, 50, 100].map((n) => <option key={n} value={n}>{n} por página</option>)}</select>
        <Button size="sm" variant="outline" disabled={ocupado} onClick={() => void accion("robot/cola/restaurar", {})}>Devolver todos</Button>
      </CardHeader>
      <CardContent className="p-0">
        {vista.map((x) => (
          <div key={x.id} className="flex items-center gap-2 border-t px-3 py-1.5 text-sm"><span className="min-w-0 flex-1 truncate">{x.empresa} <span className="text-xs text-muted-foreground">· {x.telefono} · {x.lista}</span></span><Button size="sm" variant="ghost" disabled={ocupado} onClick={() => void accion("robot/cola/restaurar", { ids: [x.id] })}>Devolver</Button></div>
        ))}
        {!vista.length && <div className="border-t px-3 py-4 text-center text-sm text-muted-foreground">Sin resultados.</div>}
        <div className="flex items-center justify-end gap-1 border-t px-3 py-2 text-xs text-muted-foreground">
          <span className="mr-2">{filtradas.length ? p * tam + 1 : 0}–{Math.min(filtradas.length, p * tam + tam)} de {filtradas.length}</span>
          <Button size="sm" variant="outline" disabled={p === 0} onClick={() => setPag(0)}>«</Button>
          <Button size="sm" variant="outline" disabled={p === 0} onClick={() => setPag(p - 1)}>‹</Button>
          <span className="px-1">{p + 1} / {paginas}</span>
          <Button size="sm" variant="outline" disabled={p >= paginas - 1} onClick={() => setPag(p + 1)}>›</Button>
          <Button size="sm" variant="outline" disabled={p >= paginas - 1} onClick={() => setPag(paginas - 1)}>»</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function MasTarde({ resumen, onCambio }: { resumen: Cola["mas_tarde"]; onCambio: () => Promise<void> }) {
  const [q, setQ] = useState("");
  const [tam, setTam] = useState(25);
  const [pag, setPag] = useState(0);
  const [datos, setDatos] = useState<{ total: number; filas: Fila[] } | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [todos, setTodos] = useState(false); // «todos los que coinciden con el filtro», aunque no estén en esta página
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try { setDatos(await apiComercial<{ total: number; filas: Fila[] }>("robot/cola/mas-tarde", { params: { q: q.trim().length >= 2 ? q.trim() : undefined, limit: tam, offset: pag * tam } })); }
    catch (e) { setAviso(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [q, tam, pag]);
  useEffect(() => { const t = setTimeout(() => void cargar(), q ? 300 : 0); return () => clearTimeout(t); }, [cargar, q, resumen.total, resumen.sueltos]);
  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / tam));
  const filas = datos?.filas ?? [];
  const pagCompleta = !!filas.length && filas.every((x) => sel.has(x.id));
  const nSel = todos ? total : sel.size;
  const limpiar = () => { setSel(new Set()); setTodos(false); };
  const filtra = (f: () => void) => { f(); setPag(0); limpiar(); };
  const hacer = async (ruta: string, cuerpo: Record<string, unknown>, ok: string) => {
    setOcupado(true); setAviso(null);
    try { await apiComercial(ruta, { metodo: "POST", cuerpo }); limpiar(); await onCambio(); await cargar(); setAviso(ok); }
    catch (e) { setAviso(e instanceof Error ? e.message : "No se pudo guardar"); } finally { setOcupado(false); }
  };
  const subir = (arriba: boolean) => todos
    ? hacer("robot/cola/mas-tarde/subir", { q: q.trim().length >= 2 ? q.trim() : "", arriba }, "Subidos a la cola manual.")
    : hacer("robot/cola/anadir", { ids: [...sel], arriba }, "Subidos a la cola manual.");
  const quitar = () => {
    if (todos && !window.confirm(`Se van a quitar ${total.toLocaleString("es-ES")} contactos (hasta 5.000 a la vez) y el robot no los llamará. ¿Seguro?`)) return;
    return todos ? hacer("robot/cola/mas-tarde/quitar", { q: q.trim().length >= 2 ? q.trim() : "" }, "Quitados.") : hacer("robot/cola/quitar", { ids: [...sel] }, "Quitados.");
  };
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Llamar más tarde · importados en espera ({resumen.total.toLocaleString("es-ES")})</CardTitle></CardHeader>
      <CardContent className="space-y-2 p-0">
        {(resumen.grupos.length > 0 || resumen.sueltos > 0) && (
          <div className="flex flex-wrap gap-1.5 border-t px-3 pt-2">
            {resumen.grupos.map((g) => (
              <span key={g.lista_id} className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5 text-xs">{g.nombre.replace(/^Campaña · /, "")} · {g.n.toLocaleString("es-ES")}
                <button type="button" title="Quitar este sector entero" disabled={ocupado} className="text-muted-foreground hover:text-destructive" onClick={() => void hacer("robot/cola/quitar-lista", { lista_id: g.lista_id }, "Sector quitado.")}>×</button></span>
            ))}
            {resumen.sueltos > 0 && <span className="inline-flex rounded-full border bg-muted/40 px-2 py-0.5 text-xs">{resumen.sueltos} sueltos (Instagram / Maps / buscados)</span>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 px-3 pt-1">
          <Input className="h-8 w-60" placeholder="Filtrar por empresa, teléfono, sector, ciudad…" value={q} onChange={(e) => filtra(() => setQ(e.target.value))} />
          <label className="flex items-center gap-1 text-xs text-muted-foreground">Mostrar
            <select className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={tam} onChange={(e) => filtra(() => setTam(Number(e.target.value)))}>{TAMANOS.map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <Button size="sm" variant="outline" disabled={!total} onClick={() => { setTodos(true); setSel(new Set(filas.map((x) => x.id))); }}>Seleccionar todos ({total.toLocaleString("es-ES")})</Button>
          {nSel > 0 && (<>
            <span className="text-xs font-medium">{nSel.toLocaleString("es-ES")} elegidos</span>
            <Button size="sm" variant="ghost" onClick={limpiar}>Deseleccionar</Button>
            <Button size="sm" disabled={ocupado} onClick={() => void subir(true)}>⏫ Subir a la cola manual (primeros)</Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => void subir(false)}>Subir al final</Button>
            <Button size="sm" variant="destructive" disabled={ocupado} onClick={() => void quitar()}>Quitar</Button>
          </>)}
        </div>
        {aviso && <p className="mx-3 rounded-md border bg-muted/40 px-2 py-1 text-xs">{aviso}</p>}
        {pagCompleta && !todos && total > filas.length && (
          <p className="mx-3 rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-xs">Elegidos los {filas.length} de esta página. <button type="button" className="font-medium text-primary underline" onClick={() => setTodos(true)}>Elegir los {total.toLocaleString("es-ES")} que coinciden con el filtro</button></p>
        )}
        {todos && <p className="mx-3 rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-xs">Están elegidos los {total.toLocaleString("es-ES")} contactos que coinciden con el filtro (las acciones se aplican a todos, hasta 5.000 a la vez).</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr>
              <th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Elegir esta página" checked={pagCompleta || todos} onChange={(e) => { if (e.target.checked) setSel(new Set(filas.map((x) => x.id))); else limpiar(); }} /></th>
              <th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Sector · ciudad</th><th className="px-3 py-2">Lista</th></tr></thead>
            <tbody>
              {filas.map((x) => (
                <tr key={x.id} className={cn("border-b last:border-0", (todos || sel.has(x.id)) && "bg-muted/50")}>
                  <td className="px-3 py-2"><input type="checkbox" checked={todos || sel.has(x.id)} onChange={() => { setTodos(false); setSel((s) => { const n = new Set(s); if (n.has(x.id)) n.delete(x.id); else n.add(x.id); return n; }); }} /></td>
                  <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{[x.contacto, x.cargo].filter(Boolean).join(" · ")}</div></td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                  <td className="px-3 py-2 text-xs">{[x.sector, x.ciudad].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-3 py-2 text-xs">{x.lista}</td>
                </tr>
              ))}
              {datos && !filas.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">{q ? "Nada coincide con el filtro." : "Nada en espera. Con «+ Añadir / importar» eliges sectores o contactos de Instagram y Maps y quedan aquí; desde aquí los subes a la cola manual."}</td></tr>}
              {!datos && <tr><td colSpan={5} className="px-3 py-6"><Skeleton className="h-8 w-full" /></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
          <span>{total ? `${(pag * tam + 1).toLocaleString("es-ES")}–${Math.min(total, (pag + 1) * tam).toLocaleString("es-ES")} de ${total.toLocaleString("es-ES")}` : "0 contactos"}</span>
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="outline" className="h-7 px-2" disabled={pag === 0} onClick={() => setPag(0)} title="Primera">«</Button>
            <Button size="sm" variant="outline" className="h-7 px-2" disabled={pag === 0} onClick={() => setPag(pag - 1)} title="Anterior">‹</Button>
            <span className="px-2">Página {pag + 1} de {paginas.toLocaleString("es-ES")}</span>
            <Button size="sm" variant="outline" className="h-7 px-2" disabled={pag >= paginas - 1} onClick={() => setPag(pag + 1)} title="Siguiente">›</Button>
            <Button size="sm" variant="outline" className="h-7 px-2" disabled={pag >= paginas - 1} onClick={() => setPag(paginas - 1)} title="Última">»</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ColaRobotPage() {
  const [d, setD] = useState<Cola | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try { setD(await apiComercial<Cola>("robot/cola")); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); const t = setInterval(() => void cargar(), 15000); return () => clearInterval(t); }, [cargar]);

  const [selM, setSelM] = useState<Set<string>>(new Set());
  const [selA, setSelA] = useState<Set<string>>(new Set());
  const [anadir, setAnadir] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const arrastrando = useRef<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const toggle = (s: Set<string>, id: string) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; };
  const accion = async (ruta: string, cuerpo: unknown, metodo: "POST" | "PUT" = "POST") => {
    setOcupado(true); setAviso(null);
    try { await apiComercial(ruta, { metodo, cuerpo }); await cargar(); }
    catch (e) { setAviso(e instanceof Error ? e.message : "No se pudo guardar"); } finally { setOcupado(false); }
  };
  const ordenar = (ids: string[]) => accion("robot/cola/orden", { ids }, "PUT");
  const moverSel = (como: "arriba" | "abajo" | "primero" | "ultimo") => {
    if (!d) return;
    const ids = d.manual.map((x) => x.id); const s = selM;
    if (!ids.some((x) => s.has(x))) return;
    let r = ids;
    if (como === "primero") r = [...ids.filter((x) => s.has(x)), ...ids.filter((x) => !s.has(x))];
    else if (como === "ultimo") r = [...ids.filter((x) => !s.has(x)), ...ids.filter((x) => s.has(x))];
    else if (como === "arriba") { r = [...ids]; for (let i = 1; i < r.length; i++) if (s.has(r[i]) && !s.has(r[i - 1])) [r[i - 1], r[i]] = [r[i], r[i - 1]]; }
    else { r = [...ids]; for (let i = r.length - 2; i >= 0; i--) if (s.has(r[i]) && !s.has(r[i + 1])) [r[i + 1], r[i]] = [r[i], r[i + 1]]; }
    void ordenar(r);
  };
  const soltar = (destino: string) => {
    const origen = arrastrando.current; arrastrando.current = null; setSobre(null);
    if (!d || !origen || origen === destino) return;
    const ids = d.manual.map((x) => x.id);
    const mueve = selM.has(origen) ? ids.filter((x) => selM.has(x)) : [origen];
    if (mueve.includes(destino)) return;
    const resto = ids.filter((x) => !mueve.includes(x));
    const pos = resto.indexOf(destino);
    const antes = ids.indexOf(origen) > ids.indexOf(destino);
    resto.splice(antes ? pos : pos + 1, 0, ...mueve);
    void ordenar(resto);
  };

  if (error) return <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>;
  if (!d) return <Skeleton className="h-64 w-full" />;
  const aprox = (n: number) => { const s = n * Math.max(d.config.pausa_seg, 150) ; const m = Math.round(s / 60); return m < 90 ? `${m} min` : `${(m / 60).toFixed(1)} h`; };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Cola de llamadas</h1>
        <p className="text-sm text-muted-foreground">A quién llamará el robot a continuación y a quién volverá a llamar más tarde. Se actualiza sola cada 15 segundos.</p>
      </div>
      <Aviso c={d} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Listos para llamar", d.total_listos, d.total_listos ? `≈ ${aprox(d.total_listos)} de trabajo` : ""], ["En espera / reintento", d.total_espera, "aún no toca llamarles"], ["Llamadas hoy", `${d.llamadas_hoy} / ${d.config.max_dia}`, `quedan ${d.quedan_hoy}`], ["En curso ahora", d.en_curso, `pausa entre llamadas ${d.config.pausa_seg} s`]].map(([t, v, s]) => (
          <div key={String(t)} className="rounded-xl border bg-card px-3 py-2 shadow-sm"><div className="text-xs text-muted-foreground">{t}</div><div className="text-xl font-semibold tabular-nums">{v}</div><div className="text-xs text-muted-foreground">{s}</div></div>
        ))}
      </div>

      {aviso && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{aviso}</p>}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center gap-2 pb-2">
          <CardTitle className="mr-auto text-sm">Cola manual · tiene prioridad ({d.manual.length})</CardTitle>
          {selM.size > 0 && (<>
            <span className="text-xs text-muted-foreground">{selM.size} elegidos</span>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => moverSel("primero")}>⏫ Al principio</Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => moverSel("arriba")}>▲ Subir</Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => moverSel("abajo")}>▼ Bajar</Button>
            <Button size="sm" variant="outline" disabled={ocupado} onClick={() => moverSel("ultimo")}>⏬ Al final</Button>
            <Button size="sm" variant="destructive" disabled={ocupado} onClick={() => { void accion("robot/cola/quitar", { ids: [...selM] }); setSelM(new Set()); }}>Quitar</Button>
          </>)}
          <Button size="sm" onClick={() => setAnadir(true)}>+ Añadir / importar</Button>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr>
              <th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Todos" checked={!!d.manual.length && d.manual.every((x) => selM.has(x.id))} onChange={(e) => setSelM(e.target.checked ? new Set(d.manual.map((x) => x.id)) : new Set())} /></th>
              <th className="px-3 py-2">#</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Lista</th><th className="px-3 py-2">Situación</th></tr></thead>
            <tbody>
              {d.manual.map((x, i) => {
                const espera = !x.bloqueo && x.disponible_desde && new Date(x.disponible_desde).getTime() > Date.now();
                return (
                  <tr key={x.id} draggable onDragStart={() => { arrastrando.current = x.id; }} onDragOver={(e) => { e.preventDefault(); setSobre(x.id); }} onDragLeave={() => setSobre((s) => (s === x.id ? null : s))} onDrop={() => soltar(x.id)} onDragEnd={() => { arrastrando.current = null; setSobre(null); }}
                    className={cn("cursor-grab border-b last:border-0", sobre === x.id && "bg-primary/10", selM.has(x.id) && "bg-muted/50")}>
                    <td className="px-3 py-2"><input type="checkbox" checked={selM.has(x.id)} onChange={() => setSelM((s) => toggle(s, x.id))} /></td>
                    <td className="px-3 py-2 text-xs text-muted-foreground tabular-nums">⋮⋮ {i + 1}</td>
                    <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{[x.contacto, x.cargo].filter(Boolean).join(" · ")}</div></td>
                    <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                    <td className="px-3 py-2 text-xs">{x.lista}</td>
                    <td className="px-3 py-2 text-xs">{x.bloqueo ? <span className="text-amber-700 dark:text-amber-400">⚠ {x.bloqueo} (se salta)</span> : espera ? `Espera · ${faltaPara(x.disponible_desde)}` : <span className="text-emerald-700 dark:text-emerald-400">Listo</span>}</td>
                  </tr>
                );
              })}
              {!d.manual.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Vacía. Añade contactos con «+ Añadir / importar» o sube alguno de la lista de abajo. Estos se llaman antes que el resto.</td></tr>}
            </tbody>
          </table>
          {d.manual.length > 1 && <p className="border-t px-3 py-1.5 text-xs text-muted-foreground">Arrastra las filas para cambiar el orden, o elige varias con las casillas y usa los botones.</p>}
        </CardContent>
      </Card>
      <DialogoAnadir abierto={anadir} onClose={() => setAnadir(false)} onHecho={() => void cargar()} />

      <Card>
        <CardHeader className="flex-row flex-wrap items-center gap-2 pb-2"><CardTitle className="mr-auto text-sm">Cola automática · siguientes en llamar {d.total_listos > 100 ? `(primeros 100 de ${d.total_listos})` : ""}</CardTitle>
          {selA.size > 0 && (<>
            <span className="text-xs text-muted-foreground">{selA.size} elegidos</span>
            <Button size="sm" disabled={ocupado} onClick={() => { void accion("robot/cola/anadir", { ids: [...selA], arriba: true }); setSelA(new Set()); }}>⏫ Pasar a la cola manual (primeros)</Button>
            <Button size="sm" variant="destructive" disabled={ocupado} onClick={() => { void accion("robot/cola/quitar", { ids: [...selA] }); setSelA(new Set()); }}>Quitar de la cola</Button>
          </>)}
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Todos" checked={!!d.cola.length && d.cola.every((x) => selA.has(x.id))} onChange={(e) => setSelA(e.target.checked ? new Set(d.cola.map((x) => x.id)) : new Set())} /></th><th className="px-3 py-2">#</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Sector · ciudad</th><th className="px-3 py-2">Lista</th><th className="px-3 py-2">Intentos</th></tr></thead>
            <tbody>
              {d.cola.map((x, i) => (
                <tr key={x.id} className={cn("border-b last:border-0", selA.has(x.id) && "bg-muted/50")}>
                  <td className="px-3 py-2"><input type="checkbox" checked={selA.has(x.id)} onChange={() => setSelA((s) => toggle(s, x.id))} /></td>
                  <td className="px-3 py-2 text-xs text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{[x.contacto, x.cargo].filter(Boolean).join(" · ")}</div></td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                  <td className="px-3 py-2 text-xs">{[x.sector, x.ciudad].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-3 py-2 text-xs">{x.lista}</td>
                  <td className="px-3 py-2 text-xs">{x.intentos ? `${x.intentos} (${x.estado === "no_contesta" ? "no contestó" : x.estado})` : "primera vez"}</td>
                </tr>
              ))}
              {!d.cola.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">{d.config.activo || d.total_espera ? "No hay nadie listo para llamar ahora mismo." : "No hay contactos listos. Elige las listas en Ajustes."}</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <MasTarde resumen={d.mas_tarde} onCambio={cargar} />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">En espera: se vuelve a llamar más tarde {d.total_espera > 100 ? `(primeros 100 de ${d.total_espera})` : ""}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Última llamada</th><th className="px-3 py-2">Vuelve a la cola</th></tr></thead>
            <tbody>
              {d.esperando.map((x) => (
                <tr key={x.id} className="border-b last:border-0">
                  <td className="max-w-56 px-3 py-2"><div className="truncate font-medium">{x.empresa}</div><div className="truncate text-xs text-muted-foreground">{x.lista}</div></td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{x.telefono}</td>
                  <td className="px-3 py-2 text-xs">{x.ultima_llamada ? fechaHora(x.ultima_llamada) : "—"}</td>
                  <td className="px-3 py-2 text-xs">{x.disponible_desde ? `${faltaPara(x.disponible_desde)} · ${fechaHora(x.disponible_desde)}` : "—"}</td>
                </tr>
              ))}
              {!d.esperando.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Nadie en espera.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {d.excluidos.length > 0 && <Quitados lista={d.excluidos} ocupado={ocupado} accion={accion} />}
    </div>
  );
}

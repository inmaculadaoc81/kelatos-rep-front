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

function DialogoAnadir({ abierto, onClose, onHecho }: { abierto: boolean; onClose: () => void; onHecho: () => void }) {
  const [modo, setModo] = useState<"buscar" | "importar">("buscar");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Hallado[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!abierto || modo !== "buscar" || q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => { apiComercial<{ contactos: Hallado[] }>("robot/cola/buscar", { params: { q: q.trim() } }).then((d) => setRes(d.contactos)).catch((e) => setMsg(e instanceof Error ? e.message : "Error")); }, 300);
    return () => clearTimeout(t);
  }, [q, abierto, modo]);
  const cerrar = () => { setQ(""); setRes([]); setSel(new Set()); setTexto(""); setMsg(null); onClose(); };
  const anadir = async (arriba: boolean) => {
    setOcupado(true); setMsg(null);
    try { await apiComercial("robot/cola/anadir", { metodo: "POST", cuerpo: { ids: [...sel], arriba } }); onHecho(); cerrar(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Error"); } finally { setOcupado(false); }
  };
  const importar = async () => {
    setOcupado(true); setMsg(null);
    try {
      const d = await apiComercial<{ anadidos: number; encontrados: number; creados: number; invalidos: string[] }>("robot/cola/importar", { metodo: "POST", cuerpo: { texto } });
      onHecho();
      setMsg(`Añadidos ${d.anadidos} (${d.encontrados} ya existían, ${d.creados} nuevos).${d.invalidos.length ? ` No válidos: ${d.invalidos.slice(0, 5).join(" | ")}${d.invalidos.length > 5 ? "…" : ""}` : ""}`);
      if (!d.invalidos.length) setTexto("");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Error"); } finally { setOcupado(false); }
  };
  return (
    <Dialog open={abierto} onOpenChange={(o) => { if (!o) cerrar(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Añadir a la cola manual</DialogTitle></DialogHeader>
        <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
          {(["buscar", "importar"] as const).map((m) => <button key={m} type="button" onClick={() => { setModo(m); setMsg(null); }} className={cn("flex-1 rounded-md px-3 py-1.5", modo === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground")}>{m === "buscar" ? "Buscar contactos" : "Importar teléfonos"}</button>)}
        </div>
        {modo === "buscar" ? (
          <div className="space-y-2">
            <Input autoFocus placeholder="Empresa, persona, teléfono, sector o ciudad (mín. 2 letras)…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="max-h-72 overflow-y-auto rounded-md border">
              {res.map((x) => (
                <label key={x.id} className={cn("flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm last:border-0 hover:bg-muted/40", x.en_cola && "opacity-50")}>
                  <input type="checkbox" disabled={x.en_cola} checked={sel.has(x.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(x.id)) n.delete(x.id); else n.add(x.id); return n; })} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.empresa}</span><span className="block truncate text-xs text-muted-foreground">{[x.contacto, x.sector, x.ciudad, x.lista].filter(Boolean).join(" · ")}</span></span>
                  <span className="text-xs whitespace-nowrap">{x.telefono}{x.en_cola ? " · ya en cola" : ""}</span>
                </label>
              ))}
              {!res.length && <p className="px-3 py-6 text-center text-sm text-muted-foreground">{q.trim().length < 2 ? "Escribe para buscar." : "Sin resultados."}</p>}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={!sel.size || ocupado} onClick={() => void anadir(false)}>Añadir al final ({sel.size})</Button>
              <Button disabled={!sel.size || ocupado} onClick={() => void anadir(true)}>Añadir al principio ({sel.size})</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Pega un contacto por línea: «teléfono», «empresa; teléfono» o «teléfono; empresa». Los de 9 cifras se toman como España (+34). Si el teléfono ya está en alguna lista se usa esa ficha; si no, se crea en la lista «Cola manual». Máx. 300 líneas.</p>
            <Textarea rows={9} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={"Taller López; 612345678\n+34 911 22 33 44\nPanadería Sol; +51 953 307 665"} />
            <div className="flex justify-end"><Button disabled={!texto.trim() || ocupado} onClick={() => void importar()}>Importar a la cola</Button></div>
          </div>
        )}
        {msg && <p className="rounded-md border bg-muted/40 p-2 text-sm">{msg}</p>}
      </DialogContent>
    </Dialog>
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
      {d.excluidos.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center gap-2 pb-2"><CardTitle className="mr-auto text-sm">Quitados de la cola ({d.excluidos.length}) · el robot no los llamará</CardTitle><Button size="sm" variant="outline" disabled={ocupado} onClick={() => void accion("robot/cola/restaurar", {})}>Devolver todos</Button></CardHeader>
          <CardContent className="p-0">
            {d.excluidos.map((x) => (
              <div key={x.id} className="flex items-center gap-2 border-t px-3 py-1.5 text-sm"><span className="min-w-0 flex-1 truncate">{x.empresa} <span className="text-xs text-muted-foreground">· {x.telefono} · {x.lista}</span></span><Button size="sm" variant="ghost" disabled={ocupado} onClick={() => void accion("robot/cola/restaurar", { ids: [x.id] })}>Devolver</Button></div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

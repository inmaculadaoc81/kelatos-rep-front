"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { DetalleLlamada, Puntuacion, RES, SENT, TEMP, duracion, fechaHora, resultadoDe, type FilaLlamada } from "../compartido";

const POR_PAGINA = 25;
type Pestanas = { todas: number; revisar: number; revisadas: number; reuniones: number; curso: number; sin_contestar: number; no_interesa: number };
const TABS: { k: string; t: string; ayuda: string }[] = [
  { k: "", t: "Todas", ayuda: "Todas las llamadas" },
  { k: "revisar", t: "🔥 Por revisar", ayuda: "Interesados o con buena temperatura que aún nadie ha contactado en persona, de más a menos interés" },
  { k: "reuniones", t: "📅 Reuniones", ayuda: "Han aceptado una reunión" },
  { k: "curso", t: "📞 Contactando ahora", ayuda: "Llamadas en curso" },
  { k: "sin_contestar", t: "No contestan", ayuda: "No contestó, buzón, colgó o fallida" },
  { k: "no_interesa", t: "No interesa", ayuda: "Dijeron que no o no era la persona" },
  { k: "revisadas", t: "✅ Ya contactados", ayuda: "Interesados que ya has marcado como contactados" },
];
interface Resumen {
  llamadas: number; contestadas: number; reuniones: number; interesados: number; calientes: number; tibios: number; frios: number; descartados: number;
  positivos: number; neutrales: number; negativos: number; puntuacion_media: number; coste: number; duracion_media: number;
}

function Dato({ t, v, sub, activo, onClick }: { t: string; v: string | number; sub?: string; activo?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className={cn("rounded-xl border bg-card px-3 py-2 text-left shadow-sm", onClick && "hover:bg-muted/40", activo && "ring-2 ring-primary")}>
      <div className="text-xs text-muted-foreground">{t}</div>
      <div className="text-xl font-semibold tabular-nums">{v}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </button>
  );
}

export default function RegistroRobotPage() {
  const [q, setQ] = useState("");
  const [grupo, setGrupo] = useState("");
  const [resultado, setResultado] = useState("");
  const [temperatura, setTemperatura] = useState("");
  const [sentimiento, setSentimiento] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState<{ total: number; llamadas: FilaLlamada[]; resumen: Resumen; pestanas: Pestanas } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ total: number; llamadas: FilaLlamada[]; resumen: Resumen; pestanas: Pestanas }>("robot/llamadas", { params: { q, grupo, resultado, temperatura, sentimiento, desde, hasta, limit: POR_PAGINA, offset: pagina * POR_PAGINA } });
      setDatos(d); setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, [q, grupo, resultado, temperatura, sentimiento, desde, hasta, pagina]);
  useEffect(() => { const t = setTimeout(() => void cargar(), q ? 300 : 0); return () => clearTimeout(t); }, [cargar, q]);
  useEffect(() => { const t = setInterval(() => void cargar(), 30000); return () => clearInterval(t); }, [cargar]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1;
  const cambia = (f: () => void) => { f(); setPagina(0); };
  const hayFiltros = !!(q || resultado || temperatura || sentimiento || desde || hasta);
  const r = datos?.resumen;
  const marcar = async (id: number, revisado: boolean) => {
    try { await apiComercial(`robot/llamadas/${id}/revisado`, { metodo: "POST", cuerpo: { revisado } }); await cargar(); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar"); }
  };
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "—");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Registro de llamadas</h1>
        <p className="text-sm text-muted-foreground">Todas las llamadas del robot con su resultado, la temperatura del contacto (según el interés y el tono de la conversación) y el resumen. Pulsa una para ver la conversación y la grabación.</p>
      </div>

      <div className="flex flex-wrap gap-1 border-b">
        {TABS.map((x) => {
          const n = datos?.pestanas?.[(x.k || "todas") as keyof Pestanas];
          return (
            <button key={x.k} type="button" title={x.ayuda} onClick={() => cambia(() => setGrupo(x.k))}
              className={cn("-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm whitespace-nowrap", grupo === x.k ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {x.t}{n !== undefined && <span className={cn("ml-1.5 rounded-full px-1.5 text-xs tabular-nums", x.k === "revisar" && n > 0 ? "bg-red-500/15 font-semibold text-red-700 dark:text-red-300" : "bg-muted")}>{n}</span>}
            </button>
          );
        })}
      </div>
      {grupo === "revisar" && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">Estas personas mostraron interés. Llámalas o escríbeles tú y pulsa «Ya contactado» para sacarlas de aquí.</p>}

      {r && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          <Dato t="Llamadas" v={r.llamadas} sub={`${pct(r.contestadas, r.llamadas)} contestadas`} />
          <Dato t="Reuniones" v={r.reuniones} sub={r.contestadas ? `${pct(r.reuniones, r.contestadas)} de las contestadas` : undefined} />
          <Dato t="Interesados" v={r.interesados} />
          <Dato t="🔥 Calientes" v={r.calientes} activo={temperatura === "caliente"} onClick={() => cambia(() => setTemperatura(temperatura === "caliente" ? "" : "caliente"))} />
          <Dato t="🌤️ Tibios" v={r.tibios} activo={temperatura === "tibio"} onClick={() => cambia(() => setTemperatura(temperatura === "tibio" ? "" : "tibio"))} />
          <Dato t="❄️ Fríos" v={r.frios} activo={temperatura === "frio"} onClick={() => cambia(() => setTemperatura(temperatura === "frio" ? "" : "frio"))} />
          <Dato t="Puntuación media" v={r.puntuacion_media || "—"} sub={`😊 ${r.positivos} · 😐 ${r.neutrales} · 😠 ${r.negativos}`} />
          <Dato t="Duración media" v={duracion(r.duracion_media)} sub={`Coste ${r.coste.toFixed(1)} c`} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-64" placeholder="Buscar empresa, teléfono o resumen…" value={q} onChange={(e) => cambia(() => setQ(e.target.value))} />
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={resultado} onChange={(e) => cambia(() => setResultado(e.target.value))} aria-label="Resultado">
          <option value="">Todos los resultados</option>
          {Object.entries(RES).map(([k, x]) => <option key={k} value={k}>{x.t}</option>)}
        </select>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={temperatura} onChange={(e) => cambia(() => setTemperatura(e.target.value))} aria-label="Temperatura">
          <option value="">Toda temperatura</option>
          {Object.entries(TEMP).map(([k, x]) => <option key={k} value={k}>{x.e} {x.t}</option>)}
        </select>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={sentimiento} onChange={(e) => cambia(() => setSentimiento(e.target.value))} aria-label="Tono">
          <option value="">Todo tono</option>
          {Object.entries(SENT).map(([k, x]) => <option key={k} value={k}>{x.e} {x.t}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">desde <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={desde} onChange={(e) => cambia(() => setDesde(e.target.value))} /></label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">hasta <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={hasta} onChange={(e) => cambia(() => setHasta(e.target.value))} /></label>
        {(hayFiltros || grupo) && <Button size="sm" variant="ghost" onClick={() => { setGrupo(""); setQ(""); setResultado(""); setTemperatura(""); setSentimiento(""); setDesde(""); setHasta(""); setPagina(0); }}>Quitar filtros</Button>}
      </div>
      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!datos && !error && <Skeleton className="h-64 w-full" />}
      {datos && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr><th className="px-3 py-2">Cuándo</th><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Resultado</th><th className="px-3 py-2">Temperatura</th><th className="px-3 py-2">Puntuación</th><th className="px-3 py-2">Tono</th><th className="px-3 py-2">Duración</th><th className="px-3 py-2">Resumen y siguiente paso</th><th className="px-3 py-2">Seguimiento</th></tr>
              </thead>
              <tbody>
                {datos.llamadas.map((f) => {
                  const res = resultadoDe(f.estado, f.resultado);
                  const tp = f.temperatura ? TEMP[f.temperatura] : null;
                  const st = f.sentimiento ? SENT[f.sentimiento] : null;
                  return (
                    <tr key={f.id} className="cursor-pointer border-b align-top last:border-0 hover:bg-muted/30" onClick={() => setAbierta(f.id)}>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{fechaHora(f.creada_en)}<div className="text-muted-foreground">{f.modo === "prueba" ? "prueba" : `intento ${f.intento}`}</div></td>
                      <td className="max-w-52 px-3 py-2"><div className="truncate font-medium">{f.empresa || "(prueba)"}</div><div className="truncate text-xs text-muted-foreground">{f.contacto ? `${f.contacto} · ` : ""}{f.telefono}</div></td>
                      <td className="px-3 py-2"><span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", res.c)}>{res.t}</span></td>
                      <td className="px-3 py-2">{tp ? <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", tp.c)}>{tp.e} {tp.t}</span> : <span className="text-xs text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2"><Puntuacion n={f.puntuacion} /></td>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{st ? <span className={st.c}>{st.e} {st.t}</span> : "—"}</td>
                      <td className="px-3 py-2 text-xs tabular-nums">{duracion(f.duracion_seg)}{f.coste ? <div className="text-muted-foreground">{f.coste.toFixed(1)} c</div> : null}</td>
                      <td className="max-w-md px-3 py-2 text-xs">
                        <div className="text-muted-foreground">{f.resumen || ""}</div>
                        {f.objecion && <div className="mt-0.5"><span className="text-muted-foreground">Objeción: </span>{f.objecion}</div>}
                        {f.siguiente_paso && <div className="mt-0.5 font-medium">→ {f.siguiente_paso}</div>}
                      </td>
                      <td className="px-3 py-2 text-xs whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {f.telefono && <a href={`tel:${f.telefono}`} className="block text-primary hover:underline">📞 {f.telefono}</a>}
                        {f.estado !== "en_curso" && (f.revisado
                          ? <button type="button" className="mt-1 text-emerald-700 hover:underline dark:text-emerald-400" onClick={() => void marcar(f.id, false)}>✅ Contactado · deshacer</button>
                          : <Button size="sm" variant="outline" className="mt-1 h-7 text-xs" onClick={() => void marcar(f.id, true)}>Ya contactado</Button>)}
                      </td>
                    </tr>
                  );
                })}
                {!datos.llamadas.length && <tr><td colSpan={9} className="px-3 py-10 text-center text-muted-foreground">No hay llamadas con esos filtros.</td></tr>}
              </tbody>
            </table>
            <div className="flex items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
              <span>{datos.total} llamadas</span>
              <Button size="sm" variant="outline" className="ml-auto h-7 text-xs" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
              <span>{pagina + 1} / {paginas}</span>
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={pagina >= paginas - 1} onClick={() => setPagina(pagina + 1)}>Siguiente</Button>
            </div>
          </CardContent>
        </Card>
      )}
      <DetalleLlamada id={abierta} onClose={() => setAbierta(null)} />
    </div>
  );
}

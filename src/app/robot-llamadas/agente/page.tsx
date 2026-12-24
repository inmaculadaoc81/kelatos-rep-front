"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiComercial } from "@/lib/comercial";

interface Agente { nombre: string; prompt: string; bienvenida: string; modelo: string; temperatura: number | null; max_tokens: number | null; duracion_max: number | null; silencio: number | null; voz: string; velocidad: number | null }
interface Version { en: string; por: string; nota?: string; prompt: string; bienvenida: string }
interface Propuesta { prompt: string; cambios: string[]; llamadas_analizadas: number }

const MARCADORES = ["{empresa}", "{nombre}", "{cargo}", "{sector}", "{ciudad}"];
const IDEAS = [
  "Que sea más breve y directa al presentarse",
  "Que suene más cercana y natural, menos de vendedora",
  "Que pregunte más por su problema antes de ofrecer nada",
  "Que gestione mejor las objeciones («no tengo tiempo», «ya tenemos algo»)",
  "Que insista menos y cierre antes si no hay interés",
];
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

export default function GuionAgentePage() {
  const [agente, setAgente] = useState<Agente | null>(null);
  const [historial, setHistorial] = useState<Version[]>([]);
  const [prompt, setPrompt] = useState("");
  const [bienvenida, setBienvenida] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [instruccion, setInstruccion] = useState("");
  const [usarLlamadas, setUsarLlamadas] = useState(true);
  const [pensando, setPensando] = useState(false);
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await apiComercial<{ agente: Agente; historial: Version[] }>("robot/agente");
      setAgente(d.agente); setHistorial(d.historial); setPrompt(d.agente.prompt); setBienvenida(d.agente.bienvenida); setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  const cambiado = !!agente && (prompt !== agente.prompt || bienvenida !== agente.bienvenida);
  const faltan = MARCADORES.filter((m) => agente?.prompt.includes(m) && !prompt.includes(m));

  async function guardar() {
    if (faltan.length) return toast.error(`Falta ${faltan.join(", ")} en el guion: el robot lo rellena con los datos de cada empresa`);
    if (!window.confirm("Se cambia el guion del robot en Bolna y se aplicará a las próximas llamadas. ¿Guardar?")) return;
    setGuardando(true);
    try {
      const d = await apiComercial<{ agente: Agente; historial: Version[] }>("robot/agente", { metodo: "PUT", cuerpo: { prompt, bienvenida, nota } });
      setAgente(d.agente); setHistorial(d.historial); setNota(""); toast.success("Guion guardado: ya lo usa el robot");
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo guardar"); }
    finally { setGuardando(false); }
  }

  async function mejorar() {
    setPensando(true); setPropuesta(null);
    try {
      const d = await apiComercial<Propuesta>("robot/agente/mejorar", { metodo: "POST", cuerpo: { prompt, instruccion, usar_llamadas: usarLlamadas } });
      setPropuesta(d);
    } catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo generar la propuesta"); }
    finally { setPensando(false); }
  }

  if (error) return <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>;
  if (!agente) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Guion del agente</h1>
        <p className="text-sm text-muted-foreground">Lo que dice y cómo se comporta el robot en las llamadas. Puedes escribirlo tú o pedirle a la IA que lo mejore. Nada cambia hasta que pulses «Guardar». Para probarlo, usa la llamada de prueba en <Link className="text-blue-600 underline dark:text-blue-400" href="/robot-llamadas/ajustes">Ajustes</Link>.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Frase de bienvenida</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              <Input value={bienvenida} onChange={(e) => setBienvenida(e.target.value)} maxLength={400} />
              <p className="text-xs text-muted-foreground">Es lo primero que dice al descolgar. Puede llevar {"{empresa}"} y {"{nombre}"}.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center justify-between text-sm"><span>Guion</span><span className="text-xs font-normal text-muted-foreground tabular-nums">{prompt.length} / 12000</span></CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={26} className="font-mono text-xs leading-relaxed" />
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                Datos que rellena solo en cada llamada:
                {MARCADORES.map((m) => <code key={m} className={prompt.includes(m) ? "rounded bg-muted px-1.5 py-0.5" : "rounded bg-destructive/10 px-1.5 py-0.5 text-destructive"}>{m}</code>)}
              </div>
              {faltan.length > 0 && <p className="text-xs text-destructive">Has quitado {faltan.join(", ")}. No se podrá guardar así.</p>}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Input className="max-w-xs" placeholder="Nota del cambio (opcional)" value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} />
                <Button disabled={!cambiado || guardando || prompt.trim().length < 200 || bienvenida.trim().length < 5} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar cambios"}</Button>
                {cambiado && <Button variant="ghost" onClick={() => { setPrompt(agente.prompt); setBienvenida(agente.bienvenida); }}>Descartar cambios</Button>}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Mejorar con IA</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Textarea value={instruccion} onChange={(e) => setInstruccion(e.target.value)} rows={4} placeholder="Qué quieres mejorar. Ej.: que no suene a robot, que sea más corta…" />
              <div className="flex flex-wrap gap-1">
                {IDEAS.map((i) => <button key={i} type="button" onClick={() => setInstruccion(i)} className="rounded-full border px-2 py-0.5 text-left text-xs text-muted-foreground hover:bg-muted">{i}</button>)}
              </div>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={usarLlamadas} onChange={(e) => setUsarLlamadas(e.target.checked)} /> Tener en cuenta las últimas llamadas (conversaciones reales)</label>
              <Button className="w-full" disabled={pensando || (!instruccion.trim() && !usarLlamadas)} onClick={() => void mejorar()}>{pensando ? "Pensando… (hasta 1 minuto)" : "Proponer una versión mejor"}</Button>
              {propuesta && (
                <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                  <div className="font-medium">Propuesta lista{propuesta.llamadas_analizadas ? ` (con ${propuesta.llamadas_analizadas} llamadas analizadas)` : ""}. Qué cambia:</div>
                  <ul className="list-disc space-y-0.5 pl-4">{propuesta.cambios.map((c, k) => <li key={k}>{c}</li>)}</ul>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => { setPrompt(propuesta.prompt); setPropuesta(null); toast.success("Cargada en el editor: revísala y pulsa «Guardar cambios»"); }}>Cargar en el editor</Button>
                    <Button size="sm" variant="ghost" onClick={() => setPropuesta(null)}>Descartar</Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Ajustes de voz (solo lectura)</CardTitle></CardHeader>
            <CardContent className="space-y-0.5 text-xs">
              <div>Voz: <strong>{agente.voz || "—"}</strong>{agente.velocidad ? ` · velocidad ${agente.velocidad}` : ""}</div>
              <div>Modelo: <strong>{agente.modelo || "—"}</strong>{agente.temperatura !== null ? ` · creatividad ${agente.temperatura}` : ""}</div>
              <div>Duración máxima: <strong>{agente.duracion_max ?? "—"} s</strong> · cuelga tras <strong>{agente.silencio ?? "—"} s</strong> de silencio</div>
              <p className="pt-1 text-muted-foreground">Estos se cambian en Bolna.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Versiones anteriores</CardTitle></CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {historial.length === 0 && <p className="text-muted-foreground">Aún no hay cambios guardados desde aquí.</p>}
              {historial.map((v, k) => (
                <div key={v.en + k} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <div className="min-w-0"><div className="font-medium">{fechaHora(v.en)} · {v.por.split("@")[0]}</div><div className="truncate text-muted-foreground">{v.nota || (k === historial.length - 1 ? "Versión original" : "Sin nota")}</div></div>
                  <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-xs" onClick={() => { setPrompt(v.prompt); setBienvenida(v.bienvenida); toast.success("Cargada en el editor: pulsa «Guardar cambios» para usarla"); }}>Recuperar</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

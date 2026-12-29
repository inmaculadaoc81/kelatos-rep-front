"use client";

import { useCallback, useEffect, useState } from "react";
import { Star1, Refresh2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Estado = "reseno" | "positiva_sin_resena" | "negativa" | "sin_respuesta";
type Fila = {
  origen: string; referencia: string; cliente: string; email: string; equipo: string; servicio: string; marca: string;
  enviado_en: string | null; respuesta: string | null; respondio_en: string | null; estado: Estado;
  resena: { ficha: string; estrellas: number | null; texto: string; fecha: string; autor: string; respondida: boolean } | null;
};
type Reporte = {
  ok: boolean; error?: string; generado_en: string;
  resumen: { enviados: number; respondieron: number; positivas: number; con_resena: number; positiva_sin_resena: number; negativas: number; sin_respuesta: number };
  fichas: { titulo: string; total: number }[]; filas: Fila[];
};

const ETIQUETA: Record<Estado, string> = { reseno: "Dejó reseña", positiva_sin_resena: "Positiva, sin reseña", negativa: "Respuesta mala", sin_respuesta: "No respondió" };
const COLOR: Record<Estado, string> = {
  reseno: "bg-green-500/10 text-green-700 dark:text-green-400", positiva_sin_resena: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  negativa: "bg-red-500/10 text-red-700 dark:text-red-400", sin_respuesta: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};
const RESP: Record<string, string> = { muy_bueno: "Muy bueno", bueno: "Bueno", malo: "Malo", muy_malo: "Muy malo" };

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }) : "—");

function Estrellas({ n }: { n: number | null }) {
  if (!n) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap" title={`${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star1 key={i} className={cn("size-3.5", i <= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />)}
    </span>
  );
}

export function PestanaGoogle({ recargar }: { recargar: number }) {
  const [datos, setDatos] = useState<Reporte | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<"todos" | Estado>("todos");
  const [q, setQ] = useState("");

  const cargar = useCallback(async (forzar: boolean) => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch(`/api/resenas/google${forzar ? "?actualizar=1" : ""}`, { cache: "no-store" });
      const d = (await res.json()) as Reporte;
      if (!d.ok) throw new Error(d.error || "Error desconocido");
      setDatos(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(recargar > 0); }, [cargar, recargar]);

  const r = datos?.resumen;
  const busca = q.trim().toLowerCase();
  const filas = (datos?.filas ?? []).filter((f) => (filtro === "todos" || f.estado === filtro) && (!busca || `${f.cliente} ${f.email} ${f.referencia}`.toLowerCase().includes(busca)));

  const chip = (k: "todos" | Estado, t: string, n?: number) => (
    <button key={k} onClick={() => setFiltro(k)} className={cn("rounded-md border px-2.5 py-1 text-xs", filtro === k ? "border-amber-500 bg-amber-500/10 font-medium" : "text-muted-foreground hover:text-foreground")}>
      {t}{n !== undefined ? ` (${n})` : ""}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {chip("todos", "Todos", r?.enviados)}
        {chip("reseno", "Dejó reseña", r?.con_resena)}
        {chip("positiva_sin_resena", "Positiva, sin reseña", r?.positiva_sin_resena)}
        {chip("negativa", "Respuesta mala", r?.negativas)}
        {chip("sin_respuesta", "No respondió", r?.sin_respuesta)}
        <Input className="ml-auto h-8 w-56" placeholder="Buscar cliente o correo…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="outline" size="icon" className="size-8" title="Volver a leer Google" disabled={cargando} onClick={() => cargar(true)}><Refresh2 className="size-4" /></Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Clientes a los que se envió la encuesta por correo (últimos 120 días) cruzados por nombre con las reseñas de las fichas de Google.
        Si no sale reseña, puede que la dejaran con otro nombre. {datos && <>Fichas leídas: {datos.fichas.map((f) => `${f.titulo.split(" ")[0]} ${f.total}`).join(" · ")}.</>}
      </p>
      {error && <p className="rounded-md border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-400">{error}</p>}
      {cargando && !datos ? <Skeleton className="h-64 w-full" /> : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead><TableHead>Enviado</TableHead><TableHead>Servicio</TableHead><TableHead>Encuesta</TableHead>
                <TableHead>Estado</TableHead><TableHead>Estrellas</TableHead><TableHead>Ficha</TableHead><TableHead>Qué dejó</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.origen + f.referencia}>
                  <TableCell className="max-w-48 text-sm"><p className="truncate font-medium" title={f.cliente}>{f.cliente || "—"}</p><p className="truncate text-xs text-muted-foreground" title={f.email}>{f.email}</p></TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{fecha(f.enviado_en)}</TableCell>
                  <TableCell className="text-sm">{f.servicio} <span className="text-xs text-muted-foreground">{f.referencia}</span></TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{f.respuesta ? RESP[f.respuesta] || f.respuesta : "—"}</TableCell>
                  <TableCell><span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", COLOR[f.estado])}>{ETIQUETA[f.estado]}</span></TableCell>
                  <TableCell><Estrellas n={f.resena?.estrellas ?? null} /></TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{f.resena ? `${f.resena.ficha.split(" ")[0]} · ${fecha(f.resena.fecha)}` : f.marca}</TableCell>
                  <TableCell className="max-w-md text-sm">{f.resena ? (f.resena.texto ? <p className="line-clamp-3 whitespace-pre-wrap" title={f.resena.texto}>{f.resena.texto}</p> : <span className="text-xs text-muted-foreground">Solo estrellas, sin texto</span>) : "—"}</TableCell>
                </TableRow>
              ))}
              {!filas.length && <TableRow><TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">Nada que mostrar con este filtro.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

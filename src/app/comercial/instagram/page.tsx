"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, SearchNormal1 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";

interface LeadInstagram {
  n: number;
  nota: number;
  usuario: string;
  nombre: string;
  tipo?: string;
  nicho?: string;
  pais?: string;
  email?: string;
  telefono?: string;
  whatsapp?: string;
  web?: string;
  direccion?: string;
  comentario?: string;
  comentario_url?: string;
  reel?: string;
  creador?: string;
  mensaje?: string;
  contactar?: string;
  seguidores?: string;
  oficio?: string;
  bio?: string;
  otros_emails?: string;
  otros_telefonos?: string;
  pidio_palabra?: string;
  fecha_comentario?: string;
  perfil?: string;
}
interface Respuesta { ok: boolean; origen: string | null; importado: string | null; actualizado_en: string | null; leads: LeadInstagram[] }

const colorNota = (n: number) => (n >= 60 ? "bg-green-500/10 text-green-700 dark:text-green-400" : n >= 30 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300");

function Dato({ etiqueta, valor }: { etiqueta: string; valor?: string }) {
  if (!valor) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm break-words">{valor}</dd>
    </div>
  );
}

function fechaOrden(f?: string): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/.exec(f || "");
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0;
}

/** Cuentas de Instagram que comentaron una palabra en los reels de las marcas de automatizaciones (hoja «Leads_Instagram_Kelatos»). Solo lectura. */
export default function LeadsInstagramPage() {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscar, setBuscar] = useState("");
  const [creador, setCreador] = useState("");
  const [soloContacto, setSoloContacto] = useState(false);
  const [orden, setOrden] = useState<"nota" | "reciente">("nota");
  const [abierto, setAbierto] = useState<LeadInstagram | null>(null);

  useEffect(() => {
    let vivo = true;
    apiComercial<Respuesta>("leads-instagram")
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, []);

  const creadores = useMemo(() => [...new Set((datos?.leads ?? []).map((l) => l.creador).filter(Boolean) as string[])], [datos]);

  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const f = (datos?.leads ?? []).filter((l) => {
      if (creador && l.creador !== creador) return false;
      if (soloContacto && !(l.email || l.telefono || l.whatsapp)) return false;
      if (!q) return true;
      return [l.usuario, l.nombre, l.pais, l.nicho, l.tipo, l.comentario, l.email, l.telefono, l.bio].some((v) => (v || "").toLowerCase().includes(q));
    });
    return f.sort((a, b) => (orden === "nota" ? b.nota - a.nota || a.n - b.n : fechaOrden(b.fecha_comentario) - fechaOrden(a.fecha_comentario)));
  }, [datos, buscar, creador, soloContacto, orden]);

  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); toast.success("Copiado"); } catch { toast.error("No se pudo copiar"); }
  }

  const conContacto = (datos?.leads ?? []).filter((l) => l.email || l.telefono || l.whatsapp).length;

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Leads de Instagram</h1>
        <p className="text-sm text-muted-foreground">Cuentas que han comentado una palabra en los reels de las marcas de automatizaciones. Sirve para saber qué contactos hay y por dónde escribirles.</p>
      </div>

      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!datos && !error && <Skeleton className="h-64 w-full" />}

      {datos && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <SearchNormal1 className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar por usuario, nombre, país…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
            </div>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={creador} onChange={(e) => setCreador(e.target.value)}>
              <option value="">Todos los reels</option>
              {creadores.map((c) => <option key={c} value={c}>@{c}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={soloContacto} onChange={(e) => setSoloContacto(e.target.checked)} /> Solo con email o teléfono</label>
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={orden} onChange={(e) => setOrden(e.target.value as "nota" | "reciente")}>
              <option value="nota">Mejor nota primero</option>
              <option value="reciente">Comentario más reciente</option>
            </select>
            <span className="ml-auto text-xs text-muted-foreground">{lista.length} de {datos.leads.length} · {conContacto} con email o teléfono{datos.actualizado_en ? ` · actualizado ${new Date(datos.actualizado_en).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (se actualiza sola cada 30 min)` : ""}</span>
          </div>

          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Nota</th><th className="px-3 py-2">Cuenta</th><th className="px-3 py-2">Tipo / nicho</th><th className="px-3 py-2">País</th>
                  <th className="px-3 py-2">Contacto</th><th className="px-3 py-2">Comentó</th><th className="px-3 py-2">Reel</th><th className="px-3 py-2">Seguidores</th><th className="px-3 py-2">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((l) => (
                  <tr key={l.usuario} className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => setAbierto(l)}>
                    <td className="px-3 py-2"><span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(l.nota))}>{l.nota}</span></td>
                    <td className="max-w-56 px-3 py-2"><div className="truncate font-medium" title={l.nombre}>{l.nombre}</div><div className="text-xs text-muted-foreground">{l.usuario}</div></td>
                    <td className="max-w-44 px-3 py-2"><div className="truncate">{l.tipo || "—"}</div><div className="truncate text-xs text-muted-foreground">{l.nicho || ""}</div></td>
                    <td className="whitespace-nowrap px-3 py-2">{l.pais || "—"}</td>
                    <td className="max-w-52 px-3 py-2"><div className="truncate">{l.email || "—"}</div><div className="text-xs text-muted-foreground">{l.telefono || ""}</div></td>
                    <td className="px-3 py-2">{l.comentario || "—"}{l.pidio_palabra === "sí" && <span className="ml-1 text-xs text-green-600">✓ palabra</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2">{l.creador ? `@${l.creador}` : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{l.seguidores || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs">{l.fecha_comentario || "—"}</td>
                  </tr>
                ))}
                {!lista.length && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">No hay leads con esos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog open={abierto != null} onOpenChange={(o) => { if (!o) setAbierto(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {abierto && (
            <>
              <DialogTitle>{abierto.nombre}</DialogTitle>
              <DialogDescription>{abierto.usuario} · nota {abierto.nota}</DialogDescription>
              <dl className="grid grid-cols-2 gap-3">
                <Dato etiqueta="Tipo de cuenta" valor={abierto.tipo} />
                <Dato etiqueta="Nicho" valor={abierto.nicho} />
                <Dato etiqueta="Oficio" valor={abierto.oficio} />
                <Dato etiqueta="País" valor={abierto.pais} />
                <Dato etiqueta="Email" valor={abierto.email} />
                <Dato etiqueta="Teléfono" valor={abierto.telefono} />
                <Dato etiqueta="WhatsApp" valor={abierto.whatsapp} />
                <Dato etiqueta="Web" valor={abierto.web} />
                <Dato etiqueta="Dirección" valor={abierto.direccion} />
                <Dato etiqueta="Otros emails" valor={abierto.otros_emails} />
                <Dato etiqueta="Otros teléfonos" valor={abierto.otros_telefonos} />
                <Dato etiqueta="Seguidores" valor={abierto.seguidores} />
                <Dato etiqueta="Cómo contactar" valor={abierto.contactar} />
                <Dato etiqueta="Comentó" valor={abierto.comentario} />
                <Dato etiqueta="Fecha del comentario" valor={abierto.fecha_comentario} />
                <Dato etiqueta="Reel de" valor={abierto.creador ? `@${abierto.creador}` : undefined} />
              </dl>
              {abierto.bio && <p className="rounded-md bg-muted/40 p-2 text-sm"><span className="text-xs text-muted-foreground">Bio: </span>{abierto.bio}</p>}
              {abierto.mensaje && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Mensaje sugerido</p>
                  <p className="rounded-md border p-2 text-sm">{abierto.mensaje}</p>
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={() => copiar(abierto.mensaje!)}><Copy className="size-4" /> Copiar mensaje</Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {abierto.perfil && <Button size="sm" nativeButton={false} render={<a href={abierto.perfil} target="_blank" rel="noreferrer" />}>Abrir perfil</Button>}
                {abierto.comentario_url && <Button size="sm" variant="outline" nativeButton={false} render={<a href={abierto.comentario_url} target="_blank" rel="noreferrer" />}>Ver comentario</Button>}
                {abierto.reel && <Button size="sm" variant="outline" nativeButton={false} render={<a href={abierto.reel} target="_blank" rel="noreferrer" />}>Ver reel</Button>}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

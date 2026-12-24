"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial } from "@/lib/comercial";
import { cn } from "@/lib/utils";
import { AnadirDato, FichaContacto, confirmarDoble, type InfoContacto, type TipoDato } from "../../ficha-contacto";

interface Contacto {
  id: number; usuario: string; nombre: string | null; comentario: string | null; fecha: string | null; enlace_comentario: string | null; tipo: string | null; pais: string | null;
  nota: number; motivo: string | null; info: InfoContacto; shortcode: string; reel_autor: string | null; info_estado: string | null;
}
const colorNota = (n: number) => (n >= 60 ? "bg-green-500/10 text-green-700 dark:text-green-400" : n >= 35 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300");
const fechaCorta = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "");

export default function SinContactoPage() {
  const [lista, setLista] = useState<Contacto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fichaId, setFichaId] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    try { const d = await apiComercial<{ contactos: Contacto[] }>("ig/sin-contacto"); setLista(d.contactos); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar"); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  async function accion(ruta: string, id: number, ok: string, cuerpo?: Record<string, unknown>) {
    setOcupado(id);
    try { await apiComercial(ruta, { metodo: "POST", cuerpo: cuerpo ?? {} }); toast.success(ok); await cargar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo"); }
    finally { setOcupado(null); }
  }
  async function anadirDato(id: number, tipo: TipoDato, valor: string, etiqueta: string): Promise<boolean> {
    try { await apiComercial(`ig/contactos/${id}/dato`, { metodo: "POST", cuerpo: { tipo, valor, etiqueta } }); toast.success("Dato añadido: si es teléfono o email, pasa solo a Reels virales"); await cargar(); return true; }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo añadir"); return false; }
  }
  async function quitarDato(id: number, tipo: TipoDato, valor: string) {
    try { await apiComercial(`ig/contactos/${id}/dato-quitar`, { metodo: "POST", cuerpo: { tipo, valor } }); await cargar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "No se pudo quitar"); }
  }
  const descartar = (c: Contacto) => { if (confirmarDoble(`¿Descartar a @${c.usuario}?`, "¿Seguro? Lo encontrarás en «Descartados» dentro de Reels virales.")) void accion(`ig/contactos/${c.id}/descartar`, c.id, "Descartado", { descartar: true }); };

  const c = (lista ?? []).find((x) => x.id === fichaId);
  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg leading-tight font-semibold">Instagram · Sin contacto</h1>
        <p className="text-sm text-muted-foreground">Cuentas interesantes de los reels a las que ya se les buscó la información y no se encontró ningún email, teléfono ni WhatsApp (aunque tengan web o bio). Aquí no se mezclan con los leads. Si añades un dato a mano en la ficha, vuelven solas a Reels virales.</p>
      </div>
      {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {!lista && !error && <Skeleton className="h-40 w-full" />}
      {lista && (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2">Nota</th><th className="px-3 py-2">Usuario</th><th className="px-3 py-2">Comentario</th><th className="px-3 py-2">Tipo · país</th><th className="px-3 py-2">Qué se encontró</th><th className="px-3 py-2" /></tr>
            </thead>
            <tbody>
              {lista.map((x) => (
                <tr key={x.id} className="cursor-pointer border-b align-top last:border-0 hover:bg-muted/30" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) setFichaId(x.id); }}>
                  <td className="px-3 py-2"><span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium tabular-nums", colorNota(x.nota))}>{x.nota}</span></td>
                  <td className="max-w-52 px-3 py-2">
                    <a className="font-medium hover:underline" href={`https://www.instagram.com/${x.usuario}/`} target="_blank" rel="noreferrer">@{x.usuario}</a>
                    <div className="truncate text-xs text-muted-foreground">{x.nombre}</div>
                    {x.reel_autor && <div className="text-xs text-muted-foreground">Reel de @{x.reel_autor}</div>}
                  </td>
                  <td className="max-w-64 px-3 py-2"><div className="line-clamp-2" title={x.comentario || ""}>{x.comentario || "—"}</div><div className="text-xs text-muted-foreground">{fechaCorta(x.fecha)}</div></td>
                  <td className="px-3 py-2 text-xs"><div>{x.tipo || "—"}</div><div className="text-muted-foreground">{x.pais || ""}</div></td>
                  <td className="min-w-64 max-w-96 px-3 py-2 text-xs"><FichaContacto i={x.info || {}} /></td>
                  <td className="px-3 py-2">
                    <div className="flex flex-col items-end gap-1">
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setFichaId(x.id)}>Ver ficha</Button>
                      <Button size="sm" variant="outline" className="h-6 px-2 text-xs" disabled={ocupado === x.id} onClick={() => accion(`ig/contactos/${x.id}/enriquecer`, x.id, "Buscando de nuevo… volverá aquí si sigue sin datos")}>Buscar otra vez</Button>
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-muted-foreground" disabled={ocupado === x.id} onClick={() => descartar(x)}>Descartar</Button>
                      <Button size="sm" className="h-6 px-2 text-xs" disabled={ocupado === x.id} onClick={() => accion(`ig/contactos/${x.id}/lead`, x.id, "Lead creado")}>Crear lead</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">No hay ninguno: todos los que se han buscado tienen algún contacto.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!c} onOpenChange={(o) => { if (!o) setFichaId(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {c && (
            <>
              <DialogTitle><a className="hover:underline" href={`https://www.instagram.com/${c.usuario}/`} target="_blank" rel="noreferrer">@{c.usuario}</a></DialogTitle>
              <DialogDescription>{[c.nombre, c.tipo, c.pais].filter(Boolean).join(" · ") || "Cuenta sin datos de contacto"}</DialogDescription>
              <div className="space-y-1 rounded-md border p-3 text-sm">
                <div className="text-xs font-medium text-muted-foreground">Comentó{c.fecha ? ` · ${fechaCorta(c.fecha)}` : ""}</div>
                <div>{c.comentario || "—"}</div>
                {c.motivo && <div className="text-xs text-muted-foreground">Por qué: {c.motivo}</div>}
              </div>
              <div className="text-xs">
                <FichaContacto i={c.info || {}} quitar={(tp, v) => void quitarDato(c.id, tp, v)} />
                <div className="mt-2"><AnadirDato onAnadir={(tp, v, et) => anadirDato(c.id, tp, v, et)} /></div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

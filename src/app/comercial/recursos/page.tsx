"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Add, Copy, DocumentText, Edit2, Global, SearchNormal1, Trash } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/components/confirm-provider";
import { apiComercial, type Recurso } from "@/lib/comercial";
import { cn } from "@/lib/utils";

type Borrador = { id?: string; tipo: Recurso["tipo"]; titulo: string; contenido: string };

/** Mis recursos: enlaces y textos que cada persona guarda para tenerlos a mano mientras llama. Solo ella los ve. */
export default function RecursosPage() {
  const confirmar = useConfirm();
  const [recursos, setRecursos] = useState<Recurso[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscar, setBuscar] = useState("");
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiComercial<{ recursos: Recurso[] }>("recursos")
      .then((d) => { if (vivo) setRecursos(d.recursos); })
      .catch((e) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo cargar"); });
    return () => { vivo = false; };
  }, []);

  const abrir = (b: Borrador) => { setErrorForm(null); setBorrador(b); };

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!borrador) return;
    if (!borrador.titulo.trim()) return setErrorForm("Ponle un título");
    if (!borrador.contenido.trim()) return setErrorForm(borrador.tipo === "enlace" ? "Pega el enlace" : "Escribe el texto");
    setGuardando(true);
    setErrorForm(null);
    try {
      const d = await apiComercial<{ recursos: Recurso[] }>("recursos", { metodo: "POST", cuerpo: borrador });
      setRecursos(d.recursos);
      setBorrador(null);
      toast.success("Recurso guardado");
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(r: Recurso) {
    if (!(await confirmar(`¿Borrar «${r.titulo}»?`, { titulo: "Borrar recurso" }))) return;
    try {
      const d = await apiComercial<{ recursos: Recurso[] }>("recursos/borrar", { metodo: "POST", cuerpo: { id: r.id } });
      setRecursos(d.recursos);
      toast.success("Recurso borrado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo borrar");
    }
  }

  async function copiar(r: Recurso) {
    try {
      await navigator.clipboard.writeText(r.contenido);
      toast.success(r.tipo === "enlace" ? "Enlace copiado" : "Texto copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  const q = buscar.trim().toLowerCase();
  const visibles = (recursos || []).filter((r) => !q || `${r.titulo} ${r.contenido}`.toLowerCase().includes(q));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Mis recursos</h1>
          <p className="text-sm text-muted-foreground">Enlaces, mensajes y notas para tener a mano. Son tuyos: solo tú los ves en el panel.</p>
        </div>
        <Button className="gap-1.5" onClick={() => abrir({ tipo: "enlace", titulo: "", contenido: "" })}><Add className="size-4" /> Nuevo recurso</Button>
      </div>

      {(recursos?.length ?? 0) > 3 && (
        <div className="relative w-full max-w-sm">
          <SearchNormal1 className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Buscar en mis recursos" aria-label="Buscar en mis recursos" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>
      )}

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
      ) : !recursos ? (
        <Skeleton className="h-40 w-full" />
      ) : visibles.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {recursos.length === 0 ? "Todavía no has guardado nada. Por ejemplo: el enlace de tu página, una presentación en Drive o el mensaje que sueles enviar." : "Nada coincide con la búsqueda."}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibles.map((r) => (
            <li key={r.id} data-recurso={r.titulo} className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3.5 shadow-sm">
              <div className="flex items-start gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  {r.tipo === "enlace" ? <Global className="size-4" /> : <DocumentText className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold break-words">{r.titulo}</h2>
                  <div className="text-xs text-muted-foreground">{r.tipo === "enlace" ? "Enlace" : "Texto"}</div>
                </div>
                <Button size="icon-sm" variant="ghost" onClick={() => abrir({ id: r.id, tipo: r.tipo, titulo: r.titulo, contenido: r.contenido })} title="Editar" aria-label={`Editar ${r.titulo}`}><Edit2 className="size-3.5" /></Button>
                <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => borrar(r)} title="Borrar" aria-label={`Borrar ${r.titulo}`}><Trash className="size-3.5" /></Button>
              </div>
              {r.tipo === "enlace" && /^https?:\/\//i.test(r.contenido) ? (
                <a href={r.contenido} target="_blank" rel="noreferrer" className="text-sm break-all text-primary hover:underline">{r.contenido}</a>
              ) : (
                <p className="line-clamp-6 text-sm break-words whitespace-pre-wrap">{r.contenido}</p>
              )}
              <Button size="sm" variant="outline" className="mt-auto w-fit gap-1.5" onClick={() => copiar(r)} aria-label={`Copiar ${r.titulo}`}><Copy className="size-3.5" /> Copiar</Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!borrador} onOpenChange={(o) => { if (!o && !guardando) setBorrador(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {borrador && (
            <>
              <DialogTitle>{borrador.id ? "Editar recurso" : "Nuevo recurso"}</DialogTitle>
              <DialogDescription>Un enlace (tu web, un documento en Drive…) o un texto que quieras copiar rápido.</DialogDescription>
              <form onSubmit={guardar} className="space-y-3" noValidate>
                <div className="flex w-fit rounded-md border p-0.5" role="group" aria-label="Tipo de recurso">
                  {(["enlace", "texto"] as const).map((t) => (
                    <button key={t} type="button" aria-pressed={borrador.tipo === t} onClick={() => setBorrador({ ...borrador, tipo: t })} className={cn("rounded px-3 py-1 text-sm", borrador.tipo === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {t === "enlace" ? "Enlace" : "Texto"}
                    </button>
                  ))}
                </div>
                <div>
                  <label htmlFor="re-titulo" className="mb-1 block text-xs text-muted-foreground">Título *</label>
                  <Input id="re-titulo" value={borrador.titulo} maxLength={120} onChange={(e) => setBorrador({ ...borrador, titulo: e.target.value })} autoFocus />
                </div>
                <div>
                  <label htmlFor="re-contenido" className="mb-1 block text-xs text-muted-foreground">{borrador.tipo === "enlace" ? "Enlace *" : "Texto *"}</label>
                  {borrador.tipo === "enlace" ? (
                    <Input id="re-contenido" value={borrador.contenido} maxLength={4000} inputMode="url" placeholder="https://…" onChange={(e) => setBorrador({ ...borrador, contenido: e.target.value })} />
                  ) : (
                    <Textarea id="re-contenido" value={borrador.contenido} maxLength={4000} className="min-h-40" onChange={(e) => setBorrador({ ...borrador, contenido: e.target.value })} />
                  )}
                </div>
                {errorForm && <p role="alert" className="text-sm text-destructive">{errorForm}</p>}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setBorrador(null)} disabled={guardando}>Cancelar</Button>
                  <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

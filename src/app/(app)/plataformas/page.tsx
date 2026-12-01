"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Add, Edit2, ExportSquare, Global, Lock, SearchNormal1, Trash } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface Plataforma { id: number; nombre: string; url: string; categoria: string; descripcion: string | null; responsable: string | null; solo_admin: boolean }
interface Formulario { id?: number; nombre: string; url: string; categoria: string; descripcion: string; responsable: string; soloAdmin: boolean }

const VACIO: Formulario = { nombre: "", url: "", categoria: "", descripcion: "", responsable: "", soloAdmin: true };
const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const dominio = (url: string) => { try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; } };

export default function PlataformasPage() {
  const [lista, setLista] = useState<Plataforma[] | null>(null);
  const [puedeEditar, setPuedeEditar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [form, setForm] = useState<Formulario | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [quitar, setQuitar] = useState<Plataforma | null>(null);
  const [segundoPaso, setSegundoPaso] = useState(false);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vivo = true;
    fetch("/api/plataformas")
      .then((r) => r.json())
      .then((d) => {
        if (!vivo) return;
        if (!d.ok) throw new Error(d.error || "No se pudo cargar");
        setLista(d.plataformas); setPuedeEditar(!!d.puedeEditar); setError(null);
      })
      .catch((e) => { if (vivo) { setError(e instanceof Error ? e.message : "No se pudo cargar"); setLista([]); } });
    return () => { vivo = false; };
  }, [recarga]);

  const cargar = useCallback(() => setRecarga((n) => n + 1), []);
  const categorias = [...new Set((lista ?? []).map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, "es"));
  const texto = sinTildes(busca.trim());
  const visibles = (lista ?? []).filter((p) => (!categoria || p.categoria === categoria) && (!texto || sinTildes(`${p.nombre} ${p.url} ${p.categoria} ${p.descripcion ?? ""} ${p.responsable ?? ""}`).includes(texto)));

  async function enviar(url: string, metodo: string, cuerpo?: object) {
    const r = await fetch(url, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo ?? {}) });
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || "No se pudo guardar");
  }

  async function guardar() {
    if (!form || guardando) return;
    if (!form.nombre.trim() || !form.url.trim() || !form.categoria.trim()) return void toast.error("Pon el nombre, el enlace y la categoría");
    setGuardando(true);
    try {
      await enviar(form.id ? `/api/plataformas/${form.id}` : "/api/plataformas", form.id ? "PATCH" : "POST", form);
      toast.success(form.id ? "Plataforma actualizada" : "Plataforma añadida");
      setForm(null); cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar() {
    if (!quitar || guardando) return;
    setGuardando(true);
    try {
      await enviar(`/api/plataformas/${quitar.id}`, "DELETE");
      toast.success("Plataforma quitada de la lista");
      setQuitar(null); cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo eliminar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Global className="size-5" /></span>
          <div>
            <h1 className="text-xl font-bold">Plataformas</h1>
            <p className="text-sm text-muted-foreground">Enlaces de las plataformas que usamos. Aquí no se guardan contraseñas.</p>
          </div>
        </div>
        {puedeEditar && <Button className="gap-1.5" onClick={() => setForm(VACIO)}><Add className="size-4" /> Añadir plataforma</Button>}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 shadow-sm">
        <div className="relative">
          <SearchNormal1 className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar plataforma…" className="w-64 pl-8" aria-label="Buscar plataforma" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["", ...categorias].map((c) => (
            <button key={c || "todas"} type="button" onClick={() => setCategoria(c)} aria-pressed={categoria === c}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", categoria === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {c || "Todas"}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      {lista === null && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>}
      {lista !== null && !error && visibles.length === 0 && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No hay plataformas con esos filtros.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((p) => (
          <article key={p.id} className="flex flex-col rounded-xl border bg-card p-3.5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold" title={p.nombre}>{p.nombre}</h2>
                <p className="truncate text-xs text-muted-foreground" title={p.url}>{dominio(p.url)}</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{p.categoria}</span>
            </div>
            {p.descripcion && <p className="mt-2 text-sm text-muted-foreground">{p.descripcion}</p>}
            {p.responsable && <p className="mt-1 text-xs text-muted-foreground">La administra: {p.responsable}</p>}
            <div className="mt-auto flex items-center gap-1.5 pt-3">
              <Button size="sm" className="h-8 gap-1.5" nativeButton={false} render={<a href={p.url} target="_blank" rel="noopener noreferrer" />}>
                Abrir <ExportSquare className="size-3.5" />
              </Button>
              {p.solo_admin && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400"><Lock className="size-3" /> Solo administradores</span>}
              {puedeEditar && (
                <span className="ml-auto flex gap-1">
                  <Button size="icon-sm" variant="ghost" title="Editar" aria-label={`Editar ${p.nombre}`} onClick={() => setForm({ id: p.id, nombre: p.nombre, url: p.url, categoria: p.categoria, descripcion: p.descripcion ?? "", responsable: p.responsable ?? "", soloAdmin: p.solo_admin })}><Edit2 className="size-4" /></Button>
                  <Button size="icon-sm" variant="ghost" className="text-destructive" title="Quitar" aria-label={`Quitar ${p.nombre}`} onClick={() => { setQuitar(p); setSegundoPaso(false); }}><Trash className="size-4" /></Button>
                </span>
              )}
            </div>
          </article>
        ))}
      </div>

      {form && (
        <Dialog open onOpenChange={(o) => { if (!o && !guardando) setForm(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle>{form.id ? "Editar plataforma" : "Añadir plataforma"}</DialogTitle>
            <DialogDescription>Pon solo la dirección. Las contraseñas y claves no se guardan aquí.</DialogDescription>
            <div className="space-y-3">
              <div className="space-y-1"><Label htmlFor="plNombre">Nombre *</Label><Input id="plNombre" value={form.nombre} maxLength={120} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="plUrl">Enlace *</Label><Input id="plUrl" value={form.url} maxLength={500} placeholder="https://…" onChange={(e) => setForm({ ...form, url: e.target.value })} /></div>
              <div className="space-y-1">
                <Label htmlFor="plCat">Categoría *</Label>
                <Input id="plCat" list="plCategorias" value={form.categoria} maxLength={60} onChange={(e) => setForm({ ...form, categoria: e.target.value })} />
                <datalist id="plCategorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <div className="space-y-1"><Label htmlFor="plDesc">Para qué sirve</Label><Textarea id="plDesc" rows={2} value={form.descripcion} maxLength={500} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="plResp">Quién la administra</Label><Input id="plResp" value={form.responsable} maxLength={120} onChange={(e) => setForm({ ...form, responsable: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.soloAdmin} onCheckedChange={(v) => setForm({ ...form, soloAdmin: v === true })} /> Solo la ven los administradores</label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" disabled={guardando} onClick={() => setForm(null)}>Cancelar</Button>
              <Button disabled={guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {quitar && (
        <Dialog open onOpenChange={(o) => { if (!o && !guardando) setQuitar(null); }}>
          <DialogContent className="sm:max-w-sm">
            <DialogTitle>{segundoPaso ? "Última confirmación" : "Quitar plataforma"}</DialogTitle>
            <DialogDescription>{segundoPaso ? `Se va a quitar «${quitar.nombre}» de la lista. ¿Seguro?` : `¿Quitar «${quitar.nombre}» de la lista? La plataforma en sí no se toca.`}</DialogDescription>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" disabled={guardando} onClick={() => setQuitar(null)}>Cancelar</Button>
              {segundoPaso
                ? <Button variant="destructive" disabled={guardando} onClick={() => void eliminar()}>{guardando ? "Quitando…" : "Sí, quitar"}</Button>
                : <Button variant="destructive" onClick={() => setSegundoPaso(true)}>Continuar</Button>}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiComercial, type AgenteComercial, type ListaComercial } from "@/lib/comercial";
import { useComercial } from "../contexto";

const VACIO = { empresa: "", telefono: "", telefono2: "", contacto: "", cargo: "", email: "", web: "", ciudad: "", sector: "", notas: "" };
const CLASE_SELECT = "h-9 w-full rounded-md border bg-background px-2 text-sm";

/** Alta de un contacto uno a uno. Un agente lo crea para sí mismo; un administrador puede elegir lista y agente. */
export function NuevoContactoDialog({ onCerrar, onCreado, telefonoInicial = "" }: { onCerrar: () => void; onCreado: (id: string, empresa: string) => void; telefonoInicial?: string }) {
  const { admin } = useComercial();
  const [datos, setDatos] = useState({ ...VACIO, telefono: telefonoInicial });
  const [listaId, setListaId] = useState("");
  const [asignadoA, setAsignadoA] = useState("");
  const [listas, setListas] = useState<ListaComercial[]>([]);
  const [agentes, setAgentes] = useState<AgenteComercial[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!admin) return;
    let vivo = true;
    apiComercial<{ listas: ListaComercial[] }>("listas").then((d) => { if (vivo) setListas(d.listas.filter((l) => l.activa)); }).catch(() => {});
    apiComercial<{ agentes: AgenteComercial[] }>("agentes").then((d) => { if (vivo) setAgentes(d.agentes.filter((a) => a.activo)); }).catch(() => {});
    return () => { vivo = false; };
  }, [admin]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!datos.empresa.trim()) return setError("Escribe el nombre de la empresa");
    if (!datos.telefono.trim()) return setError("Escribe el teléfono");
    setGuardando(true);
    setError(null);
    try {
      const r = await apiComercial<{ id: string }>("contactos", { metodo: "POST", cuerpo: { ...datos, listaId: listaId ? Number(listaId) : undefined, asignadoA: asignadoA || undefined } });
      toast.success("Contacto añadido");
      onCreado(r.id, datos.empresa.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  const campo = (clave: keyof typeof VACIO, etiqueta: string, extra: { placeholder?: string; maxLength?: number; inputMode?: "tel" | "email" } = {}) => (
    <div>
      <label htmlFor={`nc-${clave}`} className="mb-1 block text-xs text-muted-foreground">{etiqueta}</label>
      <Input id={`nc-${clave}`} value={datos[clave]} onChange={(e) => setDatos((d) => ({ ...d, [clave]: e.target.value }))} {...extra} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !guardando) onCerrar(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>Nuevo contacto</DialogTitle>
        <DialogDescription>Los campos con * son obligatorios. Sin prefijo de país, el teléfono se entiende de España (+34).</DialogDescription>
        <form onSubmit={guardar} className="space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            {campo("empresa", "Empresa *", { maxLength: 200, placeholder: "Nombre de la empresa" })}
            {campo("telefono", "Teléfono *", { maxLength: 30, inputMode: "tel", placeholder: "600 123 456" })}
            {campo("contacto", "Persona de contacto", { maxLength: 160 })}
            {campo("cargo", "Cargo", { maxLength: 120 })}
            {campo("email", "Correo", { maxLength: 254, inputMode: "email" })}
            {campo("telefono2", "Otro teléfono", { maxLength: 30, inputMode: "tel" })}
            {campo("ciudad", "Ciudad", { maxLength: 120 })}
            {campo("sector", "Sector", { maxLength: 160 })}
            <div className="sm:col-span-2">{campo("web", "Web", { maxLength: 300 })}</div>
            {admin && (
              <>
                <div>
                  <label htmlFor="nc-lista" className="mb-1 block text-xs text-muted-foreground">Lista</label>
                  <select id="nc-lista" className={CLASE_SELECT} value={listaId} onChange={(e) => setListaId(e.target.value)}>
                    <option value="">Añadidos a mano</option>
                    {listas.filter((l) => l.nombre !== "Añadidos a mano").map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="nc-agente" className="mb-1 block text-xs text-muted-foreground">Agente</label>
                  <select id="nc-agente" className={CLASE_SELECT} value={asignadoA} onChange={(e) => setAsignadoA(e.target.value)}>
                    <option value="">{listaId ? "El de la lista" : "Sin asignar"}</option>
                    {agentes.map((a) => <option key={a.email} value={a.email}>{a.nombre}</option>)}
                  </select>
                </div>
              </>
            )}
          </div>
          <div>
            <label htmlFor="nc-notas" className="mb-1 block text-xs text-muted-foreground">Notas</label>
            <Textarea id="nc-notas" value={datos.notas} maxLength={1000} onChange={(e) => setDatos((d) => ({ ...d, notas: e.target.value }))} className="min-h-16" />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Añadir contacto"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

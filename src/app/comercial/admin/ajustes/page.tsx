"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/confirm-provider";
import { apiComercial, fechaHoraCorta, type AgenteComercial, type PlantillaCorreo, type RespuestaPlantillas } from "@/lib/comercial";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar");

/** Ajustes del panel Comercial (solo administradores): objetivos, plantillas de correo y números bloqueados. */
export default function AjustesPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Ajustes</h1>
        <p className="text-sm text-muted-foreground">Objetivos de cada agente, plantillas de correo y teléfonos a los que no se puede llamar.</p>
      </div>
      <Objetivos />
      <Plantillas />
      <Bloqueados />
    </div>
  );
}

function Seccion({ titulo, nota, children }: { titulo: string; nota: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold text-primary">{titulo}</h2>
        <p className="text-xs text-muted-foreground">{nota}</p>
      </div>
      {children}
    </section>
  );
}

function Objetivos() {
  const [agentes, setAgentes] = useState<AgenteComercial[] | null>(null);
  useEffect(() => {
    let vivo = true;
    apiComercial<{ agentes: AgenteComercial[] }>("agentes").then((d) => { if (vivo) setAgentes(d.agentes.filter((a) => a.activo)); }).catch(() => { if (vivo) setAgentes([]); });
    return () => { vivo = false; };
  }, []);
  return (
    <Seccion titulo="Objetivos diarios" nota="El agente ve su avance en «Hoy». Con 0 no se muestra objetivo.">
      {!agentes ? <Skeleton className="h-16 w-full" /> : agentes.length === 0 ? <p className="text-sm text-muted-foreground">No hay agentes activos.</p> : agentes.map((a) => <ObjetivoDe key={a.email} agente={a} />)}
    </Seccion>
  );
}

function ObjetivoDe({ agente }: { agente: AgenteComercial }) {
  const [valor, setValor] = useState<{ llamadas: string; reuniones: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    let vivo = true;
    apiComercial<{ llamadas: number; reuniones: number }>("objetivos", { params: { agente: agente.email } })
      .then((d) => { if (vivo) setValor({ llamadas: String(d.llamadas), reuniones: String(d.reuniones) }); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [agente.email]);

  async function guardar() {
    if (!valor) return;
    setGuardando(true);
    try {
      await apiComercial("objetivos", { metodo: "PUT", cuerpo: { de: agente.email, llamadas: Number(valor.llamadas) || 0, reuniones: Number(valor.reuniones) || 0 } });
      toast.success(`Objetivo de ${agente.nombre} guardado`);
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-40 flex-1 text-sm font-medium">{agente.nombre}<div className="text-xs font-normal break-all text-muted-foreground">{agente.email}</div></div>
      {(["llamadas", "reuniones"] as const).map((k) => (
        <div key={k}>
          <label className="mb-1 block text-xs text-muted-foreground">{k === "llamadas" ? "Llamadas al día" : "Reuniones al día"}</label>
          <Input className="w-32" inputMode="numeric" aria-label={`${k} al día de ${agente.nombre}`} value={valor?.[k] ?? ""} disabled={!valor} onChange={(e) => valor && setValor({ ...valor, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
        </div>
      ))}
      <Button variant="outline" onClick={guardar} disabled={!valor || guardando}>Guardar</Button>
    </div>
  );
}

function Plantillas() {
  const confirmar = useConfirm();
  const [lista, setLista] = useState<PlantillaCorreo[] | null>(null);
  const [remitente, setRemitente] = useState("");
  const [disponible, setDisponible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    let vivo = true;
    apiComercial<RespuestaPlantillas>("correo/plantillas")
      .then((d) => { if (vivo) { setLista(d.plantillas); setRemitente(d.remitente); setDisponible(d.disponible); } })
      .catch((e) => { if (vivo) setError(mensajeDe(e)); });
    return () => { vivo = false; };
  }, []);

  const cambiar = (i: number, campo: "nombre" | "asunto" | "texto", v: string) => setLista((l) => l && l.map((p, j) => (j === i ? { ...p, [campo]: v } : p)));

  async function guardar() {
    if (!lista) return;
    setGuardando(true);
    try {
      const d = await apiComercial<{ plantillas: PlantillaCorreo[] }>("correo/plantillas", { metodo: "PUT", cuerpo: { plantillas: lista } });
      setLista(d.plantillas);
      toast.success("Plantillas guardadas");
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Seccion titulo="Plantillas de correo" nota={`Salen desde ${remitente || "…"}. Huecos que se rellenan solos: {contacto} {empresa} {agente} {enlace_reunion}`}>
      {!disponible && <p role="alert" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">El buzón no está dado de alta o está desactivado en Gestión MAILS: ahora no se pueden enviar correos.</p>}
      {error ? <p className="text-sm text-destructive">{error}</p> : !lista ? <Skeleton className="h-40 w-full" /> : (
        <>
          {lista.map((p, i) => (
            <details key={p.id} className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">{p.nombre || "(sin nombre)"}</summary>
              <div className="mt-3 space-y-2">
                <Input aria-label="Nombre de la plantilla" placeholder="Nombre" maxLength={80} value={p.nombre} onChange={(e) => cambiar(i, "nombre", e.target.value)} />
                <Input aria-label="Asunto" placeholder="Asunto" maxLength={200} value={p.asunto} onChange={(e) => cambiar(i, "asunto", e.target.value)} />
                <Textarea aria-label="Texto" className="min-h-48 text-sm" maxLength={8000} value={p.texto} onChange={(e) => cambiar(i, "texto", e.target.value)} />
                <Button size="sm" variant="ghost" className="text-destructive" disabled={lista.length === 1} onClick={async () => { if (await confirmar(`¿Quitar la plantilla «${p.nombre}»?`, { titulo: "Quitar plantilla", detalle: "Se aplica al pulsar «Guardar plantillas»." })) setLista(lista.filter((_, j) => j !== i)); }}>Quitar plantilla</Button>
              </div>
            </details>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar plantillas"}</Button>
            <Button variant="outline" disabled={lista.length >= 20} onClick={() => setLista([...lista, { id: `p-${Date.now()}`, nombre: "Plantilla nueva", asunto: "", texto: "Hola {contacto}:\n\n\n\nUn saludo,\n{agente}" }])}>Añadir plantilla</Button>
          </div>
        </>
      )}
    </Seccion>
  );
}

interface Bloqueado { telefono_norm: string; telefono: string; email: string | null; empresa: string | null; motivo: string | null; pedido_por: string; creado_en: string }

function Bloqueados() {
  const confirmar = useConfirm();
  const [numeros, setNumeros] = useState<Bloqueado[] | null>(null);
  const [telefono, setTelefono] = useState("");
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    apiComercial<{ numeros: Bloqueado[] }>("no-llamar").then((d) => { if (vivo) setNumeros(d.numeros); }).catch(() => { if (vivo) setNumeros([]); });
    return () => { vivo = false; };
  }, [recarga]);

  async function bloquear() {
    try {
      await apiComercial("no-llamar", { metodo: "POST", cuerpo: { telefono } });
      setTelefono(""); setRecarga((n) => n + 1);
      toast.success("Número bloqueado");
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }
  async function quitar(n: Bloqueado) {
    if (!(await confirmar(`¿Permitir llamar otra vez a ${n.telefono}?`, { titulo: "Quitar de la lista" }))) return;
    try {
      await apiComercial("no-llamar/quitar", { metodo: "POST", cuerpo: { telefono: n.telefono_norm } });
      setRecarga((x) => x + 1);
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }

  return (
    <Seccion titulo="No volver a llamar" nota="A estos teléfonos no se les puede llamar desde el panel comercial, ni escribir desde la ficha.">
      <div className="flex flex-wrap gap-2">
        <Input className="w-56" inputMode="tel" placeholder="Teléfono a bloquear" aria-label="Teléfono a bloquear" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        <Button variant="outline" onClick={bloquear} disabled={!telefono.trim()}>Bloquear</Button>
      </div>
      {!numeros ? <Skeleton className="h-12 w-full" /> : numeros.length === 0 ? <p className="text-sm text-muted-foreground">No hay ningún número bloqueado.</p> : (
        <ul className="divide-y rounded-lg border">
          {numeros.map((n) => (
            <li key={n.telefono_norm} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <span className="font-medium tabular-nums">{n.telefono}</span>{n.empresa ? ` · ${n.empresa}` : ""}
                <div className="text-xs break-words text-muted-foreground">{fechaHoraCorta(n.creado_en)} · {n.pedido_por}{n.motivo ? ` · ${n.motivo}` : ""}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => quitar(n)}>Quitar</Button>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

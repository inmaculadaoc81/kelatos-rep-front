"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Cpu, Message, SearchNormal1, Send2, TickCircle, UserAdd } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useNegocioDemo } from "../../negocio-demo";
import type { Conv, Mensaje } from "../../datos";

const ESTADOS = [
  { valor: "open", etiqueta: "Abiertas" },
  { valor: "pending", etiqueta: "Pendientes" },
  { valor: "resolved", etiqueta: "Resueltas" },
] as const;
const NOMBRE_ESTADO = { open: "Abierta", pending: "Pendiente", resolved: "Resuelta" } as const;

const iniciales = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/** Bandeja de WhatsApp de DEMOSTRACIÓN: mismo aspecto que la real, con conversaciones inventadas del negocio elegido. */
export default function DemoBandejaPage() {
  const { negocio } = useNegocioDemo();
  const [estado, setEstado] = useState<"open" | "pending" | "resolved">("open");
  const [busqueda, setBusqueda] = useState("");
  const [convs, setConvs] = useState<Conv[]>(negocio.convs);
  const [abiertaId, setAbiertaId] = useState(negocio.convs[0]?.id ?? "");
  const [texto, setTexto] = useState("");
  const fin = useRef<HTMLDivElement>(null);

  // Al cambiar de negocio se recargan sus conversaciones.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConvs(negocio.convs); setAbiertaId(negocio.convs[0]?.id ?? ""); setEstado("open"); setBusqueda(""); setTexto("");
  }, [negocio]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return convs.filter((c) => c.estado === estado && (!q || c.nombre.toLowerCase().includes(q) || c.mensajes.some((m) => m.texto.toLowerCase().includes(q))));
  }, [convs, estado, busqueda]);
  const abierta = convs.find((c) => c.id === abiertaId) ?? null;
  const contar = (e: string) => convs.filter((c) => c.estado === e).length;
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [abiertaId, abierta?.mensajes.length]);

  const cambiar = (id: string, cambios: Partial<Conv>) => setConvs((prev) => prev.map((c) => (c.id === id ? { ...c, ...cambios } : c)));
  const hora = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const abrir = (c: Conv) => { setAbiertaId(c.id); if (c.noLeidos) cambiar(c.id, { noLeidos: 0 }); };
  const enviar = () => {
    if (!abierta || !texto.trim()) return;
    const m: Mensaje = { rol: "equipo", texto: texto.trim(), hora: hora() };
    cambiar(abierta.id, { mensajes: [...abierta.mensajes, m], asignado: "equipo", hora: m.hora });
    setTexto("");
  };

  return (
    <div>
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-lg font-semibold"><Message className="size-5" /> Conversaciones</h1>
        <p className="text-sm text-muted-foreground">Todas las conversaciones de WhatsApp de {negocio.nombre}, atendidas por el asistente automático</p>
      </div>

      <div className="grid min-h-[70vh] gap-3 lg:grid-cols-[23rem_1fr] xl:grid-cols-[23rem_1fr_17rem]">
        {/* Lista */}
        <div className="flex max-h-[80vh] flex-col overflow-hidden rounded-lg border bg-card">
          <div className="space-y-2 border-b p-2.5">
            <div className="relative">
              <SearchNormal1 className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Nombre o mensaje…" className="h-8 pl-7" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-1">
              {ESTADOS.map((f) => (
                <button key={f.valor} type="button" onClick={() => setEstado(f.valor)}
                  className={cn("rounded-md border px-2 py-0.5 text-[11px]", estado === f.valor ? "border-emerald-600 bg-emerald-500/10 font-medium text-emerald-700" : "hover:bg-accent")}>
                  {f.etiqueta} <span className="text-muted-foreground">{contar(f.valor)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {visibles.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No hay conversaciones en esta vista</p>}
            {visibles.map((c) => {
              const ult = c.mensajes.filter((m) => m.rol !== "nota").at(-1);
              return (
                <button key={c.id} type="button" onClick={() => abrir(c)}
                  className={cn("flex w-full items-start gap-2.5 border-b px-3 py-2.5 text-left hover:bg-muted/50", abiertaId === c.id && "bg-muted")}>
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-700">{iniciales(c.nombre)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-sm", c.noLeidos > 0 && "font-semibold")}>{c.nombre}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{c.hora}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className={cn("truncate text-xs", c.noLeidos > 0 ? "font-medium text-foreground" : "text-muted-foreground")}>
                        {ult ? `${ult.rol === "cliente" ? "" : "Tú: "}${ult.texto}` : "—"}
                      </span>
                      {c.noLeidos > 0 && <span className="ml-auto shrink-0 rounded-full bg-emerald-600 px-1.5 text-[10px] font-semibold text-white">{c.noLeidos}</span>}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                      <span className="rounded bg-muted px-1">{negocio.bandeja}</span>
                      <span className="inline-flex items-center gap-0.5">{c.asignado === "bot" ? <Cpu className="size-3" /> : <UserAdd className="size-3" />}{c.asignado === "bot" ? negocio.botNombre : "Equipo"}</span>
                      {c.etiquetas.slice(0, 2).map((t) => <span key={t} className="max-w-28 truncate rounded-full border px-1.5">{t}</span>)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hilo */}
        <div className="flex max-h-[80vh] min-h-[50vh] flex-col overflow-hidden rounded-lg border bg-card">
          {!abierta && <p className="m-auto p-6 text-sm text-muted-foreground">Elige una conversación para verla</p>}
          {abierta && (
            <>
              <div className="border-b px-4 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{abierta.nombre}</p>
                    <p className="truncate text-xs text-muted-foreground">{abierta.telefono} · {negocio.bandeja} · {NOMBRE_ESTADO[abierta.estado]} · {abierta.asignado === "bot" ? `Bot: ${negocio.botNombre}` : "Asignada al equipo"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {abierta.asignado === "bot" && (
                      <Button size="sm" className="gap-1.5" onClick={() => cambiar(abierta.id, { asignado: "equipo" })}><UserAdd className="size-4" /> Tomar el control</Button>
                    )}
                    {abierta.estado === "resolved" ? (
                      <Button size="sm" variant="outline" onClick={() => cambiar(abierta.id, { estado: "open" })}>Reabrir</Button>
                    ) : (
                      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { cambiar(abierta.id, { estado: "resolved" }); setEstado("resolved"); }}><TickCircle className="size-4" /> Resolver</Button>
                    )}
                  </div>
                </div>
                {abierta.asignado === "bot" && (
                  <p className="mt-1.5 rounded-md bg-sky-500/10 px-2 py-1 text-[11px] text-sky-800">Esta conversación la lleva un bot ({negocio.botNombre}). Pulsa «Tomar el control» para atenderla tú.</p>
                )}
              </div>
              <div className="flex-1 space-y-1.5 overflow-y-auto bg-muted/20 px-4 py-3">
                {abierta.mensajes.map((m, i) => m.rol === "nota" ? (
                  <div key={i} className="flex justify-end">
                    <div className="max-w-[78%] rounded-2xl rounded-br-sm border border-amber-400/60 bg-amber-100 px-3 py-1.5 text-sm text-amber-950 shadow-sm">
                      <p className="mb-0.5 text-[10px] font-semibold tracking-wide uppercase">Nota privada (el cliente no la ve)</p>
                      <p>{m.texto}</p>
                      <p className="mt-0.5 text-right text-[10px] text-muted-foreground">{m.hora}</p>
                    </div>
                  </div>
                ) : (
                  <div key={i} className={cn("flex", m.rol === "cliente" ? "justify-start" : "justify-end")}>
                    <div className={cn("max-w-[78%] rounded-2xl px-3 py-1.5 text-sm shadow-sm", m.rol === "cliente" ? "rounded-bl-sm bg-card" : "rounded-br-sm bg-emerald-100 text-emerald-950")}>
                      <p className="break-words whitespace-pre-wrap">{m.texto}</p>
                      <p className="mt-0.5 text-right text-[10px] text-muted-foreground">{m.rol === "bot" ? `${negocio.botNombre} · ` : m.rol === "equipo" ? "Tú · " : ""}{m.hora}</p>
                    </div>
                  </div>
                ))}
                <div ref={fin} />
              </div>
              <div className="border-t p-2.5">
                <div className="flex items-end gap-2">
                  <Textarea rows={2} placeholder="Escribe un mensaje… (Enter envía)" value={texto} onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }} />
                  <Button className="gap-1.5" disabled={!texto.trim()} onClick={enviar}><Send2 className="size-4" /> Enviar</Button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Detalles */}
        <div className="hidden max-h-[80vh] overflow-y-auto rounded-lg border bg-card xl:block">
          {abierta ? (
            <div className="space-y-4 p-4 text-sm">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Contacto</p>
                <p className="font-semibold">{abierta.nombre}</p>
                <p className="text-xs text-muted-foreground">{abierta.telefono}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Resumen automático</p>
                <p className="text-xs">{abierta.resumen}</p>
              </div>
              {abierta.resultado && (
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Resultado</p>
                  <span className="mt-0.5 inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700">{abierta.resultado}</span>
                </div>
              )}
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Atiende</p>
                <p className="flex items-center gap-1 text-xs">{abierta.asignado === "bot" ? <><Cpu className="size-3.5" /> {negocio.botNombre}</> : <><UserAdd className="size-3.5" /> Equipo</>}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Etiquetas</p>
                <div className="mt-1 flex flex-wrap gap-1">{abierta.etiquetas.map((t) => <span key={t} className="rounded-full border px-2 py-0.5 text-[11px]">{t}</span>)}</div>
              </div>
            </div>
          ) : <p className="p-4 text-xs text-muted-foreground">Aquí verás los datos del contacto, el resumen y las etiquetas.</p>}
        </div>
      </div>
    </div>
  );
}

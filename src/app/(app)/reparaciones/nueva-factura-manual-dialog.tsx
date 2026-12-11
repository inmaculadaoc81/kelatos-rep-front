"use client";

import { AvisoNifCliente } from "@/components/aviso-nif-cliente";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, CloseCircle, Building, Profile, SearchNormal1, Add, Trash, ArrowRight2, Send2, Box1 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import type { Cliente } from "@/lib/clientes";
import { BuscarClienteDialog } from "@/components/buscar-cliente-dialog";
import { useConfirm } from "@/components/confirm-provider";
import { BuscarPiezaStockDialog } from "./buscar-pieza-stock-dialog";
import type { StockPieza } from "@/lib/stock-piezas";
import type { LineaFactura } from "@/lib/factura";
import { euros } from "./factura-acciones-tabs";
import { SelectorFormaPago, validarFormaPago, formaPagoParaPayload, valorFormaPagoVacio, type ValorFormaPago } from "./selector-forma-pago";
import { guardarSuReferencia } from "@/lib/su-referencia";

const IVA_PCT = 0.21;

// Multiforma ahora vive en el componente compartido selector-forma-pago.tsx
// (petición del usuario, 2026-09-23: extenderla "a todas las facturas y
// tickets" — ampliando la implementación aislada de 2026-09-22 "por el
// momento añádela a factura manual, luego lo pruebo y lo implementamos en
// todos lados").
//
// forma_pago se manda como el valor plano "multiforma" (igual que
// "efectivo"/"tarjeta"/...), NUNCA el desglose completo — así el PDF solo
// imprime "FORMA DE PAGO: Multiforma" (petición del usuario, 2026-09-22:
// "que no salga [el desglose en el PDF], que solo salga una forma de
// pago"). El desglose real (cada forma + su importe) va aparte, en
// formaPagoDesglose (columna forma_pago_desglose, jsonb, migración 110) —
// eso es lo que sí se muestra en Facturas de Clientes y lo que el reporte
// de Efectivo usa para contar solo la parte en efectivo (ver
// montoEfectivoDesglose en lib/efectivo.ts).

function CabeceraFactura({ titulo, onClose }: { titulo: string; onClose: () => void }) {
  return (
    <header className="flex items-center gap-2 rounded-t-xl bg-primary px-4 py-3 text-primary-foreground">
      <Receipt className="size-4.5 shrink-0" />
      <DialogTitle className="text-sm font-semibold text-primary-foreground">{titulo}</DialogTitle>
      <Button variant="ghost" size="icon-sm" className="ml-auto text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={onClose}>
        <CloseCircle className="size-4" />
      </Button>
    </header>
  );
}

function CampoLecturaManual({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={valor} disabled className="bg-muted/50" />
    </div>
  );
}

/**
 * Reproduce abrirVistaFacturaManual()/generarPdfFactura() (modo 'manual')
 * del original — botón verde junto a "Nueva Reparación" en Todas las
 * Reparaciones (#modalVistaFactura reutilizado, sin las cards de Equipo/
 * Servicio ni Reseña, ocultas en este modo). Mismo diseño de modal que
 * FaseCorregida (factura-acciones-tabs.tsx). Simplificación deliberada
 * frente al original: el cliente aquí es directamente editable + botón
 * "Buscar" (igual que el resto del puerto), en vez del autocompletado
 * por DNI mientras escribes.
 */
export function NuevaFacturaManualDialog({
  open,
  onOpenChange,
  onGenerada,
  lineaInicial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Recibe el número de la factura recién generada y el cliente (quien la use puede ignorarlos). */
  onGenerada: (resultado?: { numeroFactura: string; clienteNombre: string }) => void;
  /** Precarga una única línea al abrir (p. ej. al escanear el código de
      barras de una pieza de Stock, como un cargador). */
  lineaInicial?: { referencia: string; descripcion: string; precio: number };
}) {
  const [serie, setSerie] = useState<"1" | "3">("1");
  const [nombre, setNombre] = useState("");
  const [direccion, setDireccion] = useState("");
  const [dni, setDni] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [buscarClienteAbierto, setBuscarClienteAbierto] = useState(false);
  const [buscarStockAbierto, setBuscarStockAbierto] = useState(false);
  const [pago, setPago] = useState<ValorFormaPago>(valorFormaPagoVacio());
  const [estadoFactura, setEstadoFactura] = useState("Cobrada");
  const [suReferencia, setSuReferencia] = useState("");
  const [lineas, setLineas] = useState<LineaFactura[]>([{ descripcion: "", cantidad: 1, precio: 0 }]);
  // Igual que factura-reparacion-dialog.tsx: solo afecta a la vista previa
  // en pantalla, se materializa como una línea negativa propia al generar
  // (ver generar()) para que quede reflejado en el PDF y en el total real,
  // en vez de perderse silenciosamente.
  const [descuentoGlobalPct, setDescuentoGlobalPct] = useState(0);
  // Devolución manual (total negativo): el motivo es obligatorio, igual que en los tickets en negativo.
  const [motivoDevolucion, setMotivoDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ numeroFactura: string; urlPdf: string; entidadId: string } | null>(null);
  const [enviandoFactura, setEnviandoFactura] = useState(false);
  const confirmar = useConfirm();

  useEffect(() => {
    if (open && lineaInicial) {
      setLineas([{ referencia: lineaInicial.referencia, descripcion: lineaInicial.descripcion, cantidad: 1, precio: lineaInicial.precio }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const subtotal = lineas.reduce((s, l) => s + l.cantidad * l.precio * (1 - (l.descuento || 0) / 100), 0);
  const pctGlobal = Math.min(100, Math.max(0, descuentoGlobalPct || 0));
  const descuentoAmt = (subtotal * pctGlobal) / 100;
  const base = subtotal - descuentoAmt;
  const iva = base * IVA_PCT;
  const totalConIva = base + iva;

  function actualizarLinea(i: number, campo: keyof LineaFactura, valor: string | number) {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, [campo]: valor } : l)));
  }

  /** Reproduce _vfSeleccionarArticulo() (Index.html): añade una línea nueva
      precargada con los datos del artículo elegido en el catálogo de Stock
      de Piezas, en vez de tener que escribirlos a mano. */
  function agregarLineaDesdeStock(p: StockPieza) {
    setLineas((prev) => {
      const nuevas = [...prev, { referencia: p.referencia, descripcion: p.descripcion || p.nombre, cantidad: 1, precio: p.precioCliente }];
      // La pieza puede llevar su propia mano de obra asociada — al no
      // haber una casilla de "Mano de Obra" en la factura (a diferencia
      // del presupuesto), se añade como línea propia para que quede
      // reflejada en el total.
      if (p.manoObra > 0) {
        nuevas.push({ descripcion: `Mano de obra — ${p.descripcion || p.nombre}`, cantidad: 1, precio: p.manoObra });
      }
      return nuevas;
    });
    setBuscarStockAbierto(false);
  }

  function seleccionarCliente(c: Cliente) {
    setNombre(c.nombre || "");
    setDireccion(c.direccion || "");
    setDni(c.dniCif || "");
    setTelefono(c.telefono || "");
    setEmail(c.email || "");
    toast.success("Cliente cargado");
  }

  function reiniciar() {
    setSerie("1"); setNombre(""); setDireccion(""); setDni(""); setTelefono(""); setEmail("");
    setPago(valorFormaPagoVacio()); setEstadoFactura("Cobrada");
    setLineas([{ descripcion: "", cantidad: 1, precio: 0 }]);
    setDescuentoGlobalPct(0);
    setMotivoDevolucion("");
    setRequestId(null); setResultado(null);
  }

  function cerrar(o: boolean) {
    if (enviando) return;
    if (!o) reiniciar();
    onOpenChange(o);
  }

  async function generar() {
    const validas = lineas.filter((l) => l.descripcion.trim() || l.precio);
    if (validas.length === 0) return toast.error("Añade al menos un concepto");
    if (!nombre.trim()) return toast.error("El nombre del cliente es obligatorio");
    if (Math.abs(base) < 0.005) return toast.error("No se puede generar una factura con importe 0 €. Revisa los conceptos: el importe tiene que ser distinto de cero.");
    if (serie === "1" && base < 0) return toast.error("Una factura de la Serie 1 no puede tener importe negativo. Para una devolución usa Serie 3 — Rectificativa.");
    if (serie === "3" && base > 0) return toast.error("Una factura de la Serie 3 (rectificativa) no puede tener importe positivo.");
    if (base < 0 && !motivoDevolucion.trim()) return toast.error("Indica el motivo de la devolución: es obligatorio cuando el importe es negativo");
    const errorPago = validarFormaPago(pago, totalConIva);
    if (errorPago) return toast.error(errorPago);

    setEnviando(true);
    const rid = requestId || crypto.randomUUID();
    setRequestId(rid);
    try {
      const importeGlobal = Math.round(descuentoAmt * 100) / 100;
      const lineasConDescuento = pctGlobal > 0 && importeGlobal > 0
        ? [...validas, { descripcion: `Descuento global (${pctGlobal}%)`, cantidad: 1, precio: -importeGlobal }]
        : validas;
      const res = await fetch("/api/facturas-manuales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: rid,
          serie,
          cliente: { nombre: nombre.trim(), direccion: direccion.trim(), dni: dni.trim().toUpperCase(), telefono: telefono.trim(), email: email.trim() },
          ...formaPagoParaPayload(pago),
          estadoFactura,
          lineas: lineasConDescuento,
          ...(base < 0 ? { motivo: motivoDevolucion.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(`Factura ${data.numeroFactura} generada correctamente`);
      guardarSuReferencia(data.numeroFactura, suReferencia);
      setResultado({ numeroFactura: data.numeroFactura, urlPdf: data.urlPdf, entidadId: data.entidadId });
      onGenerada({ numeroFactura: data.numeroFactura, clienteNombre: nombre.trim() });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  // Botón siempre visible, deshabilitado hasta que exista la factura y haya
  // un correo de destino — mismo patrón que Ticket Manual (ticket-manual-
  // dialog.tsx), petición del usuario 2026-09-02.
  const puedeEnviar = !!resultado && !!email.trim();

  async function enviarFactura() {
    if (!resultado) return;
    const destino = email.trim();
    if (!destino) return toast.error("No hay ningún correo de destino disponible");
    const ok = await confirmar(`¿Enviar la factura ${resultado.numeroFactura} a ${destino}?`);
    if (!ok) return;

    setEnviandoFactura(true);
    try {
      const res = await fetch(`/api/facturas-manuales/${resultado.entidadId}/enviar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo: "manual", emailDestino: destino }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      if (!data.enviado) throw new Error(data.motivo || "No se pudo enviar");
      toast.success(`Factura enviada a ${destino}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviandoFactura(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogContent className="max-w-6xl gap-0 p-0 sm:max-w-6xl" showCloseButton={false}>
        <CabeceraFactura titulo="Nueva Factura Manual" onClose={() => cerrar(false)} />

        <ScrollArea className="max-h-[75vh]">
          <div className="space-y-4 bg-muted/30 p-4">
            {resultado && (
              <div className="space-y-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400">
                <div className="flex items-center justify-between gap-2">
                  <span>Factura <strong>{resultado.numeroFactura}</strong> generada correctamente.</span>
                  {resultado.urlPdf && (
                    <Button variant="outline" size="sm" className="gap-1.5" nativeButton={false} render={<Link href={resultado.urlPdf} target="_blank" rel="noreferrer" />}>
                      Ver PDF
                    </Button>
                  )}
                </div>
                <p className="text-xs">
                  {email.trim() ? <>Se enviará a: <strong>{email.trim()}</strong></> : "Sin correo de destino — vuelve a Cliente/Email para añadir uno."}
                </p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-6">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Tipo de factura</Label>
                <Select value={serie} onValueChange={(v) => setSerie((v as "1" | "3") || "1")} disabled={!!resultado}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Serie 1 — Cobros</SelectItem>
                    <SelectItem value="3">Serie 3 — Rectificativa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <CampoLecturaManual label="N.º Factura" valor={resultado?.numeroFactura || "Se asignará al generar"} />
              <CampoLecturaManual label="Fecha de factura" valor={new Date().toLocaleDateString("es-ES")} />
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Su Referencia</Label>
                <Input value={suReferencia} onChange={(e) => setSuReferencia(e.target.value)} placeholder="Opcional" disabled={!!resultado} />
              </div>
              <SelectorFormaPago value={pago} onChange={setPago} total={totalConIva} disabled={!!resultado} />
              {base < 0 && (
                <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <Label htmlFor="fmMotivoDevolucion" className="text-amber-800 dark:text-amber-400">
                    Motivo de la devolución *
                  </Label>
                  <Textarea
                    id="fmMotivoDevolucion"
                    rows={2}
                    maxLength={500}
                    value={motivoDevolucion}
                    onChange={(e) => setMotivoDevolucion(e.target.value)}
                    disabled={!!resultado}
                    placeholder="Por qué se devuelve este importe (equipo no reparado, cobro duplicado, error de precio…)"
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Estado</Label>
                {base < 0 ? (
                  // Importe negativo (devolución): el PDF sale siempre como «Devolución», sin elegir.
                  <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm font-medium text-amber-700 dark:text-amber-400" title="Con importe negativo el estado se pone solo">
                    Devolución (automático)
                  </div>
                ) : (
                  <Select value={estadoFactura} onValueChange={(v) => setEstadoFactura(v || "Cobrada")} disabled={!!resultado}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cobrada">Cobrada</SelectItem>
                      <SelectItem value="Pendiente">Pendiente</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-[5fr_7fr]">
              <div className="space-y-3">
                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="flex items-center gap-1.5 rounded-t-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white">
                    <Building className="size-3.5" /> Emisor
                  </div>
                  <div className="space-y-0.5 p-3 text-xs">
                    <p className="font-semibold">KELATOS INFORMÁTICA</p>
                    <p className="text-muted-foreground">Affirma Technology Group S.L.</p>
                    <p>CIF: B72990443</p>
                    <p>Blasco de Garay 63 BJ 2, 28015 Madrid</p>
                    <p>918 294 660 · soporte@kelatos.com</p>
                  </div>
                </div>

                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="flex items-center justify-between gap-1.5 rounded-t-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">
                    <span className="flex items-center gap-1.5"><Profile className="size-3.5" /> Cliente</span>
                    <Button size="sm" variant="secondary" className="h-6 gap-1 px-2 text-xs" onClick={() => setBuscarClienteAbierto(true)} disabled={!!resultado}>
                      <SearchNormal1 className="size-3" /> Buscar
                    </Button>
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="space-y-1">
                      <Label htmlFor="nfmNombre" className="text-xs text-muted-foreground">Nombre / Razón social *</Label>
                      <Input id="nfmNombre" className="h-8 text-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} disabled={!!resultado} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="nfmDireccion" className="text-xs text-muted-foreground">Dirección</Label>
                      <Input id="nfmDireccion" className="h-8 text-sm" value={direccion} onChange={(e) => setDireccion(e.target.value)} disabled={!!resultado} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="nfmDni" className="text-xs text-muted-foreground">NIF / DNI</Label>
                        <Input id="nfmDni" className="h-8 text-sm" value={dni} onChange={(e) => setDni(e.target.value)} disabled={!!resultado} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="nfmTelefono" className="text-xs text-muted-foreground">Teléfono</Label>
                        <Input id="nfmTelefono" className="h-8 text-sm" value={telefono} onChange={(e) => setTelefono(e.target.value)} disabled={!!resultado} />
                      </div>
                    </div>
                    {!resultado && <AvisoNifCliente nif={dni} nombre={nombre} />}
                    <div className="space-y-1">
                      <Label htmlFor="nfmEmail" className="text-xs text-muted-foreground">Email</Label>
                      <Input id="nfmEmail" type="email" className="h-8 text-sm" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!resultado} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="flex items-center justify-between rounded-t-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">
                    <span>Conceptos</span>
                    {!resultado && (
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-xs text-white hover:bg-white/15 hover:text-white" onClick={() => setBuscarStockAbierto(true)}>
                          <Box1 className="size-3" /> Stock
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-xs text-white hover:bg-white/15 hover:text-white" onClick={() => setLineas((prev) => [...prev, { descripcion: "", cantidad: 1, precio: 0 }])}>
                          <Add className="size-3" /> Añadir línea
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-xs text-muted-foreground">
                        <tr>
                          <th className="w-20 px-2 py-1.5 text-left font-medium">Ref.</th>
                          <th className="px-2 py-1.5 text-left font-medium">Descripción</th>
                          <th className="w-14 px-2 py-1.5 text-center font-medium">Cant.</th>
                          <th className="w-16 px-2 py-1.5 text-center font-medium">Dto. %</th>
                          <th className="w-24 px-2 py-1.5 text-right font-medium">P. unit.</th>
                          <th className="w-7 px-1 py-1.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineas.map((l, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-1"><Input className="h-8 text-sm" value={l.referencia || ""} onChange={(e) => actualizarLinea(i, "referencia", e.target.value)} disabled={!!resultado} /></td>
                            <td className="p-1"><Input className="h-8 text-sm" placeholder="Descripción" value={l.descripcion} onChange={(e) => actualizarLinea(i, "descripcion", e.target.value)} disabled={!!resultado} /></td>
                            <td className="p-1"><Input type="number" className="h-8 text-center text-sm" value={l.cantidad} onChange={(e) => actualizarLinea(i, "cantidad", parseFloat(e.target.value) || 0)} disabled={!!resultado} /></td>
                            <td className="p-1"><Input type="number" className="h-8 text-center text-sm" value={l.descuento || 0} onChange={(e) => actualizarLinea(i, "descuento", parseFloat(e.target.value) || 0)} disabled={!!resultado} /></td>
                            <td className="p-1"><Input type="number" step="0.01" className="h-8 text-right text-sm" value={l.precio} onChange={(e) => actualizarLinea(i, "precio", parseFloat(e.target.value) || 0)} disabled={!!resultado} /></td>
                            <td className="p-1">
                              {!resultado && (
                                <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => setLineas((prev) => prev.filter((_, idx) => idx !== i))}>
                                  <Trash className="size-3.5" />
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="text-sm">
                        <tr className="border-t bg-muted/30">
                          <td colSpan={4}></td>
                          <td className="px-2 py-1 text-right text-xs text-muted-foreground">Base imponible</td>
                          <td className="px-2 py-1 text-right font-medium">{euros(subtotal)}</td>
                        </tr>
                        <tr className="bg-muted/30">
                          <td colSpan={3}></td>
                          <td className="px-2 py-1 text-right text-xs text-muted-foreground">Descuento global</td>
                          <td className="p-1">
                            <div className="flex items-center justify-end gap-1">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                step={0.5}
                                className="h-7 w-14 border-0 bg-transparent text-right text-xs"
                                value={descuentoGlobalPct}
                                onChange={(e) => setDescuentoGlobalPct(parseFloat(e.target.value) || 0)}
                                disabled={!!resultado}
                              />
                              <span className="text-xs text-muted-foreground">%</span>
                            </div>
                          </td>
                          <td className="px-2 py-1 text-right text-xs text-muted-foreground">{euros(descuentoAmt)}</td>
                        </tr>
                        <tr className="bg-muted/30">
                          <td colSpan={4}></td>
                          <td className="px-2 py-1 text-right text-xs text-muted-foreground">IVA (21%)</td>
                          <td className="px-2 py-1 text-right font-medium">{euros(iva)}</td>
                        </tr>
                        <tr className="border-t bg-primary/5">
                          <td colSpan={4}></td>
                          <td className="px-2 py-1.5 text-right text-xs font-semibold">TOTAL</td>
                          <td className="px-2 py-1.5 text-right text-base font-bold">{euros(totalConIva)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>

        <footer className="flex justify-end gap-2 border-t bg-card px-4 py-3">
          <Button variant="secondary" onClick={() => cerrar(false)} disabled={enviando}>
            {resultado ? "Cerrar" : "Cancelar"}
          </Button>
          {!resultado && (
            <Button className="gap-1.5" onClick={generar} disabled={enviando}>
              <ArrowRight2 className="size-4" /> {enviando ? "Generando…" : "Generar Factura"}
            </Button>
          )}
          <Button className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700" onClick={enviarFactura} disabled={!puedeEnviar || enviandoFactura}>
            <Send2 className="size-4" /> {enviandoFactura ? "Enviando…" : "Enviar al cliente"}
          </Button>
        </footer>
      </DialogContent>

      <BuscarClienteDialog open={buscarClienteAbierto} onOpenChange={setBuscarClienteAbierto} onSeleccionar={seleccionarCliente} />
      <BuscarPiezaStockDialog open={buscarStockAbierto} onOpenChange={setBuscarStockAbierto} onSeleccionar={agregarLineaDesdeStock} />
    </Dialog>
  );
}

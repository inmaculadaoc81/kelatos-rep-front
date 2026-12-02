"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Setting2,
  Send2,
  DocumentText,
  Box,
  Printer,
  ScanBarcode,
  CloseCircle,
  Trash,
  Receipt,
  ShieldTick,
  TickCircle,
  Warning2,
  Profile2User,
  Hashtag,
  Calendar,
  Ticket,
  Gallery,
  Shop,
  Sms,
  Message,
  Call,
} from "@/lib/icons";
import type { Icon } from "@/lib/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { AnadirFotosRecogida } from "./anadir-fotos-recogida";
import { ReenviarResguardoDialog } from "./reenviar-resguardo-dialog";
import { useConfirm } from "@/components/confirm-provider";
import { EliminarRegistroDialog } from "@/components/eliminar-registro-dialog";
import { useEsSuperadmin } from "@/hooks/use-es-superadmin";
import { COLOR_ESTADO } from "@/lib/reparaciones";
import { formatearFecha, formatearFechaHora } from "@/lib/dias-entrega";
import { separarSintoma } from "@/lib/progreso-reparacion";
import { ReparacionDetalle, type Pedido, clienteEligioTicketSinFactura } from "@/lib/reparacion-detalle";
import { faltaCobrarRevision } from "@/lib/diagnostico-pendiente";
import { m, lista as listaAnim, elementoLista, entrada, ProveedorAnimacion } from "@/lib/animacion";
import { LogisticaPanel } from "./logistica-panel";
import { PanelMensajeAbierto, PanelMensajes, useMensajesCliente } from "./mensajes-reparacion";
import { PanelWhatsapp, useWhatsappCliente } from "./whatsapp-reparacion";
import { TelefonoLlamar } from "./telefono-llamar";
import { cn } from "@/lib/utils";
import { FinalizarReparacionDialog, ConfirmarEntregaLocalDialog, MarcarEnviadoDialog } from "./finalizar-dialog";
import { EntregarConFacturaDialog } from "./entregar-con-factura-dialog";
import { AnticipoDialog } from "./anticipo-dialog";
import { FacturaReparacionDialog, TarjetaResena } from "./factura-reparacion-dialog";
import { TicketManualDialog } from "./ticket-manual-dialog";
import { EstadosEspecialesPanel } from "./estados-especiales-panel";
import { PresupuestoCard } from "./presupuesto-card";
import { PresupuestosEnvioBar } from "./presupuestos-envio-bar";
import { PresupuestoFormDialog } from "./presupuesto-form-dialog";
import { QrRecogidaDialog } from "./qr-recogida-dialog";
import { ProgresoTimeline } from "./progreso-timeline";
import { AccionRequerida } from "./accion-requerida";
import { ClienteSeLoLlevoDialog } from "./cliente-se-lo-llevo-dialog";
import { derivarEventoHistorial } from "./historial-evento";
import { MarcarGarantiaBoton, ENTREGA_CERRADA } from "./marcar-garantia-boton";
import { FacturaRevisionBoton } from "./factura-revision-boton";
import { ComprobanteTransferenciaBoton } from "./comprobante-transferencia-boton";
import { IniciarReparacionDialog } from "./iniciar-reparacion-dialog";
import { RegistrarPedidoDialog } from "./registrar-pedido-dialog";
import { ReportarProblemaPiezaDialog } from "./reportar-problema-pieza-dialog";
import { RecepcionPedidosDialog } from "./recepcion-pedidos-dialog";
import { GestionPresupuestosDialog } from "./gestion-presupuestos-dialog";
import { CasilleroBoton } from "./casillero-boton";
import { GarantiaNuevoResguardoDialog } from "./garantia-nuevo-resguardo-dialog";
import { PanelLlamadas } from "./llamadas-tab";
import { useContextoAsistente } from "@/lib/asistente/contexto";
import { ClienteEditable, EquipoEditable } from "./cliente-equipo-editable";
import { imprimirEtiquetaResguardoConFeedback } from "@/lib/imprimir-etiqueta";
import { imprimirHtml } from "@/lib/imprimir-html";

function EstadoBadge({ estado }: { estado: string }) {
  const color = COLOR_ESTADO[estado];
  if (!color) return <Badge variant="secondary">{estado}</Badge>;
  return (
    <span
      className="inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: color.bg, color: color.fg }}
    >
      {estado}
    </span>
  );
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{label}:</span> {valor || "-"}
    </p>
  );
}

// Mismos colores que el mapa colorPedido de renderizarInfoDetallada().
const ESTILO_PEDIDO: Record<string, string> = {
  Recibido: "border-emerald-500/40 bg-emerald-500/5",
  Pedido: "border-sky-500/40 bg-sky-500/5",
  "En Tránsito": "border-amber-500/40 bg-amber-500/5",
  Problema: "border-destructive/40 bg-destructive/5",
  "Pieza Rota": "border-destructive/40 bg-destructive/5",
  "Pieza Defectuosa": "border-amber-500/40 bg-amber-500/5",
  "Pieza No Válida": "border-amber-500/40 bg-amber-500/5",
};

const ESTILO_BADGE_PEDIDO: Record<string, string> = {
  Recibido: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  Pedido: "border-sky-500/40 text-sky-700 dark:text-sky-400",
  "En Tránsito": "border-amber-500/40 text-amber-700 dark:text-amber-400",
  Problema: "border-destructive/40 text-destructive",
  "Pieza Rota": "border-destructive/40 text-destructive",
  "Pieza Defectuosa": "border-amber-500/40 text-amber-700 dark:text-amber-400",
  "Pieza No Válida": "border-amber-500/40 text-amber-700 dark:text-amber-400",
};

/** Fila etiqueta/valor de las tablas del original (`table table-sm`). */
function FilaDato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 px-3 py-2">
      <dt className="text-sm font-medium text-muted-foreground">{etiqueta}</dt>
      <dd className="min-w-0 text-sm wrap-break-word">
        {typeof valor === "string" ? valor || "-" : valor}
      </dd>
    </div>
  );
}

/**
 * Estado de la factura, con las tres ramas del original: número (enlazado
 * al PDF si lo hay), "Pendiente" cuando se espera una y raya cuando no
 * corresponde. Las reparaciones en garantía nunca la requieren.
 */
function BadgeFactura({ numero, url, etiqueta }: { numero: string; url: string; etiqueta?: string }) {
  const contenido = (
    <>
      <Receipt className="size-3.5" /> {numero}
      {etiqueta && <span className="opacity-80">· {etiqueta}</span>}
    </>
  );
  const clase = "inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white";
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${clase} hover:bg-emerald-700`}>
      {contenido}
    </a>
  ) : (
    <span className={clase}>{contenido}</span>
  );
}

/** Igual que BadgeFactura pero para un Ticket Rápido — verde (#20c997,
    mismo color que el resto de badges "Ticket" de la app) e icono de
    ticket en vez de recibo, para distinguirlo de un documento fiscal
    real a simple vista. */
function BadgeTicket({ numero, url, etiqueta }: { numero: string; url: string; etiqueta?: string }) {
  const contenido = (
    <>
      <Ticket className="size-3.5" /> {numero}
      {etiqueta && <span className="opacity-80">· {etiqueta}</span>}
    </>
  );
  const clase = "inline-flex items-center gap-1 rounded-md bg-[#20c997] px-2 py-0.5 text-xs font-medium text-white";
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${clase} hover:opacity-90`}>
      {contenido}
    </a>
  ) : (
    <span className={clase}>{contenido}</span>
  );
}

/**
 * Número de la factura principal de reparación, más — el original nunca lo
 * hacía (`Index.html:13273-13294` solo mostraba rep.numeroFactura) — el
 * anticipo y la de mensajería si existen, ya que quedaban sin ninguna
 * referencia visible en esta ficha una vez generadas.
 */
function EstadoFactura({ detalle }: { detalle: ReparacionDetalle }) {
  const extras: ReactNode[] = [];
  if (detalle.numeroFacturaAnticipo) {
    extras.push(<BadgeFactura key="anticipo" numero={detalle.numeroFacturaAnticipo} url={detalle.urlFacturaAnticipo} etiqueta="Anticipo" />);
  } else if (detalle.numeroTicketAnticipo) {
    extras.push(<BadgeTicket key="anticipo" numero={detalle.numeroTicketAnticipo} url={detalle.urlTicketAnticipo} etiqueta="Anticipo" />);
  }
  if (detalle.numeroFacturaMensajeria) {
    extras.push(<BadgeFactura key="mensajeria" numero={detalle.numeroFacturaMensajeria} url={detalle.urlFacturaMensajeria} etiqueta="Mensajería" />);
  } else if (detalle.numeroTicketMensajeria) {
    // Mismo caso que el ticket de anticipo arriba — el ticket de
    // mensajería es la alternativa al elegir "Ticket" en vez de "Factura"
    // en "Facturar y Enviar por Mensajería"/"Entregado en Local"/"Enviar a
    // Punto Limpio". Bug real reportado, 2026-08-27: la ficha seguía
    // mostrando "—" en Factura pese a tener el ticket ya generado.
    extras.push(<BadgeTicket key="mensajeria" numero={detalle.numeroTicketMensajeria} url={detalle.urlTicketMensajeria} etiqueta="Mensajería" />);
  }

  if (detalle.numeroFactura) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeFactura numero={detalle.numeroFactura} url={detalle.urlFactura} />
        {extras}
      </div>
    );
  }

  // Un Ticket Rápido cumple el mismo papel que la factura de reparación
  // (la resuelve como documento de cobro) cuando se eligió esa vía en vez
  // de facturación real — sin esto, la ficha seguía mostrando "Pendiente"
  // aunque el ticket ya estuviera generado. Bug real reportado por el
  // usuario, 2026-08-27.
  if (detalle.numeroTicket) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeTicket numero={detalle.numeroTicket} url={detalle.urlTicket} />
        {extras}
      </div>
    );
  }

  const requiereFactura =
    detalle.tipoIngreso !== "GARANTIA" &&
    (detalle.estado === "Reparado" || detalle.estado === "Presupuesto Aceptado");

  if (!requiereFactura && extras.length === 0) return <span className="text-muted-foreground">—</span>;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {requiereFactura && (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-medium text-amber-950">
          <Warning2 className="size-3.5" /> Pendiente
        </span>
      )}
      {extras}
    </div>
  );
}

/** Plataforma real de compra, a partir del dominio del enlace — el
    desplegable "Proveedor" del formulario mezcla plataformas (Amazon,
    AliExpress, eBay) con fabricantes (Asus, Lenovo, MSI...), así que
    quien registra el pedido a veces elige la marca de la pieza en vez
    de dónde se compró (ej. una pantalla MSI comprada en Amazon, con
    "MSI" seleccionado). El enlace es la fuente más fiable de "dónde" —
    se prioriza sobre el proveedor elegido cuando coincide con una
    plataforma conocida. */
const PLATAFORMAS_POR_DOMINIO: { patron: RegExp; nombre: string }[] = [
  { patron: /(^|\.)amazon\./i, nombre: "Amazon" },
  { patron: /(^|\.)aliexpress\./i, nombre: "AliExpress" },
  { patron: /(^|\.)ebay\./i, nombre: "eBay" },
  { patron: /(^|\.)mercadolibre\.|(^|\.)mercadolivre\./i, nombre: "MercadoLibre" },
  { patron: /(^|\.)pccomponentes\./i, nombre: "PcComponentes" },
  { patron: /(^|\.)wallapop\./i, nombre: "Wallapop" },
];

function plataformaDesdeEnlace(enlace: string): string | null {
  if (!enlace) return null;
  try {
    const host = new URL(enlace).hostname;
    return PLATAFORMAS_POR_DOMINIO.find((p) => p.patron.test(host))?.nombre ?? null;
  } catch {
    return null;
  }
}

/** Tarjeta de pedido con los mismos campos e iconos que el original. */
function PedidoCard({ pedido: pd }: { pedido: Pedido }) {
  const plataforma = plataformaDesdeEnlace(pd.enlace) || pd.proveedorNombre;
  const etiquetaProveedor = plataforma && (
    <Badge variant="secondary" className="gap-1 font-normal">
      <Shop className="size-3" /> {plataforma}
    </Badge>
  );

  return (
    <m.div
      variants={elementoLista}
      className={`space-y-1 rounded-xl border p-2.5 text-sm ${ESTILO_PEDIDO[pd.estado] ?? ""}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold">{pd.pedidoId || "-"}</span>
        {etiquetaProveedor && (
          pd.enlace ? (
            <a href={pd.enlace} target="_blank" rel="noreferrer" title="Ver producto">
              {etiquetaProveedor}
            </a>
          ) : (
            etiquetaProveedor
          )
        )}
        {pd.compradoPor && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Profile2User className="size-3.5" /> {pd.compradoPor}
          </span>
        )}
        <Badge variant="outline" className={`ml-auto ${ESTILO_BADGE_PEDIDO[pd.estado] ?? ""}`}>
          {pd.estado || "Sin estado"}
        </Badge>
      </div>
      {pd.notas && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Box className="size-3.5 shrink-0" /> {pd.notas}
        </p>
      )}
      {pd.numeroPedido && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Hashtag className="size-3.5 shrink-0" /> <span className="tabular-nums">{pd.numeroPedido}</span>
        </p>
      )}
      {pd.fechaEstimada && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="size-3.5 shrink-0" /> Est: {formatearFecha(pd.fechaEstimada)}
        </p>
      )}
      {pd.fechaRecepcion && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
          <TickCircle className="size-3.5 shrink-0" /> Recibido: {formatearFecha(pd.fechaRecepcion)}
        </p>
      )}
    </m.div>
  );
}

/** Cabecera de sección con contador y, opcionalmente, su acción a la derecha. */
function Seccion({
  icono: Icono,
  titulo,
  cuenta,
  accion,
  children,
}: {
  icono: Icon;
  titulo: string;
  cuenta: number;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <Icono className="size-4 text-muted-foreground" />
        <h4 className="text-sm font-semibold">{titulo}</h4>
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
          {cuenta}
        </span>
        {accion && <div className="ml-auto">{accion}</div>}
      </div>
      {children}
    </section>
  );
}

function Vacio({ icono: Icono, texto }: { icono: Icon; texto: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed py-6 text-center">
      <Icono className="size-5 text-muted-foreground/60" />
      <p className="text-sm text-muted-foreground">{texto}</p>
    </div>
  );
}

export function DetalleReparacionDialog({
  resguardo,
  onOpenChange,
  onActualizado,
  accionInicial,
}: {
  resguardo: string | null;
  onOpenChange: (open: boolean) => void;
  /** Orden del asistente de voz: al cargar el detalle abre además este formulario (nunca guarda nada por sí solo). */
  accionInicial?: string | null;
  /** Se llama además de refrescar el propio modal — para que la tabla y el
      Dashboard de la página no queden con el estado antiguo hasta que el
      usuario refresque manualmente después de cualquier acción de aquí. */
  onActualizado?: () => void;
}) {
  const [detalle, setDetalle] = useState<ReparacionDetalle | null>(null);
  const [soloEstaReparacion, setSoloEstaReparacion] = useState(false);
  const [mensajeAbiertoId, setMensajeAbiertoId] = useState<number | null>(null);
  const mensajes = useMensajesCliente(detalle?.cliente.email, detalle ? String(detalle.resguardo) : "", soloEstaReparacion);
  const whatsapp = useWhatsappCliente(detalle?.cliente.telefono);
  // El asistente de ayuda sabe qué resguardo está abierto ("¿cuándo se generó este resguardo?").
  useContextoAsistente(detalle ? { tipo: "resguardo", id: String(detalle.resguardo) } : null);
  const [error, setError] = useState<string | null>(null);
  const [nuevaObservacion, setNuevaObservacion] = useState("");
  const [enviandoObservacion, setEnviandoObservacion] = useState(false);
  const confirmar = useConfirm();
  const [finalizarAbierto, setFinalizarAbierto] = useState(false);
  const [entregaAbierta, setEntregaAbierta] = useState(false);
  const [entregaLocalAbierta, setEntregaLocalAbierta] = useState(false);
  const [marcarEnviadoAbierta, setMarcarEnviadoAbierta] = useState(false);
  const [problemaPiezaAbierto, setProblemaPiezaAbierto] = useState(false);
  const [nuevoPresupuestoAbierto, setNuevoPresupuestoAbierto] = useState(false);
  const [qrAbierto, setQrAbierto] = useState(false);
  const [iniciarReparacionAbierto, setIniciarReparacionAbierto] = useState(false);
  const [registrarPedidoAbierto, setRegistrarPedidoAbierto] = useState(false);
  const [gestionPptosAbierto, setGestionPptosAbierto] = useState(false);
  const [facturaAbierta, setFacturaAbierta] = useState(false);
  const [ticketRapidoAbierto, setTicketRapidoAbierto] = useState(false);
  const [anticipoAbierto, setAnticipoAbierto] = useState(false);
  const [editarPedidoAbierto, setEditarPedidoAbierto] = useState(false);
  const [recepcionAbierta, setRecepcionAbierta] = useState(false);
  const [imprimiendoResguardo, setImprimiendoResguardo] = useState(false);
  const [reenviarAbierto, setReenviarAbierto] = useState(false);
  const [imprimiendoEtiqueta, setImprimiendoEtiqueta] = useState(false);
  const [eliminarAbierto, setEliminarAbierto] = useState(false);
  const [garantiaNuevaAbierta, setGarantiaNuevaAbierta] = useState(false);
  const [clienteSeLoLlevoAbierto, setClienteSeLoLlevoAbierto] = useState(false);
  const [puntoLimpioAbierto, setPuntoLimpioAbierto] = useState(false);
  const esSuperadmin = useEsSuperadmin();

  async function imprimirEtiqueta() {
    if (!resguardo || imprimiendoEtiqueta) return;
    setImprimiendoEtiqueta(true);
    try {
      const ok = await imprimirEtiquetaResguardoConFeedback(resguardo);
      if (ok) {
        toast.success("Etiqueta enviada a la impresora");
        actualizarTodo();
      } else {
        toast.error("No se pudo imprimir — comprueba que el puente de impresión esté corriendo en este PC");
      }
    } finally {
      setImprimiendoEtiqueta(false);
    }
  }

  async function imprimirResguardo() {
    if (!resguardo || imprimiendoResguardo) return;
    setImprimiendoResguardo(true);
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/resguardo-html`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "No se pudo generar el resguardo");
      await imprimirHtml(data.html);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setImprimiendoResguardo(false);
    }
  }

  // La orden del asistente se aplica una sola vez, cuando llega el primer detalle.
  const accionPendienteRef = useRef<string | null>(accionInicial ?? null);

  function aplicarAccionInicial(d: ReparacionDetalle) {
    const accion = accionPendienteRef.current;
    accionPendienteRef.current = null;
    if (!accion) return;
    if (ENTREGA_CERRADA.includes(d.estadoEntrega)) {
      toast.info(`El resguardo ${d.resguardo} ya está entregado: no se puede abrir esa acción.`);
      return;
    }
    if (accion === "presupuesto") setNuevoPresupuestoAbierto(true);
    else if (accion === "pedido") setRegistrarPedidoAbierto(true);
    else if (accion === "finalizar") setFinalizarAbierto(true);
  }

  function cargarDetalle() {
    if (!resguardo) return;
    fetch(`/api/reparaciones/${resguardo}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.ok) throw new Error(data.error);
        setDetalle(data.detalle as ReparacionDetalle);
        aplicarAccionInicial(data.detalle as ReparacionDetalle);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Error desconocido"));
  }

  // Callback compuesto: cualquier acción de este modal refresca su propio
  // detalle Y avisa a la página (tabla + Dashboard), no solo lo primero.
  function actualizarTodo() {
    cargarDetalle();
    onActualizado?.();
  }

  useEffect(() => {
    if (!resguardo) return;
    setDetalle(null);
    setMensajeAbiertoId(null);
    setSoloEstaReparacion(false);
    setError(null);
    setNuevaObservacion("");
    cargarDetalle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resguardo]);

  async function enviarObservacion() {
    if (!resguardo || !nuevaObservacion.trim()) return;
    setEnviandoObservacion(true);
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/observaciones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: nuevaObservacion }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setNuevaObservacion("");
      cargarDetalle();
      toast.success("Observación añadida");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviandoObservacion(false);
    }
  }

  // Reproduce enviarAPuntoLimpio(): si el equipo se recibió por mensajería
  // hay que poder facturar la recogida, así que pasa por el mismo modal
  // completo que "Entregado en Local" (tipoEntrega RECICLAJE) — el caso
  // recibido en LOCAL se resuelve con la confirmación rápida de un clic,
  // sin pedir motivo aquí. El motivo (reparable/reciclaje interno/etc.) se
  // define después, desde la vista "Punto Limpio" — no al momento de enviar.
  async function enviarPuntoLimpio() {
    if (!resguardo) return;
    if (detalle && (detalle.tipoRecepcion || "LOCAL") === "ENVIO") {
      setPuntoLimpioAbierto(true);
      return;
    }
    const ok = await confirmar("¿Confirma que desea enviar este equipo a punto limpio (reciclaje)?");
    if (!ok) return;
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/salidas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "punto_limpio" }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(`Equipo enviado a punto limpio (${data.diasTotales} días)`);
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  // Reproduce solicitarPresupuestoDesdeGarantia() — el escape del estado
  // "Garantía" cuando el equipo resulta NO estar cubierto.
  async function noCubiertoPorGarantia() {
    if (!resguardo) return;
    const ok = await confirmar("¿El equipo NO está cubierto por garantía?\n\nSe cambiará el estado a 'Presupuesto Pendiente' para elaborar presupuesto.");
    if (!ok) return;
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/solicitar-presupuesto`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Estado cambiado a Presupuesto Pendiente");
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  async function cambiarEstadoPedidos(pedidoIds: string[], estado: string) {
    const res = await fetch("/api/pedidos/cambiar-estado", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pedidos: pedidoIds, estado }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Error desconocido");
  }

  // Reproduce marcarPiezaEnTransito() — confirmación simple, sin formulario.
  async function marcarEnTransito() {
    if (!detalle) return;
    const ok = await confirmar("¿Marcar pieza como En Tránsito?");
    if (!ok) return;
    const pedidoIds = detalle.pedidos.filter((p) => p.estado === "Pedido").map((p) => p.pedidoId);
    if (pedidoIds.length === 0) return;
    try {
      await cambiarEstadoPedidos(pedidoIds, "En Tránsito");
      toast.success("Pieza marcada como En Tránsito");
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  // Reproduce marcarPiezaRecibida(): confirmación directa si solo hay un
  // pedido pendiente; si hay varios, abre el selector con checkboxes.
  async function marcarPiezaRecibida() {
    if (!detalle) return;
    const pendientes = detalle.pedidos.filter((p) => p.estado === "Pedido" || p.estado === "En Tránsito");
    if (pendientes.length === 0) {
      toast.info("No hay pedidos pendientes de recibir");
      return;
    }
    if (pendientes.length > 1) {
      setRecepcionAbierta(true);
      return;
    }
    const p = pendientes[0];
    const desc = p.notas || "Sin descripción";
    const ok = await confirmar(`¿Confirma que la pieza ha sido recibida?\n\n• ${desc}${p.numeroPedido ? " — N° " + p.numeroPedido : ""}`);
    if (!ok) return;
    try {
      await cambiarEstadoPedidos([p.pedidoId], "Recibido");
      toast.success("Pieza marcada como recibida");
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  // Sin presupuesto de por medio (típico de Garantía: reparación gratuita,
  // sin nada que cobrar) no tiene sentido exigir un anticipo del 50% de
  // "nada" — el flujo normal (onClienteSeLleva → AnticipoDialog) bloqueaba
  // con "No hay presupuesto aceptado con importe para calcular el
  // anticipo" y no dejaba marcar "Cliente se lleva" de ningún modo (bug
  // real reportado). Aquí se hace lo mismo que marcarEquipoRecibido():
  // confirmación simple + toggle directo, sin pasar por facturación.
  async function marcarClienteSeLlevaDirecto() {
    if (!resguardo) return;
    const ok = await confirmar("¿El cliente se lleva el equipo mientras se resuelve la garantía?");
    if (!ok) return;
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/logistica`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "equipo_en_local", datos: { estado: "NO" } }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Cliente se llevó el equipo");
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  // Reproduce marcarEquipoRecibido() — el cliente trajo de vuelta el
  // equipo que se había llevado mientras llegaba la pieza.
  async function marcarEquipoRecibido() {
    if (!resguardo) return;
    const ok = await confirmar("¿El cliente trajo el equipo al local?");
    if (!ok) return;
    try {
      const res = await fetch(`/api/reparaciones/${resguardo}/logistica`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "equipo_recibido" }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Equipo recibido en el local");
      actualizarTodo();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  const sintoma = detalle ? separarSintoma(detalle.equipo.sintoma) : null;
  // Los cancelados no se listan, igual que en renderizarInfoDetallada().
  const pedidosVisibles = (detalle?.pedidos ?? []).filter((p) => p.estado !== "Cancelado");
  // Con el equipo ya entregado no tiene sentido crear/anular presupuestos
  // (la reparación está cerrada) — mismo criterio que MarcarGarantiaBoton.
  const reparacionCerrada = !!detalle && ENTREGA_CERRADA.includes(detalle.estadoEntrega);
  const tieneFacturaReal = !!detalle && !!(
    detalle.numeroFactura ||
    detalle.numeroFacturaRevision ||
    detalle.numeroFacturaAnticipo ||
    detalle.rectificativa?.numeroFactura ||
    detalle.rectificativaRevision?.numeroFactura ||
    detalle.corregida?.numeroFactura ||
    detalle.corregidaRevision?.numeroFactura
  );
  // "En historial": ya entregado Y ya facturado — a partir de ahí el
  // registro queda cerrado y no tiene sentido seguir editando cliente/equipo.
  const clienteEquipoBloqueado = reparacionCerrada && tieneFacturaReal;

  return (
    <Dialog open={resguardo !== null} onOpenChange={onOpenChange}>
      {/* p-0 / gap-0: la cabecera va a sangre y el cuerpo pone su propio
          padding, para poder pintar la barra de color de lado a lado. */}
      <DialogContent
        className={cn("flex max-h-[92vh] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl lg:flex-row", mensajeAbiertoId !== null && "sm:max-w-[min(96vw,90rem)]", "print:static print:max-h-none print:max-w-none print:translate-none print:overflow-visible print:shadow-none print:ring-0")}
        showCloseButton={false}
      >
        {/* El proveedor va aquí y no en el layout: así el motor de animación
            solo se descarga cuando se abre una reparación. */}
        <ProveedorAnimacion>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 bg-primary px-5 py-3.5 text-primary-foreground">
          <Setting2 className="size-5 shrink-0" variant="Bold" />
          <DialogTitle className="text-lg font-semibold tabular-nums">{resguardo}</DialogTitle>
          {detalle && (
            <>
              <EstadoBadge estado={detalle.estado} />
              {detalle.revisionPagada === "SI" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white">
                  <TickCircle className="size-3.5" variant="Bold" /> Revisión pagada
                </span>
              )}
            </>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="no-imprimir ml-auto text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            onClick={() => onOpenChange(false)}
            aria-label="Cerrar"
          >
            <CloseCircle className="size-5" />
          </Button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 print:overflow-visible">
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              Error al cargar el detalle: {error}
            </div>
          )}

          {!detalle && !error && (
            <div className="space-y-3">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}

          {detalle && sintoma && (
            // El detalle llega por fetch, así que aparece de golpe sobre el
            // esqueleto; una entrada corta suaviza ese salto.
            <m.div
              className="space-y-4"
              variants={listaAnim}
              initial="inicial"
              animate="visible"
            >
              {faltaCobrarRevision({ ...detalle, equipo: detalle.equipo.modelo }) && (
                <m.div variants={entrada}>
                  <p role="alert" className="no-imprimir flex items-start gap-2.5 rounded-xl border-2 border-amber-500 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                    <Warning2 className="mt-0.5 size-5 shrink-0" />
                    <span>
                      <strong>Revisión sin cobrar (20 € + IVA).</strong> Este resguardo no tiene ticket ni factura de revisión. Compruébalo antes de seguir.
                    </span>
                  </p>
                </m.div>
              )}

              <m.div variants={entrada}>
                <LogisticaPanel
                  detalle={detalle}
                  onActualizado={actualizarTodo}
                  onClienteSeLleva={() => setAnticipoAbierto(true)}
                  onClienteSeLlevaDirecto={marcarClienteSeLlevaDirecto}
                  onClienteLoTrajo={marcarEquipoRecibido}
                  bloqueado={clienteEquipoBloqueado}
                />
              </m.div>

              <m.section variants={entrada} className="rounded-xl border bg-card p-4">
                <div className="grid gap-5 sm:grid-cols-2">
                  <ClienteEditable detalle={detalle} onActualizado={actualizarTodo} bloqueado={clienteEquipoBloqueado} />
                  <EquipoEditable detalle={detalle} sintoma={sintoma} onActualizado={actualizarTodo} bloqueado={clienteEquipoBloqueado} />
                </div>

                <hr className="my-4" />

                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Estado actual
                  </h3>
                  <EstadoBadge estado={detalle.estado} />
                  {detalle.estado === "Garantía" && (
                    <Badge variant="outline" className="gap-1">
                      <ShieldTick className="size-3.5" /> Garantía
                    </Badge>
                  )}
                  {clienteEligioTicketSinFactura(detalle.observaciones) && (
                    <Badge variant="outline" className="gap-1 border-amber-300 text-amber-700 dark:border-amber-500/40 dark:text-amber-400">
                      <Ticket className="size-3.5" /> Sin factura — eligió Ticket
                    </Badge>
                  )}
                  <MarcarGarantiaBoton detalle={detalle} onActualizado={actualizarTodo} />
                  <FacturaRevisionBoton detalle={detalle} onActualizado={actualizarTodo} />
                  <EstadosEspecialesPanel detalle={detalle} onActualizado={actualizarTodo} />
                  <ComprobanteTransferenciaBoton detalle={detalle} onActualizado={actualizarTodo} />
                  <CasilleroBoton detalle={detalle} onActualizado={actualizarTodo} bloqueado={clienteEquipoBloqueado} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-3 sm:grid-cols-4">
                  <Dato label="Fecha entrega" valor={formatearFecha(detalle.fechaEntrega)} />
                  <Dato label="Estado entrega" valor={detalle.estadoEntrega} />
                  <Dato label="Nº factura" valor={detalle.numeroFactura} />
                  <Dato label="Recibido" valor={(detalle.tipoRecepcion || "LOCAL") === "ENVIO" ? "Por mensajería" : "En el local"} />
                  {/* equipoEnLocal dice si el equipo está ahora en el local, no cómo llegó: solo se muestra cuando no está. */}
                  {detalle.equipoEnLocal === "NO" && <Dato label="Equipo en local" valor="NO" />}
                  <Dato label="Etiqueta" valor={detalle.etiquetaImpresaEn ? `✓ Impresa ${formatearFechaHora(detalle.etiquetaImpresaEn)}` : "No impresa"} />
                </div>
              </m.section>

              <m.div variants={entrada}>
                <ProgresoTimeline detalle={detalle} />
              </m.div>

              <m.div variants={entrada}>
                <AccionRequerida
                detalle={detalle}
                callbacks={{
                  onGestionarPresupuestos: () => setGestionPptosAbierto(true),
                  onFinalizar: () => setFinalizarAbierto(true),
                  onMarcarEntregado: () => setEntregaAbierta(true),
                  onEntregadoLocal: () => setEntregaLocalAbierta(true),
                  onNoCubiertoPorGarantia: noCubiertoPorGarantia,
                  onClienteSeLlevaAnticipo: () => setAnticipoAbierto(true),
                  onClienteSeLoLlevo: () => setClienteSeLoLlevoAbierto(true),
                  onVerQr: () => setQrAbierto(true),
                  onIniciarReparacion: () => setIniciarReparacionAbierto(true),
                  onRegistrarPedido: () => setRegistrarPedidoAbierto(true),
                  onMarcarEnTransito: marcarEnTransito,
                  onMarcarPiezaRecibida: marcarPiezaRecibida,
                  onEditarPedido: () => setEditarPedidoAbierto(true),
                  onMarcarEquipoRecibido: marcarEquipoRecibido,
                  onEnviarPuntoLimpio: enviarPuntoLimpio,
                  onFacturacion: () => setFacturaAbierta(true),
                  onTicketRapido: () => setTicketRapidoAbierto(true),
                  onMarcarEnviadoRapido: () => setMarcarEnviadoAbierta(true),
                  onReportarProblemaPieza: () => setProblemaPiezaAbierto(true),
                  }}
                />
              </m.div>

              <m.div variants={entrada}>
                <Tabs defaultValue="informacion">
                <TabsList>
                  <TabsTrigger value="informacion">Información</TabsTrigger>
                  <TabsTrigger value="observaciones">Observaciones</TabsTrigger>
                  <TabsTrigger value="historial">Historial</TabsTrigger>
                  <TabsTrigger value="llamadas" className="gap-1.5">
                    <Call className="size-4" /> Llamadas
                  </TabsTrigger>
                  <TabsTrigger value="mensajes" className="gap-1.5">
                    <Sms className="size-4" /> Mensajes
                    {mensajes.sinLeer > 0 && <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white" title={`${mensajes.sinLeer} sin leer`}>{mensajes.sinLeer}</span>}
                  </TabsTrigger>
                  <TabsTrigger value="whatsapp" className="gap-1.5">
                    <Message className="size-4" /> WhatsApp
                    {whatsapp.sinLeer > 0 && <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white" title={`${whatsapp.sinLeer} sin leer`}>{whatsapp.sinLeer}</span>}
                  </TabsTrigger>
                </TabsList>

                {/* Dos columnas como renderizarInfoDetallada(): a la izquierda
                    los datos de recepción, a la derecha presupuestos, pedidos
                    y reparación. El contenedor lleva @container para que las
                    columnas colapsen por su propio ancho y no por el de la
                    ventana — dentro de un diálogo no son lo mismo. */}
                <TabsContent value="informacion" className="@container pt-4">
                  <div className="grid gap-6 @2xl:grid-cols-2">
                    <section>
                      <h4 className="mb-2 text-sm font-semibold text-primary">Datos de Recepción</h4>
                      <dl className="divide-y rounded-xl border">
                        <FilaDato etiqueta="Resguardo" valor={detalle.resguardo} />
                        <FilaDato etiqueta="Fecha Recepción" valor={formatearFecha(detalle.fechaRecepcion)} />
                        <FilaDato etiqueta="Cliente" valor={detalle.cliente.nombre} />
                        <FilaDato etiqueta="Teléfono" valor={<TelefonoLlamar telefono={detalle.cliente.telefono} resguardo={detalle.resguardo} nombre={detalle.cliente.nombre} />} />
                        <FilaDato etiqueta="Email" valor={detalle.cliente.email} />
                        <FilaDato etiqueta="Equipo" valor={detalle.equipo.modelo} />
                        <FilaDato etiqueta="Síntoma" valor={detalle.equipo.sintoma} />
                        <FilaDato etiqueta="Factura/Ticket" valor={<EstadoFactura detalle={detalle} />} />
                      </dl>
                      {/* Reproduce vfResenaCard (Index.html): en el original solo
                          vive dentro del modal de factura de reparación
                          "Reparado", así que una entrega por mensajería/punto
                          limpio (Presupuesto Rechazado, Garantía, etc.) nunca
                          tenía dónde gestionar la reseña después de entregar —
                          se muestra aquí, en la ficha, en cuanto el equipo ya
                          salió, sin importar por qué modal se facturó. */}
                      {reparacionCerrada && (
                        <div className="mt-4">
                          <TarjetaResena resguardo={detalle.resguardo} resena={detalle.resena} onActualizado={actualizarTodo} />
                        </div>
                      )}
                      {/* Firma y fotos del equipo al dejarlo (formulario de recepción, foto_url / firma_url): todas las
                          que se subieron, no solo la primera. */}
                      {(detalle.firmaIngresoUrl || detalle.fotosIngreso.length > 0) && (
                        <div className="mt-4">
                          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary">
                            <Gallery className="size-4" /> Ingreso
                            <span className="text-xs font-normal text-muted-foreground">· {detalle.fotosIngreso.length} foto{detalle.fotosIngreso.length !== 1 ? "s" : ""}</span>
                          </h4>
                          <div className="flex flex-wrap gap-2 rounded-xl border p-3">
                            {detalle.firmaIngresoUrl && (
                              <a href={`/api/formulario-cliente/archivo/${detalle.firmaIngresoUrl}`} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={`/api/formulario-cliente/archivo/${detalle.firmaIngresoUrl}`}
                                  alt="Firma de recepción"
                                  title="Firma de recepción"
                                  className="h-20 w-32 rounded-md border bg-white object-contain"
                                />
                              </a>
                            )}
                            {detalle.fotosIngreso.map((id) => (
                              <a key={id} href={`/api/formulario-cliente/archivo/${id}`} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={`/api/formulario-cliente/archivo/${id}`}
                                  alt="Foto del equipo (ingreso)"
                                  className="size-20 rounded-md border object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* Firma y fotos del equipo tomadas por el cliente en el
                          formulario público "Confirmar recogida" (formulario-
                          recogida/page.tsx) — solo aparece si ya se completó. */}
                      {(detalle.firmaRecogidaUrl || detalle.fotosRecogida.length > 0 || reparacionCerrada) && (
                        <div className="mt-4">
                          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary">
                            <Gallery className="size-4" /> Recogida
                            <span className="text-xs font-normal text-muted-foreground">· {detalle.fotosRecogida.length} foto{detalle.fotosRecogida.length !== 1 ? "s" : ""}</span>
                            {reparacionCerrada && <span className="ml-auto"><AnadirFotosRecogida resguardo={detalle.resguardo} onAnadidas={actualizarTodo} /></span>}
                          </h4>
                          <div className="flex flex-wrap gap-2 rounded-xl border p-3">
                            {detalle.firmaRecogidaUrl && (
                              <a href={`/api/formulario-cliente/archivo/${detalle.firmaRecogidaUrl}`} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={`/api/formulario-cliente/archivo/${detalle.firmaRecogidaUrl}`}
                                  alt="Firma de recogida"
                                  title="Firma de recogida"
                                  className="h-20 w-32 rounded-md border bg-white object-contain"
                                />
                              </a>
                            )}
                            {detalle.fotosRecogida.map((id) => (
                              <a key={id} href={`/api/formulario-cliente/archivo/${id}`} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={`/api/formulario-cliente/archivo/${id}`}
                                  alt="Foto del equipo (recogida)"
                                  className="size-20 rounded-md border object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>

                    <div className="space-y-5">
                      <Seccion
                        icono={Receipt}
                        titulo="Presupuestos"
                        cuenta={detalle.presupuestos.length}
                        accion={
                          !reparacionCerrada && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1.5"
                              onClick={() => setNuevoPresupuestoAbierto(true)}
                            >
                              <DocumentText className="size-3.5" /> Nuevo
                            </Button>
                          )
                        }
                      >
                        {detalle.presupuestos.length === 0 ? (
                          <Vacio icono={Receipt} texto="Todavía no hay ningún presupuesto." />
                        ) : (
                          <m.div className="space-y-2" variants={listaAnim} initial="inicial" animate="visible">
                            {detalle.presupuestos.map((p) => (
                              <PresupuestoCard
                                key={p.presupuestoId}
                                resguardo={detalle.resguardo}
                                presupuesto={p}
                                pedidos={detalle.pedidos}
                                revisionPagada={detalle.revisionPagada === "SI"}
                                reparacionCerrada={reparacionCerrada}
                                clienteNombre={detalle.cliente.nombre}
                                clienteEmail={detalle.cliente.email}
                                onActualizado={actualizarTodo}
                              />
                            ))}
                          </m.div>
                        )}
                        <PresupuestosEnvioBar
                          resguardo={detalle.resguardo}
                          presupuestos={detalle.presupuestos}
                          clienteTelefono={detalle.cliente.telefono}
                          onActualizado={actualizarTodo}
                        />
                      </Seccion>

                      <Seccion icono={Box} titulo="Pedidos" cuenta={pedidosVisibles.length}>
                        {pedidosVisibles.length === 0 ? (
                          <Vacio icono={Box} texto="No se ha pedido ninguna pieza." />
                        ) : (
                          <m.div className="space-y-2" variants={listaAnim} initial="inicial" animate="visible">
                            {pedidosVisibles.map((pd) => (
                              <PedidoCard key={pd.pedidoId} pedido={pd} />
                            ))}
                          </m.div>
                        )}
                      </Seccion>

                      {(detalle.tecnicoAsignado || detalle.fechaReparacion) && (
                        <section>
                          <h4 className="mb-2 text-sm font-semibold text-primary">Reparación</h4>
                          <dl className="divide-y rounded-xl border">
                            <FilaDato etiqueta="Técnico" valor={detalle.tecnicoAsignado} />
                            <FilaDato
                              etiqueta="Fecha Reparación"
                              valor={formatearFecha(detalle.fechaReparacion)}
                            />
                          </dl>
                        </section>
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="observaciones" className="space-y-3 pt-3">
                  <p className="whitespace-pre-wrap rounded-md border bg-muted/30 p-2.5 text-sm">
                    {detalle.observaciones || "Sin observaciones registradas."}
                  </p>
                  <div className="space-y-2">
                    <Textarea
                      rows={2}
                      placeholder="Añadir una observación..."
                      value={nuevaObservacion}
                      onChange={(e) => setNuevaObservacion(e.target.value)}
                    />
                    <Button
                      size="sm"
                      className="gap-1.5"
                      disabled={enviandoObservacion || !nuevaObservacion.trim()}
                      onClick={enviarObservacion}
                    >
                      <Send2 className="size-3.5" />{" "}
                      {enviandoObservacion ? "Enviando..." : "Añadir observación"}
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="historial" className="pt-3">
                  {detalle.historialEventos.length === 0 && (
                    <p className="text-sm text-muted-foreground">Sin eventos registrados.</p>
                  )}
                  <ol>
                    {detalle.historialEventos.map((ev, i) => {
                      const meta = derivarEventoHistorial(ev.tipo);
                      const Icono = meta.icon;
                      const esUltimo = i === detalle.historialEventos.length - 1;
                      // Un número de factura reservado no se libera nunca: si
                      // este evento vino de una rectificativa/corregida que
                      // luego quedó sustituida por otra más reciente, este es
                      // el único sitio de la app donde su PDF sigue siendo
                      // accesible.
                      let urlPdf = "";
                      try {
                        const extra = ev.datosExtra ? JSON.parse(ev.datosExtra) : null;
                        if (extra && typeof extra.url_pdf === "string" && /^https?:\/\//i.test(extra.url_pdf)) urlPdf = extra.url_pdf;
                      } catch { /* datosExtra no es JSON válido o no trae url_pdf */ }
                      return (
                        <li key={ev.eventoId} className="relative flex gap-3">
                          {!esUltimo && <span className="absolute top-8 bottom-0 left-3.75 w-px bg-border" />}
                          <span className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ${meta.clase}`}>
                            <Icono className="size-4" />
                          </span>
                          <div className={`min-w-0 flex-1 pt-1 ${esUltimo ? "pb-0" : "pb-5"}`}>
                            <p className="text-sm whitespace-pre-line text-foreground">{ev.descripcion}</p>
                            <div className="mt-0.5 flex items-center gap-2">
                              <p className="text-xs text-muted-foreground">{formatearFechaHora(ev.fechaHora)}</p>
                              {urlPdf && (
                                <a href={urlPdf} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                                  Ver PDF
                                </a>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </TabsContent>

                <TabsContent value="llamadas" className="pt-3">
                  <PanelLlamadas resguardo={String(detalle.resguardo)} esSuperadmin={esSuperadmin} />
                </TabsContent>

                <TabsContent value="mensajes" className="pt-3">
                  <PanelMensajes resguardo={String(detalle.resguardo)} datos={mensajes} soloEstaReparacion={soloEstaReparacion} onCambiarAlcance={setSoloEstaReparacion} abiertoId={mensajeAbiertoId} onAbrir={(m) => setMensajeAbiertoId(m.id)} />
                </TabsContent>

                <TabsContent value="whatsapp" className="pt-3">
                  <PanelWhatsapp datos={whatsapp} />
                </TabsContent>
                </Tabs>
              </m.div>
            </m.div>
          )}
        </div>

        <footer className="no-imprimir flex justify-end gap-2 border-t bg-muted/50 px-5 py-3">
          {esSuperadmin && detalle && (
            <Button variant="destructive" className="mr-auto gap-1.5" onClick={() => setEliminarAbierto(true)}>
              <Trash className="size-4" /> Eliminar
            </Button>
          )}
          {detalle && (ENTREGA_CERRADA.includes(detalle.estadoEntrega) || detalle.estado === "Reparado") && (
            <Button className="gap-1.5 border border-black bg-black text-white hover:bg-zinc-800 hover:text-white dark:border-zinc-600 dark:hover:bg-zinc-800" onClick={() => setGarantiaNuevaAbierta(true)} title="El equipo vuelve mal reparado: abre un resguardo nuevo en garantía con los datos ya cargados">
              <ShieldTick className="size-4" /> Nuevo resguardo en garantía
            </Button>
          )}
          <Button variant="outline" className="gap-1.5" disabled={imprimiendoResguardo} onClick={imprimirResguardo}>
            <Printer className="size-4" /> {imprimiendoResguardo ? "Generando..." : "Imprimir resguardo"}
          </Button>
          {detalle && (
            <Button variant="outline" className="gap-1.5" onClick={() => setReenviarAbierto(true)} title="Vuelve a enviar al cliente el correo con la hoja de recepción en PDF y las fotos">
              <Send2 className="size-4" /> Enviar resguardo por correo
            </Button>
          )}
          <Button variant="outline" className="gap-1.5" disabled={imprimiendoEtiqueta} onClick={imprimirEtiqueta} title="Etiqueta física para pegar en el equipo (datos de Kelatos + código de barras)">
            <ScanBarcode className="size-4" /> {imprimiendoEtiqueta ? "Imprimiendo..." : "Imprimir etiqueta"}
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </footer>
        </div>
        {mensajeAbiertoId !== null && (
          <aside className="no-imprimir flex max-h-[50vh] min-h-0 w-full flex-col border-t lg:max-h-none lg:w-[38rem] lg:shrink-0 lg:border-l lg:border-t-0">
            <PanelMensajeAbierto id={mensajeAbiertoId} correo={mensajes.correo} onCerrar={() => setMensajeAbiertoId(null)} onLeido={mensajes.marcarLeidoLocal} />
          </aside>
        )}
        </ProveedorAnimacion>
      </DialogContent>

      {detalle && (
        <GarantiaNuevoResguardoDialog
          detalle={detalle}
          open={garantiaNuevaAbierta}
          onOpenChange={setGarantiaNuevaAbierta}
          onCreado={() => { onOpenChange(false); onActualizado?.(); }}
        />
      )}

      {detalle && (
        <ReenviarResguardoDialog
          open={reenviarAbierto}
          onOpenChange={setReenviarAbierto}
          resguardo={String(detalle.resguardo)}
          emailActual={detalle.cliente.email || ""}
          alEnviar={() => { actualizarTodo(); onActualizado?.(); }}
        />
      )}

      {detalle && (
        <EliminarRegistroDialog
          tipo="reparación"
          id={detalle.resguardo}
          apiUrl={`/api/reparaciones/${detalle.resguardo}`}
          open={eliminarAbierto}
          onOpenChange={setEliminarAbierto}
          onEliminado={() => { onOpenChange(false); onActualizado?.(); }}
        />
      )}

      {detalle && (
        <>
          <FinalizarReparacionDialog
            detalle={detalle}
            open={finalizarAbierto}
            onOpenChange={setFinalizarAbierto}
            onFinalizada={actualizarTodo}
          />
          <EntregarConFacturaDialog
            detalle={detalle}
            tipoEntrega="ENTREGADO"
            open={entregaAbierta}
            onOpenChange={setEntregaAbierta}
            onCompletado={actualizarTodo}
          />
          <EntregarConFacturaDialog
            detalle={detalle}
            tipoEntrega="RECICLAJE"
            open={puntoLimpioAbierto}
            onOpenChange={setPuntoLimpioAbierto}
            onCompletado={actualizarTodo}
          />
          <ConfirmarEntregaLocalDialog
            resguardo={detalle.resguardo}
            open={entregaLocalAbierta}
            onOpenChange={setEntregaLocalAbierta}
            onEntregado={actualizarTodo}
          />
          <MarcarEnviadoDialog
            resguardo={detalle.resguardo}
            open={marcarEnviadoAbierta}
            onOpenChange={setMarcarEnviadoAbierta}
            onEnviado={actualizarTodo}
          />
          <AnticipoDialog
            detalle={detalle}
            open={anticipoAbierto}
            onOpenChange={setAnticipoAbierto}
            onCompletado={actualizarTodo}
          />
          <ClienteSeLoLlevoDialog
            resguardo={detalle.resguardo}
            open={clienteSeLoLlevoAbierto}
            onOpenChange={setClienteSeLoLlevoAbierto}
            onConfirmado={actualizarTodo}
          />
          <FacturaReparacionDialog
            detalle={detalle}
            open={facturaAbierta}
            onOpenChange={setFacturaAbierta}
            onGenerada={actualizarTodo}
          />
          <TicketManualDialog
            resguardo={detalle.resguardo}
            detalle={detalle}
            open={ticketRapidoAbierto}
            onOpenChange={setTicketRapidoAbierto}
            onGenerado={actualizarTodo}
          />
          <PresupuestoFormDialog
            resguardo={detalle.resguardo}
            presupuestoExistente={null}
            revisionPagada={detalle.revisionPagada === "SI"}
            open={nuevoPresupuestoAbierto}
            onOpenChange={setNuevoPresupuestoAbierto}
            onGuardado={actualizarTodo}
          />
          <QrRecogidaDialog resguardo={detalle.resguardo} open={qrAbierto} onOpenChange={setQrAbierto} />
          <IniciarReparacionDialog
            resguardo={detalle.resguardo}
            open={iniciarReparacionAbierto}
            onOpenChange={setIniciarReparacionAbierto}
            onIniciado={actualizarTodo}
          />
          <RegistrarPedidoDialog
            detalle={detalle}
            open={registrarPedidoAbierto}
            onOpenChange={setRegistrarPedidoAbierto}
            onRegistrado={actualizarTodo}
          />
          <RegistrarPedidoDialog
            detalle={detalle}
            modo="editar"
            open={editarPedidoAbierto}
            onOpenChange={setEditarPedidoAbierto}
            onRegistrado={actualizarTodo}
          />
          <ReportarProblemaPiezaDialog
            pedidosRecibidos={detalle.pedidos.filter((p) => p.estado === "Recibido")}
            open={problemaPiezaAbierto}
            onOpenChange={setProblemaPiezaAbierto}
            onReportado={actualizarTodo}
          />
          <RecepcionPedidosDialog
            pendientes={detalle.pedidos.filter((p) => p.estado === "Pedido" || p.estado === "En Tránsito")}
            open={recepcionAbierta}
            onOpenChange={setRecepcionAbierta}
            onRecibidos={actualizarTodo}
          />
          <GestionPresupuestosDialog
            detalle={detalle}
            open={gestionPptosAbierto}
            onOpenChange={setGestionPptosAbierto}
            onActualizado={actualizarTodo}
          />
        </>
      )}
    </Dialog>
  );
}

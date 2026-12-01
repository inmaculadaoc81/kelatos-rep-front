"use client";

import { PanelCompatibilidad } from "./panel-compatibilidad";

import { useEffect, useState } from "react";
import { Box, Clock, Link2, Truck, Trash, AddCircle, TickCircle, Book1 } from "@/lib/icons";
import { FacturasEnlazadasDialog } from "../facturas-recibidas/facturas-enlazadas-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { StockPieza, DatosStockPiezaForm, EnlaceCompra, PedidoStock, alinearCodigos, mapearEnlaceCompra, mapearPedidoStock } from "@/lib/stock-piezas";

function vacio(): DatosStockPiezaForm {
  return { referencia: "", nombre: "", nombreInternoProveedor: "", nombresInternoProveedorAlt: [], codigosInternoProveedorAlt: [], codigoProveedor: "", idPedidoProveedor: "", descripcion: "", categoria: "", ubicacion: "", ubicacion2: "", stockUbicacion2: 0, costeInterno: 0, precioCliente: 0, manoObra: 0, proveedor: "", stockDisponible: 0, stockMinimo: 0 };
}

function desdeExistente(p: StockPieza): DatosStockPiezaForm {
  return {
    referencia: p.referencia,
    nombre: p.nombre,
    nombreInternoProveedor: p.nombreInternoProveedor,
    nombresInternoProveedorAlt: p.nombresInternoProveedorAlt,
    codigosInternoProveedorAlt: p.codigosInternoProveedorAlt,
    codigoProveedor: p.codigoProveedor,
    idPedidoProveedor: p.idPedidoProveedor,
    descripcion: p.descripcion,
    categoria: p.categoria,
    ubicacion: p.ubicacion,
    ubicacion2: p.ubicacion2,
    stockUbicacion2: p.stockUbicacion2,
    costeInterno: p.costeInterno,
    precioCliente: p.precioCliente,
    manoObra: p.manoObra,
    proveedor: p.proveedor,
    stockDisponible: p.stockDisponible,
    stockMinimo: p.stockMinimo,
  };
}

function fechaCorta(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("es-ES");
}

/** Reproduce #modalStockPieza (Index.html): mismos campos, misma
    referencia-readOnly en edición, misma nota bajo "Mano de obra". */
export function PiezaStockFormDialog({
  piezaExistente,
  categorias,
  valoresIniciales,
  origenResguardo,
  puedeEditarCatalogo = true,
  open,
  onOpenChange,
  onGuardado,
}: {
  piezaExistente: StockPieza | null;
  categorias: string[];
  /** Precarga campos (p.ej. nombre) al abrir — usado desde Punto Limpio al registrar piezas de un reciclaje interno. */
  valoresIniciales?: Partial<DatosStockPiezaForm>;
  /** Resguardo de origen cuando la pieza procede de un reciclaje interno de Punto Limpio. */
  origenResguardo?: string;
  /** Si puede editar nombre/precio/categoría/proveedor/etc. (no afecta a
      pedir reposición ni marcar recibido, que siguen disponibles para
      cualquier empleado). Por defecto true: Punto Limpio y el alta desde
      "Subir pedido con IA" no pasan esta prop y mantienen su
      comportamiento de siempre. Petición del usuario, 2026-10-10: la
      cuenta de soporte (empleado) ya no gestiona el catálogo, solo el
      superadmin. */
  puedeEditarCatalogo?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Al crear una pieza recibe su referencia. */
  onGuardado: (referenciaCreada?: string) => void;
}) {
  const [datos, setDatos] = useState<DatosStockPiezaForm>(() => (piezaExistente ? desdeExistente(piezaExistente) : { ...vacio(), ...valoresIniciales }));
  const [enviando, setEnviando] = useState(false);
  const [nuevoNombreAlt, setNuevoNombreAlt] = useState("");
  const [nuevoCodigoAlt, setNuevoCodigoAlt] = useState("");
  const esEdicion = piezaExistente !== null;

  const [historial, setHistorial] = useState<{ id: number; fecha_hora: string; usuario: string | null; descripcion: string }[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);

  // Enlaces de compra y pedidos de reposición — petición del usuario,
  // 2026-09-04. Se cargan aparte del historial de cambios (misma pieza,
  // otro propósito): guardar dónde se compra cada pieza (varios enlaces
  // posibles) y registrar cuándo se pidió más stock y cuándo llegaría.
  const [enlaces, setEnlaces] = useState<EnlaceCompra[]>([]);
  const [pedidos, setPedidos] = useState<PedidoStock[]>([]);
  const [cargandoEnlaces, setCargandoEnlaces] = useState(false);
  const [nuevoProveedor, setNuevoProveedor] = useState("");
  const [nuevoCosto, setNuevoCosto] = useState("");
  const [nuevoEnlace, setNuevoEnlace] = useState("");
  const [agregandoEnlace, setAgregandoEnlace] = useState(false);
  const [pedirEnlace, setPedirEnlace] = useState<EnlaceCompra | null>(null);
  const [pedidoCantidad, setPedidoCantidad] = useState("1");
  const [pedidoFecha, setPedidoFecha] = useState("");
  const [registrandoPedido, setRegistrandoPedido] = useState(false);
  // Pedido de stock cuyas facturas (Libro de Compras) se están consultando.
  const [facturasDePedido, setFacturasDePedido] = useState<PedidoStock | null>(null);

  useEffect(() => {
    if (!open || !esEdicion || !piezaExistente) return;
    setCargandoHistorial(true);
    fetch(`/api/stock-piezas/${encodeURIComponent(piezaExistente.referencia)}/historial`)
      .then((r) => r.json())
      .then((data) => { if (data.ok) setHistorial(data.historial); })
      .finally(() => setCargandoHistorial(false));
  }, [open, esEdicion, piezaExistente]);

  function cargarEnlacesYPedidos(referencia: string) {
    setCargandoEnlaces(true);
    Promise.all([
      fetch(`/api/stock-piezas/${encodeURIComponent(referencia)}/enlaces`).then((r) => r.json()),
      fetch(`/api/stock-piezas/${encodeURIComponent(referencia)}/pedidos`).then((r) => r.json()),
    ])
      .then(([datosEnlaces, datosPedidos]) => {
        // Postgres devuelve NUMERIC como string ("42.92") — sin pasar por
        // el mapper, `costo` quedaba como string en un campo tipado
        // `number | null`, y e.costo.toFixed(2) explotaba en cuanto una
        // pieza tenía algún enlace de compra con costo cargado, tirando
        // abajo toda la página. Bug real reportado, 2026-09-18.
        if (datosEnlaces.ok) setEnlaces((datosEnlaces.enlaces as Parameters<typeof mapearEnlaceCompra>[0][]).map(mapearEnlaceCompra));
        if (datosPedidos.ok) setPedidos((datosPedidos.pedidos as Parameters<typeof mapearPedidoStock>[0][]).map(mapearPedidoStock));
      })
      .finally(() => setCargandoEnlaces(false));
  }

  useEffect(() => {
    if (!open || !esEdicion || !piezaExistente) return;
    cargarEnlacesYPedidos(piezaExistente.referencia);
  }, [open, esEdicion, piezaExistente]);

  function actualizar<K extends keyof DatosStockPiezaForm>(campo: K, valor: DatosStockPiezaForm[K]) {
    setDatos((prev) => ({ ...prev, [campo]: valor }));
  }

  // La misma pieza puede llamarse distinto según el proveedor — se guardan
  // en la propia fila (no es una tabla aparte como "Enlaces de compra"),
  // así que solo se tocan en local y se mandan juntas al Guardar/Crear.
  // Petición del usuario, 2026-10-12.
  // Cada nombre alternativo lleva su propio código de proveedor (cada proveedor usa su código): las dos listas van siempre
  // en el mismo orden y miden lo mismo. Petición del usuario, 2026-10-27.
  const codigosAlt = alinearCodigos(datos.nombresInternoProveedorAlt, datos.codigosInternoProveedorAlt);

  function agregarNombreAlt() {
    const n = nuevoNombreAlt.trim();
    const c = nuevoCodigoAlt.trim();
    if (!n) return;
    if (datos.nombresInternoProveedorAlt.some((x) => x.toLowerCase() === n.toLowerCase())) {
      setNuevoNombreAlt("");
      setNuevoCodigoAlt("");
      return;
    }
    setDatos((d) => ({
      ...d,
      nombresInternoProveedorAlt: [...d.nombresInternoProveedorAlt, n],
      codigosInternoProveedorAlt: [...alinearCodigos(d.nombresInternoProveedorAlt, d.codigosInternoProveedorAlt), c],
    }));
    setNuevoNombreAlt("");
    setNuevoCodigoAlt("");
  }

  function quitarNombreAlt(indice: number) {
    setDatos((d) => ({
      ...d,
      nombresInternoProveedorAlt: d.nombresInternoProveedorAlt.filter((_, i) => i !== indice),
      codigosInternoProveedorAlt: alinearCodigos(d.nombresInternoProveedorAlt, d.codigosInternoProveedorAlt).filter((_, i) => i !== indice),
    }));
  }

  /** Cambia el código de un nombre alternativo ya añadido. */
  function cambiarCodigoAlt(indice: number, codigo: string) {
    setDatos((d) => ({
      ...d,
      codigosInternoProveedorAlt: alinearCodigos(d.nombresInternoProveedorAlt, d.codigosInternoProveedorAlt).map((c, i) => (i === indice ? codigo : c)),
    }));
  }

  async function guardar() {
    if (!datos.referencia.trim()) return toast.error("La referencia es obligatoria");
    // Mismas reglas que el servidor, pero diciendo exactamente qué falla (antes solo salía «entre 3 y 60 caracteres»).
    if (!esEdicion) {
      const ref = datos.referencia.trim();
      if (ref.length < 3) return toast.error(`La referencia es demasiado corta (${ref.length}): mínimo 3 caracteres.`);
      if (ref.length > 60) return toast.error(`La referencia es demasiado larga (${ref.length}): máximo 60 caracteres. Usa un código corto y pon el nombre completo en «Nombre comercial».`);
      if (/\s/.test(ref)) return toast.error("La referencia no puede llevar espacios: usa guiones, p. ej. TM-001.");
      if (!/^[A-Za-z0-9]/.test(ref)) return toast.error("La referencia debe empezar por una letra o un número.");
      const raro = ref.match(/[^A-Za-z0-9._\/-]/);
      if (raro) return toast.error(`La referencia lleva un carácter no permitido («${raro[0]}»): solo letras, números, punto, guion o barra.`);
    }
    if (!datos.nombre.trim() && !datos.nombreInternoProveedor.trim()) {
      return toast.error("Pon al menos el nombre comercial o el nombre interno de proveedor");
    }

    setEnviando(true);
    try {
      const url = esEdicion ? `/api/stock-piezas/${encodeURIComponent(piezaExistente!.referencia)}` : "/api/stock-piezas";
      const res = await fetch(url, {
        method: esEdicion ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, referencia: datos.referencia.trim().toUpperCase(), origenResguardo }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success(esEdicion ? "Pieza actualizada" : "Pieza creada");
      onOpenChange(false);
      onGuardado(esEdicion ? undefined : datos.referencia.trim().toUpperCase());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  async function agregarEnlace() {
    if (!piezaExistente) return;
    if (!nuevoEnlace.trim()) return toast.error("El enlace de compra es obligatorio");
    setAgregandoEnlace(true);
    try {
      const res = await fetch(`/api/stock-piezas/${encodeURIComponent(piezaExistente.referencia)}/enlaces`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proveedor: nuevoProveedor, costo: nuevoCosto ? Number(nuevoCosto) : null, enlace: nuevoEnlace }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Enlace agregado");
      setNuevoProveedor("");
      setNuevoCosto("");
      setNuevoEnlace("");
      cargarEnlacesYPedidos(piezaExistente.referencia);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setAgregandoEnlace(false);
    }
  }

  async function eliminarEnlace(id: number) {
    if (!piezaExistente) return;
    try {
      const res = await fetch(`/api/stock-piezas/enlaces/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      setEnlaces((prev) => prev.filter((e) => e.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  async function confirmarPedido() {
    if (!piezaExistente || !pedirEnlace) return;
    const cantidad = Number.parseInt(pedidoCantidad, 10);
    if (!Number.isFinite(cantidad) || cantidad <= 0) return toast.error("La cantidad debe ser mayor que 0");
    setRegistrandoPedido(true);
    try {
      const res = await fetch(`/api/stock-piezas/${encodeURIComponent(piezaExistente.referencia)}/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enlaceId: pedirEnlace.id, cantidad, fechaEstimadaLlegada: pedidoFecha || null }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Pedido registrado");
      setPedirEnlace(null);
      setPedidoCantidad("1");
      setPedidoFecha("");
      cargarEnlacesYPedidos(piezaExistente.referencia);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setRegistrandoPedido(false);
    }
  }

  async function marcarRecibido(id: number) {
    if (!piezaExistente) return;
    try {
      const res = await fetch(`/api/stock-piezas/pedidos/${id}/recibido`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      toast.success("Pedido marcado como recibido — stock actualizado");
      cargarEnlacesYPedidos(piezaExistente.referencia);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  async function cancelarPedido(id: number) {
    if (!piezaExistente) return;
    try {
      const res = await fetch(`/api/stock-piezas/pedidos/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Error desconocido");
      cargarEnlacesYPedidos(piezaExistente.referencia);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error desconocido");
    }
  }

  // Solo bloquea los campos del catálogo (nombre/precio/categoría/...) — los
  // pedidos de reposición y "Recibido" de más abajo siguen activos siempre.
  const soloLecturaCatalogo = esEdicion && !puedeEditarCatalogo;

  const pedidosPendientes = pedidos.filter((p) => p.estado === "pendiente");
  const pedidosRecibidos = pedidos.filter((p) => p.estado === "recibido").slice(0, 5);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (enviando) return;
        if (!o) setDatos(piezaExistente ? desdeExistente(piezaExistente) : { ...vacio(), ...valoresIniciales });
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-xl sm:max-w-xl" showCloseButton={!enviando}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Box className="size-5" /> {esEdicion ? "Editar pieza" : "Nueva pieza"}
          </DialogTitle>
        </DialogHeader>

        {soloLecturaCatalogo && (
          <p className="-mt-1 text-xs text-muted-foreground">
            Solo el superadmin puede cambiar estos datos — puedes seguir pidiendo reposición y marcando pedidos como recibidos más abajo.
          </p>
        )}

        {piezaExistente && open && <PanelCompatibilidad referencia={piezaExistente.referencia} />}

        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="spReferencia">Referencia *</Label>
              <Input
                id="spReferencia"
                placeholder="Ej: TM-001"
                className="uppercase"
                value={datos.referencia}
                disabled={esEdicion}
                onChange={(e) => actualizar("referencia", e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="spNombre">Nombre comercial</Label>
              <Input id="spNombre" placeholder="Ej: Cuchilla Thermomix" value={datos.nombre} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("nombre", e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="spNombreInterno">Nombre interno (proveedor)</Label>
              <Input
                id="spNombreInterno"
                placeholder="Nombre exacto tal cual lo pone el proveedor"
                value={datos.nombreInternoProveedor}
                disabled={soloLecturaCatalogo}
                onChange={(e) => actualizar("nombreInternoProveedor", e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Lo usa la IA de &quot;Subir pedido con IA&quot; para reconocer esta pieza — obligatorio si no hay nombre comercial.</p>

              {datos.nombresInternoProveedorAlt.length > 0 && (
                <div className="space-y-1 pt-1">
                  {datos.nombresInternoProveedorAlt.map((n, i) => (
                    <div key={`${n}-${i}`} className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1 text-xs" title={n}>{n}</span>
                      <Input
                        className="h-7 w-36 shrink-0 text-xs"
                        placeholder="Código de proveedor"
                        value={codigosAlt[i]}
                        disabled={soloLecturaCatalogo}
                        onChange={(e) => cambiarCodigoAlt(i, e.target.value)}
                        aria-label={`Código de proveedor de «${n}»`}
                      />
                      {!soloLecturaCatalogo && (
                        <button type="button" className="shrink-0 text-muted-foreground hover:text-destructive" title="Quitar este nombre alternativo" onClick={() => quitarNombreAlt(i)}>
                          <Trash className="size-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {!soloLecturaCatalogo && (
                <div className="flex items-center gap-1.5 pt-1">
                  <Input
                    className="h-7 min-w-0 flex-1 text-xs"
                    placeholder="Otro nombre con el que algún proveedor la llame…"
                    value={nuevoNombreAlt}
                    onChange={(e) => setNuevoNombreAlt(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregarNombreAlt(); } }}
                  />
                  <Input
                    className="h-7 w-36 shrink-0 text-xs"
                    placeholder="Su código (opcional)"
                    value={nuevoCodigoAlt}
                    onChange={(e) => setNuevoCodigoAlt(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregarNombreAlt(); } }}
                    aria-label="Código de proveedor del nombre alternativo"
                  />
                  <Button size="icon-sm" variant="outline" className="h-7 w-7 shrink-0" onClick={agregarNombreAlt} title="Añadir nombre alternativo con su código">
                    <AddCircle className="size-3.5" />
                  </Button>
                </div>
              )}
              {datos.nombresInternoProveedorAlt.length === 0 && !soloLecturaCatalogo && (
                <p className="text-[11px] text-muted-foreground">Si otro proveedor usa otro nombre y otro código para la misma pieza, añádelos aquí: la IA también los reconocerá.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spCodigoProveedor">Código de proveedor</Label>
              <Input id="spCodigoProveedor" value={datos.codigoProveedor} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("codigoProveedor", e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Ej: el &quot;Cod. fabricante&quot; de la columna del proveedor.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="spIdPedidoProveedor">ID de pedido (proveedor)</Label>
            <Input
              id="spIdPedidoProveedor"
              placeholder="Ej: R696190 (el código corto junto al nombre)"
              value={datos.idPedidoProveedor}
              disabled={soloLecturaCatalogo}
              onChange={(e) => actualizar("idPedidoProveedor", e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">Tercera seña para que la IA reconozca la pieza — opcional, basta con una de las tres.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="spCategoria">Categoría</Label>
            <Input id="spCategoria" list="spCategoriasList" placeholder="Ej: Thermomix, Robots..." value={datos.categoria} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("categoria", e.target.value)} />
            <datalist id="spCategoriasList">
              {categorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <fieldset className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Dónde está y cuántas hay</legend>
            {([1, 2] as const).map((n) => {
              const enDos = datos.stockUbicacion2 || 0;
              const cantidad = n === 1 ? datos.stockDisponible - enDos : enDos;
              return (
                <div key={n} className="grid grid-cols-[1fr_7rem] gap-3">
                  <div className="space-y-1">
                    <Label htmlFor={`spUbicacion${n}`}>Ubicación {n}</Label>
                    <Input id={`spUbicacion${n}`} placeholder={n === 1 ? "Ej: Estantería A · Cajón 3" : "Ej: Almacén"} value={(n === 1 ? datos.ubicacion : datos.ubicacion2) || ""} disabled={soloLecturaCatalogo}
                      onChange={(e) => actualizar(n === 1 ? "ubicacion" : "ubicacion2", e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`spCantidad${n}`}>Cantidad</Label>
                    <Input id={`spCantidad${n}`} type="number" min={0} step="1" value={cantidad} disabled={soloLecturaCatalogo}
                      onChange={(e) => {
                        const v = Math.max(0, parseInt(e.target.value) || 0);
                        // Al cambiar una cantidad, la otra se queda como está y el total se recalcula.
                        setDatos((d) => {
                          const dos = d.stockUbicacion2 || 0;
                          return n === 1 ? { ...d, stockDisponible: v + dos } : { ...d, stockUbicacion2: v, stockDisponible: d.stockDisponible - dos + v };
                        });
                      }} />
                  </div>
                </div>
              );
            })}
            <p className="flex items-baseline justify-between border-t pt-2 text-sm">
              <span className="text-muted-foreground">Stock total (se suma solo)</span>
              <strong className="text-base tabular-nums">{datos.stockDisponible}</strong>
            </p>
            <p className="text-[11px] text-muted-foreground">Cuando se usa una pieza se descuenta primero de la ubicación 1 y después de la 2. Las entradas van a la 1.</p>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="spDescripcion">Descripción / notas</Label>
            <Input id="spDescripcion" placeholder="Modelo compatible, observaciones..." value={datos.descripcion} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("descripcion", e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="spCoste">Coste interno (€)</Label>
              <Input id="spCoste" type="number" min={0} step="0.01" value={datos.costeInterno} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("costeInterno", parseFloat(e.target.value) || 0)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spPrecio">Precio cliente (€)</Label>
              <Input id="spPrecio" type="number" min={0} step="0.01" value={datos.precioCliente} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("precioCliente", parseFloat(e.target.value) || 0)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="spManoObra">Mano de obra (€)</Label>
              <Input id="spManoObra" type="number" min={0} step="0.01" value={datos.manoObra} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("manoObra", parseFloat(e.target.value) || 0)} />
              <p className="text-[11px] text-muted-foreground">Se suma automáticamente al elegir la pieza en presupuestos/facturas.</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="spProveedor">Proveedor</Label>
              <Input id="spProveedor" value={datos.proveedor} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("proveedor", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spStockMin">Stock mínimo (alerta)</Label>
              <Input id="spStockMin" type="number" min={0} step="1" value={datos.stockMinimo} disabled={soloLecturaCatalogo} onChange={(e) => actualizar("stockMinimo", parseInt(e.target.value) || 0)} />
            </div>
          </div>

          {esEdicion && piezaExistente && (
            <div className="space-y-2 border-t pt-3">
              <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link2 className="size-3.5" /> Enlaces de compra
              </Label>

              {cargandoEnlaces && <p className="text-xs text-muted-foreground">Cargando…</p>}

              {!cargandoEnlaces && enlaces.length > 0 && (
                <div className="space-y-1.5">
                  {enlaces.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 rounded-md border bg-muted/20 p-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-medium">{e.proveedor || "Sin proveedor"}</span>
                          {e.costo !== null && <span className="text-muted-foreground">{e.costo.toFixed(2)} €</span>}
                        </div>
                        <a href={e.enlace} target="_blank" rel="noreferrer" className="block truncate text-xs text-primary hover:underline">
                          {e.enlace}
                        </a>
                      </div>
                      <Button size="sm" variant="outline" className="h-7 shrink-0 gap-1" onClick={() => setPedirEnlace(e)}>
                        <Truck className="size-3.5" /> Pedir
                      </Button>
                      {!soloLecturaCatalogo && (
                        <button type="button" className="shrink-0 text-muted-foreground hover:text-destructive" title="Eliminar enlace" onClick={() => eliminarEnlace(e.id)}>
                          <Trash className="size-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!soloLecturaCatalogo && (
                <div className="flex items-end gap-1.5">
                  <div className="w-28 space-y-1">
                    <Label className="text-[11px]">Proveedor</Label>
                    <Input className="h-8 text-xs" value={nuevoProveedor} onChange={(e) => setNuevoProveedor(e.target.value)} />
                  </div>
                  <div className="w-20 space-y-1">
                    <Label className="text-[11px]">Costo (€)</Label>
                    <Input className="h-8 text-xs" type="number" min={0} step="0.01" value={nuevoCosto} onChange={(e) => setNuevoCosto(e.target.value)} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label className="text-[11px]">Enlace *</Label>
                    <Input className="h-8 text-xs" placeholder="https://..." value={nuevoEnlace} onChange={(e) => setNuevoEnlace(e.target.value)} />
                  </div>
                  <Button size="icon-sm" className="h-8 w-8 shrink-0" onClick={agregarEnlace} disabled={agregandoEnlace} title="Agregar enlace">
                    <AddCircle className="size-4" />
                  </Button>
                </div>
              )}

              {pedidosPendientes.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <Label className="text-[11px] text-muted-foreground">Pedidos en camino</Label>
                  {pedidosPendientes.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 rounded-md bg-amber-50 px-2 py-1.5 text-xs dark:bg-amber-500/10">
                      <span>
                        <strong>{p.cantidad}</strong> unidad(es){p.proveedor ? ` — ${p.proveedor}` : ""}{p.costoUnitario !== null ? ` · ${p.costoUnitario.toLocaleString("es-ES", { style: "currency", currency: "EUR" })}/ud.` : ""}
                        {p.fechaEstimadaLlegada ? ` · llega aprox. ${fechaCorta(p.fechaEstimadaLlegada)}` : ""}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[11px]" onClick={() => setFacturasDePedido(p)} title="Facturas del Libro de Compras enlazadas a este pedido">
                          <Book1 className="size-3" /> Facturas
                        </Button>
                        <Button size="sm" variant="outline" className="h-6 gap-1 px-2 text-[11px]" onClick={() => marcarRecibido(p.id)}>
                          <TickCircle className="size-3" /> Recibido
                        </Button>
                        <button type="button" className="text-muted-foreground hover:text-destructive" title="Cancelar pedido" onClick={() => cancelarPedido(p.id)}>
                          <Trash className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pedidosRecibidos.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <Label className="text-[11px] text-muted-foreground">Pedidos recibidos (últimos)</Label>
                  {pedidosRecibidos.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1.5 text-xs">
                      <span><strong>{p.cantidad}</strong> unidad(es){p.proveedor ? ` — ${p.proveedor}` : ""}{p.costoUnitario !== null ? ` · ${p.costoUnitario.toLocaleString("es-ES", { style: "currency", currency: "EUR" })}/ud.` : ""}</span>
                      <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[11px]" onClick={() => setFacturasDePedido(p)} title="Facturas del Libro de Compras enlazadas a este pedido">
                        <Book1 className="size-3" /> Facturas
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <FacturasEnlazadasDialog
            tipo="stock"
            id={facturasDePedido?.id ?? null}
            titulo={`Facturas del pedido de stock #${facturasDePedido?.id ?? ""}`}
            open={!!facturasDePedido}
            onOpenChange={(o) => !o && setFacturasDePedido(null)}
          />

          {esEdicion && (
            <div className="space-y-1.5 border-t pt-3">
              <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3.5" /> Historial de cambios
              </Label>
              {cargandoHistorial && <p className="text-xs text-muted-foreground">Cargando…</p>}
              {!cargandoHistorial && historial.length === 0 && (
                <p className="text-xs text-muted-foreground">Sin cambios registrados todavía.</p>
              )}
              {!cargandoHistorial && historial.length > 0 && (
                <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-md border bg-muted/30 p-2">
                  {historial.map((h) => (
                    <div key={h.id} className="text-xs">
                      <span className="text-muted-foreground">
                        {new Date(h.fecha_hora).toLocaleString("es-ES")}
                        {h.usuario ? ` · ${h.usuario}` : ""}
                      </span>
                      <p>{h.descripcion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>
            {soloLecturaCatalogo ? "Cerrar" : "Cancelar"}
          </Button>
          {!soloLecturaCatalogo && (
            <Button onClick={guardar} disabled={enviando}>
              {enviando ? "Guardando..." : esEdicion ? "Guardar cambios" : "Crear pieza"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      <Dialog open={pedirEnlace !== null} onOpenChange={(o) => { if (!registrandoPedido && !o) setPedirEnlace(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle>Registrar pedido</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {pedirEnlace?.proveedor || "Proveedor"} — <span className="truncate">{pedirEnlace?.enlace}</span>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pedCantidad">Cantidad</Label>
              <Input id="pedCantidad" type="number" min={1} step="1" value={pedidoCantidad} onChange={(e) => setPedidoCantidad(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pedFecha">Llegada aproximada</Label>
              <Input id="pedFecha" type="date" value={pedidoFecha} onChange={(e) => setPedidoFecha(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setPedirEnlace(null)} disabled={registrandoPedido}>
              Cancelar
            </Button>
            <Button onClick={confirmarPedido} disabled={registrandoPedido}>
              {registrandoPedido ? "Guardando..." : "Confirmar pedido"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

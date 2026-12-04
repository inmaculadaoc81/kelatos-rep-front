/**
 * Réplica de cargarStockPiezas()/filtrarStockPiezas() (Index.html) sobre
 * GET /v1/lecturas/stock-piezas — catálogo de piezas de repuesto, distinto
 * de "Productos e Inventario" (productos de venta, ver lib/productos.ts).
 */

interface FilaStockPiezaSql {
  referencia: string;
  nombre: string | null;
  /** Nombre EXACTO tal cual lo pone el proveedor en su catálogo — usado
      por la IA de "Subir pedido con IA" para reconocer si un producto
      leído ya existe, mucho más fiable que comparar contra el nombre
      comercial. Petición del usuario, 2026-10-12. */
  nombre_interno_proveedor: string | null;
  /** Nombres alternativos al principal — la misma pieza puede llamarse
      distinto según el proveedor que la venda. Petición del usuario,
      2026-10-12. */
  nombres_interno_proveedor_alt: string[] | null;
  /** Código de proveedor de cada nombre alternativo (misma posición que en nombres_interno_proveedor_alt; '' si no tiene). */
  codigos_interno_proveedor_alt?: string[] | null;
  /** Código/ID del artículo en el catálogo del proveedor (si se conoce) —
      otra forma de identificarlo, aparte del nombre. */
  codigo_proveedor: string | null;
  /** Código corto que el proveedor muestra junto al nombre del artículo en
      su pantalla de pedido (p. ej. "#R696190" en ASWO) — distinto del
      código de fabricante. Tercera seña exacta para el emparejamiento
      automático. Petición del usuario, 2026-10-12. */
  id_pedido_proveedor: string | null;
  descripcion: string | null;
  coste_interno: string | number | null;
  precio_cliente: string | number | null;
  mano_obra: string | number | null;
  stock_disponible: number | null;
  /** Unidades asignadas a reparaciones en curso (presupuesto aceptado, aún sin descontar). */
  stock_reservado?: number | null;
  stock_reservado_pedidos?: number | null;
  reservada_cliente?: string | null;
  origen_resguardo?: string | null;
  stock_minimo: number | null;
  proveedor: string | null;
  categoria: string | null;
  /** Dónde está guardada la pieza en el local (estantería, cajón…). */
  ubicacion?: string | null;
  /** Segunda ubicación y cuántas de las unidades están allí; el resto está en la primera. stock_disponible es el total. */
  ubicacion_2?: string | null;
  stock_ubicacion_2?: number | null;
  activo: boolean | null;
}

export interface StockPieza {
  referencia: string;
  /** Nombre comercial — el que ve el cliente. Puede estar vacío en una
      pieza recién creada automáticamente desde un pantallazo, hasta que
      alguien le ponga uno a mano (ver nombreInternoProveedor). */
  nombre: string;
  nombreInternoProveedor: string;
  nombresInternoProveedorAlt: string[];
  /** Código de proveedor de cada nombre alternativo, en el mismo orden (siempre mide lo mismo que nombresInternoProveedorAlt). */
  codigosInternoProveedorAlt: string[];
  codigoProveedor: string;
  idPedidoProveedor: string;
  descripcion: string;
  costeInterno: number;
  precioCliente: number;
  manoObra: number;
  /** (precioCliente + manoObra) * 1.21 — mismo cálculo que _spEuro()/total del original. */
  totalCliente: number;
  stockDisponible: number;
  /** Unidades ya asignadas a reparaciones en curso: están en el almacén pero no se pueden usar para otra cosa. */
  stockReservado?: number;
  /** Parte de las reservadas que es para pedidos de clientes en espera (reparaciones y ventas). */
  stockReservadoPedidos?: number;
  /** Pieza «COMPRA POR PEDIDO»: cliente para el que está reservada y su pedido (V-n = venta n; si no, resguardo). */
  reservadaCliente?: string;
  reservadaPedido?: string;
  stockMinimo: number;
  proveedor: string;
  categoria: string;
  ubicacion: string;
  ubicacion2: string;
  stockUbicacion2: number;
  activo: boolean;
  stockBajo: boolean;
}

export interface DatosStockPiezaForm {
  referencia: string;
  nombre: string;
  nombreInternoProveedor: string;
  nombresInternoProveedorAlt: string[];
  codigosInternoProveedorAlt?: string[];
  codigoProveedor: string;
  idPedidoProveedor: string;
  descripcion: string;
  categoria: string;
  ubicacion?: string;
  ubicacion2?: string;
  stockUbicacion2?: number;
  costeInterno: number;
  precioCliente: number;
  manoObra: number;
  proveedor: string;
  stockDisponible: number;
  stockMinimo: number;
  /** Resguardo de origen cuando la pieza procede de un reciclaje interno de Punto Limpio. */
  origenResguardo?: string;
}

function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export interface EnlaceCompra {
  id: number;
  referencia: string;
  proveedor: string;
  costo: number | null;
  enlace: string;
  fechaCreacion: string | null;
  usuario: string | null;
}

export type EstadoPedidoStock = "pendiente" | "recibido" | "cancelado";

export interface PedidoStock {
  id: number;
  referencia: string;
  enlaceId: number | null;
  proveedor: string;
  enlace: string;
  /** Precio unitario con el que se pidió (copia del enlace del proveedor en ese momento). */
  costoUnitario: number | null;
  cantidad: number;
  fechaPedido: string | null;
  fechaEstimadaLlegada: string | null;
  estado: EstadoPedidoStock;
  fechaRecibido: string | null;
  usuario: string | null;
}

interface FilaEnlaceCompraSql {
  id: number;
  referencia: string;
  proveedor: string | null;
  costo: string | number | null;
  enlace: string;
  fecha_creacion: string | null;
  usuario: string | null;
}

interface FilaPedidoStockSql {
  id: number;
  referencia: string;
  enlace_id: number | null;
  proveedor: string | null;
  enlace: string | null;
  costo_unitario?: string | number | null;
  cantidad: number;
  fecha_pedido: string | null;
  fecha_estimada_llegada: string | null;
  estado: EstadoPedidoStock;
  fecha_recibido: string | null;
  usuario: string | null;
}

/** Cada nombre alternativo lleva su código de proveedor en la misma posición: se rellena con '' lo que falte y se recorta lo que sobre. */
export function alinearCodigos(nombres: string[] | null | undefined, codigos: string[] | null | undefined): string[] {
  const n = Array.isArray(nombres) ? nombres : [];
  const c = Array.isArray(codigos) ? codigos : [];
  return n.map((_, i) => String(c[i] ?? ""));
}

/** Nombres y códigos alternativos listos para la API: se quitan juntos los pares con el nombre vacío, así siguen alineados. */
export function alternativosParaApi(nombres: string[] | undefined, codigos: string[] | undefined): { nombres: string[]; codigos: string[] } {
  const n = Array.isArray(nombres) ? nombres : [];
  const c = alinearCodigos(n, codigos);
  const salida = { nombres: [] as string[], codigos: [] as string[] };
  n.forEach((nombre, i) => {
    const limpio = String(nombre || "").trim();
    if (!limpio) return;
    salida.nombres.push(limpio);
    salida.codigos.push(c[i].trim());
  });
  return salida;
}

export function mapearEnlaceCompra(row: FilaEnlaceCompraSql): EnlaceCompra {
  return {
    id: row.id,
    referencia: row.referencia,
    proveedor: row.proveedor || "",
    costo: row.costo === null || row.costo === undefined ? null : numero(row.costo),
    enlace: row.enlace,
    fechaCreacion: row.fecha_creacion,
    usuario: row.usuario,
  };
}

export function mapearPedidoStock(row: FilaPedidoStockSql): PedidoStock {
  return {
    id: row.id,
    referencia: row.referencia,
    enlaceId: row.enlace_id,
    proveedor: row.proveedor || "",
    enlace: row.enlace || "",
    costoUnitario: row.costo_unitario === null || row.costo_unitario === undefined ? null : numero(row.costo_unitario),
    cantidad: numero(row.cantidad),
    fechaPedido: row.fecha_pedido,
    fechaEstimadaLlegada: row.fecha_estimada_llegada,
    estado: row.estado,
    fechaRecibido: row.fecha_recibido,
    usuario: row.usuario,
  };
}

export function mapearStockPieza(row: FilaStockPiezaSql): StockPieza {
  const precioCliente = numero(row.precio_cliente);
  const manoObra = numero(row.mano_obra);
  const stockDisponible = numero(row.stock_disponible);
  const stockMinimo = numero(row.stock_minimo);
  return {
    referencia: row.referencia,
    nombre: row.nombre || "",
    nombreInternoProveedor: row.nombre_interno_proveedor || "",
    nombresInternoProveedorAlt: Array.isArray(row.nombres_interno_proveedor_alt) ? row.nombres_interno_proveedor_alt : [],
    codigosInternoProveedorAlt: alinearCodigos(row.nombres_interno_proveedor_alt, row.codigos_interno_proveedor_alt),
    codigoProveedor: row.codigo_proveedor || "",
    idPedidoProveedor: row.id_pedido_proveedor || "",
    descripcion: row.descripcion || "",
    costeInterno: numero(row.coste_interno),
    precioCliente,
    manoObra,
    totalCliente: (precioCliente + manoObra) * 1.21,
    stockDisponible,
    stockReservado: numero(row.stock_reservado),
    stockReservadoPedidos: numero(row.stock_reservado_pedidos),
    reservadaCliente: row.reservada_cliente || undefined,
    reservadaPedido: row.origen_resguardo ? (String(row.origen_resguardo).startsWith("V-") ? `Venta ${String(row.origen_resguardo).slice(2)}` : `Resguardo ${row.origen_resguardo}`) : undefined,
    stockMinimo,
    proveedor: row.proveedor || "",
    categoria: row.categoria || "",
    ubicacion: row.ubicacion || "",
    ubicacion2: row.ubicacion_2 || "",
    stockUbicacion2: numero(row.stock_ubicacion_2),
    activo: row.activo !== false,
    stockBajo: stockMinimo > 0 && stockDisponible < stockMinimo,
  };
}

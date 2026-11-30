"use client";

import { useEffect, useState } from "react";

/** Si la sesión actual puede borrar registros del dashboard (kelatoscielo@gmail.com). */
export function useEsSuperadmin(): boolean {
  const [esSuperadmin, setEsSuperadmin] = useState(false);

  useEffect(() => {
    fetch("/api/auth/superadmin")
      .then((r) => r.json())
      .then((data) => setEsSuperadmin(!!data.esSuperadmin))
      .catch(() => setEsSuperadmin(false));
  }, []);

  return esSuperadmin;
}

/** Si la sesión puede dar de alta piezas nuevas en Stock de piezas (superadmins y ricardo@kelatos.com). */
export function usePuedeCrearPiezas(): boolean {
  const [puede, setPuede] = useState(false);
  useEffect(() => {
    fetch("/api/auth/superadmin")
      .then((r) => r.json())
      .then((data) => setPuede(!!data.puedeCrearPiezas))
      .catch(() => setPuede(false));
  }, []);
  return puede;
}

/** Si la sesión puede usar «Subir pedido con IA» en Compras (antes: todas las cuentas menos la compartida del mostrador). */
export function usePuedeSubirPedidoIA(): { puede: boolean; cargada: boolean } {
  const [estado, setEstado] = useState({ puede: false, cargada: false });
  useEffect(() => {
    fetch("/api/auth/superadmin")
      .then((r) => r.json())
      .then((data) => setEstado({ puede: !!data.puedeSubirPedidoIA, cargada: true }))
      .catch(() => setEstado({ puede: false, cargada: true }));
  }, []);
  return estado;
}

/** Si la sesión puede EDITAR piezas de Stock de piezas (superadmins y ricardo@kelatos.com). Borrar sigue siendo solo de superadmin. */
export function usePuedeEditarPiezas(): boolean {
  const [puede, setPuede] = useState(false);
  useEffect(() => {
    fetch("/api/auth/superadmin")
      .then((r) => r.json())
      .then((data) => setPuede(!!data.puedeEditarPiezas))
      .catch(() => setPuede(false));
  }, []);
  return puede;
}

/** Si la sesión puede corregir la lista de equipos compatibles de una pieza. */
export function usePuedeCorregirCompatibilidad(): boolean {
  const [puede, setPuede] = useState(false);
  useEffect(() => {
    fetch("/api/auth/superadmin")
      .then((r) => r.json())
      .then((data) => setPuede(!!data.puedeCorregirCompatibilidad))
      .catch(() => setPuede(false));
  }, []);
  return puede;
}

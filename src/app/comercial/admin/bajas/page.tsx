"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { apiComercial } from "@/lib/comercial";

interface Baja { email: string; motivo: string | null; creado_en: string; creado_por: string | null; contactos: { id: number; empresa: string }[] | null }

const fecha = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });

/** Direcciones que pidieron no recibir más correos. Solo consulta: la baja se respeta siempre y no se puede deshacer desde aquí. */
export default function BajasPage() {
  const [filas, setFilas] = useState<Baja[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiComercial<{ bajas: Baja[] }>("bajas").then((r) => setFilas(r.bajas)).catch((e) => setError(e instanceof Error ? e.message : "No se pudo cargar"));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Bajas de correo</h1>
        <p className="text-sm text-muted-foreground">Personas que pulsaron «Darme de baja» (o se dieron de baja de otra forma). El panel no deja escribirles. Es solo consulta: la baja hay que respetarla siempre.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!filas && !error && <Skeleton className="h-40 w-full" />}
      {filas && (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2">Correo</th><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Cómo</th><th className="px-3 py-2">Contacto en el panel</th></tr>
            </thead>
            <tbody>
              {filas.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Nadie se ha dado de baja todavía.</td></tr>}
              {filas.map((b) => (
                <tr key={b.email} className="border-t">
                  <td className="px-3 py-2 font-medium">{b.email}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fecha(b.creado_en)}</td>
                  <td className="px-3 py-2">{b.motivo || "—"}</td>
                  <td className="px-3 py-2">{b.contactos?.length ? b.contactos.map((c) => c.empresa).join(", ") : <span className="text-muted-foreground">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

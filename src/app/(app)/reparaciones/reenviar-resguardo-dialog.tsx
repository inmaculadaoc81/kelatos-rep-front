"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send2 } from "@/lib/icons";

interface Props { open: boolean; onOpenChange: (o: boolean) => void; resguardo: string; emailActual: string; alEnviar?: () => void }

/** Cuerpo del cuadro: se monta de nuevo cada vez que se abre, así el correo y la casilla empiezan siempre limpios. */
function Contenido({ onOpenChange, resguardo, emailActual, alEnviar }: Omit<Props, "open">) {
  const [email, setEmail] = useState(emailActual);
  const [guardar, setGuardar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const cambiado = email.trim().toLowerCase() !== (emailActual || "").trim().toLowerCase();

  async function enviar() {
    if (enviando) return;
    setEnviando(true);
    try {
      const res = await fetch(`/api/reparaciones/${encodeURIComponent(resguardo)}/reenviar-resguardo`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), actualizarFicha: cambiado && guardar }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "No se pudo enviar");
      toast.success(d.mensaje || "Correo enviado");
      onOpenChange(false);
      alEnviar?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo enviar el correo");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <div className="border-b px-4 py-3 pr-12">
        <DialogTitle className="flex items-center gap-1.5"><Send2 className="size-5" /> Enviar resguardo por correo</DialogTitle>
      </div>
      <div className="space-y-3 px-4 py-4 text-sm">
        <p className="text-muted-foreground">Se envía al cliente la hoja de recepción {resguardo} en PDF, con las fotos del equipo. No hace falta guardar nada a mano.</p>
        <div>
          <label htmlFor="reenviar-email" className="mb-1 block text-xs font-medium text-muted-foreground">Correo del cliente</label>
          <Input id="reenviar-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@correo.com" autoFocus />
        </div>
        {cambiado && (
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" className="mt-0.5" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} />
            <span>Guardar este correo en la ficha del cliente (el de antes estaba mal o ha cambiado).</span>
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t bg-muted/50 px-4 py-3">
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>Cancelar</Button>
        <Button onClick={enviar} disabled={enviando || !email.trim()} className="gap-1.5">
          <Send2 className="size-4" /> {enviando ? "Enviando…" : "Enviar"}
        </Button>
      </div>
    </>
  );
}

/** Vuelve a enviar al cliente el correo de la Hoja de Recepción (PDF + fotos). Si el correo de la ficha estaba mal, se puede corregir aquí mismo. */
export function ReenviarResguardoDialog({ open, onOpenChange, resguardo, emailActual, alEnviar }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full gap-0 p-0 sm:max-w-md">
        {open && <Contenido onOpenChange={onOpenChange} resguardo={resguardo} emailActual={emailActual} alEnviar={alEnviar} />}
      </DialogContent>
    </Dialog>
  );
}

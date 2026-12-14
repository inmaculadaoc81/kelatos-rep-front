"use client";

import { useState } from "react";
import Image from "next/image";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { anotarRecordar } from "@/lib/movil-sesion";

/** Entrada de la app móvil, con la misma cuenta que el dashboard. */
export default function EntrarMovilPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recordar, setRecordar] = useState(true);
  const [error, setError] = useState(false);
  const [entrando, setEntrando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEntrando(true);
    setError(false);
    anotarRecordar(recordar);
    try {
      const res = await signIn("credentials", { email, password, redirect: false });
      if (!res?.error) { window.location.href = "/movil"; return; }
    } catch {
      // cae al mensaje de error
    }
    setError(true);
    setEntrando(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-5 p-6">
      <div className="flex justify-center rounded-md bg-white px-3 py-2">
        <Image src="/logos/kelatos.png" alt="Kelatos" width={290} height={82} priority unoptimized className="h-10 w-auto" />
      </div>
      <h1 className="text-center text-xl font-semibold">Compras</h1>
      <form className="space-y-3" onSubmit={entrar}>
        <div className="space-y-1">
          <Label htmlFor="email">Correo</Label>
          <Input id="email" type="email" required autoComplete="username" className="h-12 text-base" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="password">Contraseña</Label>
          <Input id="password" type="password" required autoComplete="current-password" className="h-12 text-base" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 py-1 text-sm">
          <Checkbox checked={recordar} onCheckedChange={(v) => setRecordar(v === true)} /> Recordarme
        </label>
        {error && <p className="text-sm text-destructive">Correo o contraseña incorrectos.</p>}
        <Button type="submit" className="h-12 w-full text-base" disabled={entrando}>{entrando ? "Entrando…" : "Iniciar sesión"}</Button>
      </form>
      <Button type="button" variant="outline" className="h-12 w-full text-base" onClick={() => { anotarRecordar(recordar); void signIn("google", { redirectTo: "/movil" }); }}>
        Continuar con Google
      </Button>
    </main>
  );
}

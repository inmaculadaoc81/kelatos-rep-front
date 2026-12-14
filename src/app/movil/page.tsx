import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { tienePermiso } from "@/lib/permisos";
import { ComprasMovil } from "./compras-movil";

export default async function MovilPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/movil/entrar");
  // Mismo permiso que la página de Compras del dashboard.
  if (!(await tienePermiso(session.user.email, "compras.ver", true))) redirect("/");
  return <ComprasMovil nombre={session.user.name || session.user.email} />;
}

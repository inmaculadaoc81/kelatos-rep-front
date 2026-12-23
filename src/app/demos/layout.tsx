import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { esSuperadmin } from "@/lib/superadmin";
import { esAgenteComercial } from "@/lib/comercial";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { DemosSidebar } from "./sidebar";
import { DemosHeader } from "./header";
import { NegocioDemoProvider } from "./negocio-demo";
import { AgendaDemoProvider } from "./agenda-datos";

// Demos comerciales (vídeos y reuniones): datos 100 % simulados, sin nada de la base real.
// Administradores, superadmins y agentes comerciales (los enseñan en las reuniones) (también se comprueba en src/proxy.ts).
export default async function DemosLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!(session?.user?.role === "admin" || esSuperadmin(session?.user?.email) || esAgenteComercial(session?.user))) redirect("/");
  return (
    <NegocioDemoProvider>
      <AgendaDemoProvider>
      <SidebarProvider>
        <DemosSidebar session={session} />
        <SidebarInset>
          <DemosHeader />
          <main className="flex-1 bg-white p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
      </AgendaDemoProvider>
    </NegocioDemoProvider>
  );
}

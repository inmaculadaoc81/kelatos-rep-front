import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { puedeVerCrm } from "@/lib/crm";
import { RobotSidebar } from "./sidebar";
import { RobotHeader } from "./header";

// Dashboard aparte (como N8N Labs o CRM), fuera de Comercial: seguimiento en vivo y registro del robot de llamadas. Solo administradores.
export default async function RobotLlamadasLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  if (!puedeVerCrm(session.user)) redirect("/");

  return (
    <SidebarProvider>
      <RobotSidebar session={session} />
      <SidebarInset>
        <RobotHeader />
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { Session } from "next-auth";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarTrigger } from "@/components/ui/sidebar";
import { GrupoColapsable, ItemDirecto, type GrupoNavegacionBase } from "@/components/sidebar-grupo-colapsable";
import { Message, Chart, Flash, Video } from "@/lib/icons";
import { NavUser } from "../(app)/nav-user";

// Aquí irán las demás demos (CRM, reseñas, facturas…): cada una es un grupo nuevo.
const GRUPOS: GrupoNavegacionBase[] = [
  {
    titulo: "WhatsApp · Atender clientes",
    icon: Message,
    items: [
      { label: "Conversaciones", href: "/demos/whatsapp/bandeja", icon: Message },
      { label: "Panel de resultados", href: "/demos/whatsapp/resultados", icon: Chart },
      { label: "Chat en vivo", href: "/demos/whatsapp/chat-en-vivo", icon: Flash },
    ],
  },
  {
    titulo: "Gestión del negocio",
    icon: Chart,
    items: [
      { label: "Agenda de citas", href: "/demos/agenda", icon: Chart },
      { label: "Contactos (CRM)", href: "/demos/contactos", icon: Message },
    ],
  },
  {
    titulo: "Recordatorios de citas",
    icon: Flash,
    items: [{ label: "Avisos automáticos", href: "/demos/recordatorios", icon: Flash }],
  },
];

export function DemosSidebar({ session }: { session: Session | null }) {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1">
          <Link href="/" className="flex h-10 items-center rounded-md bg-white px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-1.5" aria-label="Volver a Reparaciones">
            <Image src="/logos/kelatos.png" alt="Kelatos" width={290} height={82} priority unoptimized className="h-8 w-auto shrink-0 group-data-[collapsible=icon]:hidden" />
            <Image src="/logos/kelatos-icono.png" alt="Kelatos" width={81} height={82} priority unoptimized className="hidden h-7 w-auto shrink-0 group-data-[collapsible=icon]:block" />
          </Link>
          <SidebarTrigger className="ml-auto group-data-[collapsible=icon]:ml-0" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <p className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground group-data-[collapsible=icon]:hidden"><Video className="size-3.5" /> Demos</p>
            <SidebarMenu className="gap-1.5">
              <ItemDirecto item={{ label: "Elegir caso del cliente", href: "/demos", icon: Video, exacto: true }} pathname={pathname} />
              {GRUPOS.map((g) => <GrupoColapsable key={g.titulo} titulo={g.titulo} icon={g.icon} items={g.items} pathname={pathname} />)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <NavUser session={session} />
    </Sidebar>
  );
}

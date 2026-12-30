"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { Session } from "next-auth";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarTrigger } from "@/components/ui/sidebar";
import { GrupoAnidado, ItemDirecto, type ItemNavegacionBase } from "@/components/sidebar-grupo-colapsable";
import { Message, Category, Clock, Calendar, DocumentText, Profile2User, Chart, DocumentUpload, SearchNormal1, Global, Money, Setting2, Sms, Tag, Location } from "@/lib/icons";
import { NavUser } from "../(app)/nav-user";
import { esComercialConWhatsapp } from "@/lib/whatsapp-acceso-lista";

const WHATSAPP: ItemNavegacionBase = { label: "WhatsApp (Automatizaciones)", href: "/whatsapp/bandeja", icon: Message };
const HOY: ItemNavegacionBase = { label: "Hoy", href: "/comercial", icon: Category, exacto: true };
const CONTACTOS: ItemNavegacionBase = { label: "Contactos", href: "/comercial/contactos", icon: SearchNormal1 };
const HISTORIAL: ItemNavegacionBase = { label: "Mis llamadas", href: "/comercial/historial", icon: Clock };
const ESTADISTICAS: ItemNavegacionBase = { label: "Estadísticas", href: "/comercial/estadisticas", icon: Chart };
const REUNIONES: ItemNavegacionBase = { label: "Reuniones Cal.com", href: "/comercial/reuniones", icon: Calendar, exacto: true };
const SEGUIMIENTOS: ItemNavegacionBase = { label: "Seguimientos", href: "/comercial/seguimientos", icon: Clock };
const REUNIONES_CONTACTOS: ItemNavegacionBase = { label: "Reuniones de contactos", href: "/comercial/reuniones-contactos", icon: Profile2User };
const INSTAGRAM: ItemNavegacionBase = { label: "Leads de Instagram", href: "/comercial/instagram", icon: Message, exacto: true };
const INSTAGRAM_SIN: ItemNavegacionBase = { label: "Sin contacto", href: "/comercial/instagram/sin-contacto", icon: Message };
const REELS: ItemNavegacionBase = { label: "Reels virales", href: "/comercial/reels", icon: Message };
const MAPS_BUSCAR: ItemNavegacionBase = { label: "Buscar negocios", href: "/comercial/maps", icon: Location, exacto: true };
const MAPS_LEADS: ItemNavegacionBase = { label: "Leads de Google Maps", href: "/comercial/maps/leads", icon: Message };
const CORREO: ItemNavegacionBase = { label: "Correo", href: "/comercial/correo", icon: Sms };
const GUION: ItemNavegacionBase = { label: "Mi guion de llamada", href: "/comercial/guion", icon: DocumentText };
const RECURSOS: ItemNavegacionBase = { label: "Mis recursos", href: "/comercial/recursos", icon: Global };
const PRECIOS: ItemNavegacionBase = { label: "Precios de automatizaciones", href: "/comercial/precios", icon: Tag };
const VENTAS: ItemNavegacionBase = { label: "Ventas y comisión", href: "/comercial/ventas", icon: Money };
const AJUSTES: ItemNavegacionBase = { label: "Ajustes", href: "/comercial/admin/ajustes", icon: Setting2 };
const LISTAS: ItemNavegacionBase = { label: "Listas e importación", href: "/comercial/admin/listas", icon: DocumentUpload };
const AGENTES: ItemNavegacionBase = { label: "Agentes", href: "/comercial/admin/agentes", icon: Profile2User };
const CONTROL: ItemNavegacionBase = { label: "Control diario", href: "/comercial/admin/control", icon: Chart };
const BAJAS: ItemNavegacionBase = { label: "Bajas de correo", href: "/comercial/admin/bajas", icon: Sms };
const ACTIVIDAD: ItemNavegacionBase = { label: "Actividad", href: "/comercial/admin/actividad", icon: Chart };

export function ComercialSidebar({ session, admin, soloInstagram = false }: { session: Session | null; admin: boolean; soloInstagram?: boolean }) {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1">
          <Link
            href={admin ? "/" : soloInstagram ? "/asistencia/contenido" : "/comercial"}
            className="flex h-10 items-center rounded-md bg-white px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-1.5"
            aria-label="Inicio"
          >
            <Image src="/logos/kelatos.png" alt="Kelatos" width={290} height={82} priority unoptimized className="h-8 w-auto shrink-0 group-data-[collapsible=icon]:hidden" />
            <Image src="/logos/kelatos-icono.png" alt="Kelatos" width={81} height={82} priority unoptimized className="hidden h-7 w-auto shrink-0 group-data-[collapsible=icon]:block" />
          </Link>
          <SidebarTrigger className="ml-auto group-data-[collapsible=icon]:ml-0" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {soloInstagram ? (
                <>
                  <ItemDirecto item={INSTAGRAM} pathname={pathname} />
                  <ItemDirecto item={INSTAGRAM_SIN} pathname={pathname} />
                  <ItemDirecto item={REELS} pathname={pathname} />
                </>
              ) : (<>
              <ItemDirecto item={HOY} pathname={pathname} />
              <ItemDirecto item={CONTACTOS} pathname={pathname} />
              <GrupoAnidado
                titulo="Scrapping"
                icon={SearchNormal1}
                pathname={pathname}
                subgrupos={[
                  { titulo: "Instagram", icon: Message, items: [INSTAGRAM, INSTAGRAM_SIN, REELS] },
                  { titulo: "Google Maps", icon: Location, items: [MAPS_LEADS, MAPS_BUSCAR] },
                ]}
              />
              <ItemDirecto item={HISTORIAL} pathname={pathname} />
              <ItemDirecto item={REUNIONES} pathname={pathname} />
              <ItemDirecto item={REUNIONES_CONTACTOS} pathname={pathname} />
              <ItemDirecto item={SEGUIMIENTOS} pathname={pathname} />
              <ItemDirecto item={CORREO} pathname={pathname} />
              {esComercialConWhatsapp(session?.user?.email) && <ItemDirecto item={WHATSAPP} pathname={pathname} />}
              <ItemDirecto item={VENTAS} pathname={pathname} />
              <ItemDirecto item={ESTADISTICAS} pathname={pathname} />
              <ItemDirecto item={GUION} pathname={pathname} />
              <ItemDirecto item={RECURSOS} pathname={pathname} />
              <ItemDirecto item={PRECIOS} pathname={pathname} />
              </>)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {admin && (
          <SidebarGroup>
            <SidebarGroupLabel>Administración</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                <ItemDirecto item={CONTROL} pathname={pathname} />
                <ItemDirecto item={LISTAS} pathname={pathname} />
                <ItemDirecto item={AGENTES} pathname={pathname} />
                <ItemDirecto item={ACTIVIDAD} pathname={pathname} />
                <ItemDirecto item={BAJAS} pathname={pathname} />
                <ItemDirecto item={AJUSTES} pathname={pathname} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <NavUser session={session} />
    </Sidebar>
  );
}


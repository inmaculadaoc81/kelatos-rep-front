"use client";

import { BotonMenuMovil } from "@/components/boton-menu-movil";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { SelectorNegocioDemo } from "./negocio-demo";

const SECCIONES: Record<string, string> = {
  "/demos/whatsapp/bandeja": "Conversaciones",
  "/demos/whatsapp/resultados": "Panel de resultados",
  "/demos/whatsapp/chat-en-vivo": "Chat en vivo",
  "/demos/agenda": "Agenda de citas",
  "/demos/contactos": "Contactos (CRM)",
  "/demos/recordatorios": "Recordatorios de citas",
};

/** Mismo header que WhatsApp/Gestión MAILS, con el selector del negocio ficticio. */
export function DemosHeader() {
  const pathname = usePathname() || "";
  const seccion = Object.entries(SECCIONES).find(([ruta]) => pathname === ruta || pathname.startsWith(`${ruta}/`))?.[1];
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 sm:gap-4 bg-primary px-3 sm:px-4 shadow-sm">
      <BotonMenuMovil />
      <Breadcrumb>
        <BreadcrumbList className="text-primary-foreground/70">
          <BreadcrumbItem>
            <BreadcrumbLink className="text-primary-foreground/70 hover:text-primary-foreground" render={<Link href="/" />}>Kelatos</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage className="text-primary-foreground">Demos</BreadcrumbPage></BreadcrumbItem>
          {seccion && (<><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage className="text-primary-foreground">{seccion}</BreadcrumbPage></BreadcrumbItem></>)}
        </BreadcrumbList>
      </Breadcrumb>
      {pathname !== "/demos" && <Link href="/demos" className="ml-2 rounded-md border border-white/30 px-2.5 py-1 text-xs text-primary-foreground hover:bg-white/10">← Elegir otro caso</Link>}
      <SelectorNegocioDemo />
    </header>
  );
}

"use client";

import Link from "next/link";
import {
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowDown2 } from "@/lib/icons";

export interface ItemNavegacionBase {
  label: string;
  /** `null` = todavía no construido / sin enlace propio (se pinta "pronto"). */
  href: string | null;
  icon: React.ElementType;
  /** Clases opcionales para destacar un item (p. ej. texto en verde). */
  claseColor?: string;
  /** Solo activo en coincidencia EXACTA de ruta, nunca por prefijo — para
      un item "índice" cuyo href es la raíz de la que cuelgan sus propios
      hermanos (p. ej. "Piezas" en /asistencia/contenido, con "Calendario"
      en /asistencia/contenido/calendario): sin esto, activo() marcaba
      ambos a la vez porque /asistencia/contenido/calendario empieza por
      /asistencia/contenido/ (bug real reportado 2026-10-07). */
  exacto?: boolean;
}

export interface GrupoNavegacionBase {
  titulo: string;
  /** Icono del encabezado — solo se pinta cuando el grupo tiene más de un item. */
  icon: React.ElementType;
  /** Clases del icono del encabezado (por defecto, azul de marca). */
  claseIcono?: string;
  items: ItemNavegacionBase[];
}

/**
 * Mismo patrón de sidebar en toda la app (Reparaciones, Asistencia): un
 * grupo con un solo item se pinta como enlace directo (sin desplegable, un
 * clic de más para llegar al mismo sitio); con varios, como grupo
 * colapsable con cabecera + chevron. Extraído de src/app/(app)/sidebar.tsx
 * (2026-09-15) para reutilizarlo en Asistencia sin duplicar el patrón.
 */
/** Activo en la propia página o en una subpágina suya (p. ej. /mails/tipos/x → "Tipos de correo"),
    salvo que el item pida coincidencia exacta (ver ItemNavegacionBase.exacto). */
function activo(pathname: string, href: string, exacto?: boolean): boolean {
  if (exacto) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

export function ItemDirecto({ item, pathname }: { item: ItemNavegacionBase; pathname: string }) {
  const Icon = item.icon;
  if (!item.href) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton disabled tooltip={item.label}>
          <Icon />
          <span>{item.label}</span>
        </SidebarMenuButton>
        <SidebarMenuBadge className="text-[10px] text-sidebar-foreground/50">pronto</SidebarMenuBadge>
      </SidebarMenuItem>
    );
  }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={activo(pathname, item.href, item.exacto)} tooltip={item.label} render={<Link href={item.href} />}>
        <Icon />
        <span>{item.label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function GrupoColapsable({
  titulo,
  icon: GrupoIcon,
  claseIcono,
  items,
  pathname,
  defaultOpen = true,
}: {
  titulo: string;
  icon: React.ElementType;
  claseIcono?: string;
  items: ItemNavegacionBase[];
  pathname: string;
  defaultOpen?: boolean;
}) {
  return (
    // defaultOpen: los grupos empiezan desplegados — ocultarlos de entrada
    // solo añadiría un clic para llegar a algo que antes estaba siempre a
    // la vista.
    <Collapsible defaultOpen={defaultOpen} className="group/collapsible">
      <SidebarMenuItem>
        {/* El encabezado de grupo solo alterna abierto/cerrado, no navega:
            un hover en azul sólido ahí sugiere una acción que no es tal.
            Se anula el hover heredado de sidebarMenuButtonVariants; el
            chevron ya avisa de que es interactivo. */}
        <SidebarMenuButton
          tooltip={titulo}
          className="hover:bg-transparent hover:text-sidebar-foreground"
          render={<CollapsibleTrigger className="group/trigger" />}
        >
          <GrupoIcon className={claseIcono ?? "text-sidebar-primary"} />
          <span>{titulo}</span>
          <ArrowDown2 className="ml-auto size-3.5 text-sidebar-foreground/50 transition-transform group-data-panel-open/trigger:rotate-180" />
        </SidebarMenuButton>
        <CollapsibleContent>
          {/* Indent algo más ajustado que el de shadcn (mx-3.5/px-2.5): a
              17rem de ancho, las etiquetas más largas se recortaban con el
              valor por defecto. La línea conectora va en azul de marca, no
              en el gris neutro por defecto. */}
          <SidebarMenuSub className="mx-2 gap-2.5 border-sidebar-primary/55 px-2">
            {items.map((item) => {
              const Icon = item.icon;
              if (!item.href) {
                return (
                  <SidebarMenuSubItem key={item.label}>
                    <SidebarMenuSubButton className="pointer-events-none opacity-60" aria-disabled>
                      <Icon />
                      <span>{item.label}</span>
                      <span className="ml-auto text-[10px] text-sidebar-foreground/50">pronto</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                );
              }
              return (
                <SidebarMenuSubItem key={item.label}>
                  <SidebarMenuSubButton isActive={activo(pathname, item.href, item.exacto)} className={item.claseColor} render={<Link href={item.href} />}>
                    <Icon />
                    <span>{item.label}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}


export interface SubGrupoNavegacion {
  titulo: string;
  icon: React.ElementType;
  items: ItemNavegacionBase[];
}

/**
 * Desplegable con desplegables dentro (p. ej. Comercial → «Scrapping» → «Instagram» / «Google Maps»).
 * Se abre solo si la página actual cuelga de alguno de sus items; el resto empieza cerrado.
 */
export function GrupoAnidado({
  titulo,
  icon: GrupoIcon,
  subgrupos,
  pathname,
}: {
  titulo: string;
  icon: React.ElementType;
  subgrupos: SubGrupoNavegacion[];
  pathname: string;
}) {
  const hayActivo = (items: ItemNavegacionBase[]) => items.some((i) => i.href && activo(pathname, i.href, i.exacto));
  return (
    <Collapsible defaultOpen={subgrupos.some((g) => hayActivo(g.items))} className="group/collapsible">
      <SidebarMenuItem>
        <SidebarMenuButton tooltip={titulo} className="hover:bg-transparent hover:text-sidebar-foreground" render={<CollapsibleTrigger className="group/trigger" />}>
          <GrupoIcon className="text-sidebar-primary" />
          <span>{titulo}</span>
          <ArrowDown2 className="ml-auto size-3.5 text-sidebar-foreground/50 transition-transform group-data-panel-open/trigger:rotate-180" />
        </SidebarMenuButton>
        <CollapsibleContent>
          <SidebarMenuSub className="mx-2 gap-2 border-sidebar-primary/55 px-2">
            {subgrupos.map((g) => {
              const SubIcon = g.icon;
              return (
                <Collapsible key={g.titulo} defaultOpen={hayActivo(g.items)} className="group/sub">
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton render={<CollapsibleTrigger className="group/trigger2 w-full" />}>
                      <SubIcon />
                      <span>{g.titulo}</span>
                      <ArrowDown2 className="ml-auto size-3.5 text-sidebar-foreground/50 transition-transform group-data-panel-open/trigger2:rotate-180" />
                    </SidebarMenuSubButton>
                    <CollapsibleContent>
                      <SidebarMenuSub className="mx-2 mt-1.5 gap-2 border-sidebar-primary/35 px-2">
                        {g.items.map((item) => {
                          const Icon = item.icon;
                          if (!item.href) {
                            return (
                              <SidebarMenuSubItem key={item.label}>
                                <SidebarMenuSubButton className="pointer-events-none opacity-60" aria-disabled>
                                  <Icon />
                                  <span>{item.label}</span>
                                  <span className="ml-auto text-[10px] text-sidebar-foreground/50">pronto</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          }
                          return (
                            <SidebarMenuSubItem key={item.label}>
                              <SidebarMenuSubButton isActive={activo(pathname, item.href, item.exacto)} render={<Link href={item.href} />}>
                                <Icon />
                                <span>{item.label}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          );
                        })}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuSubItem>
                </Collapsible>
              );
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

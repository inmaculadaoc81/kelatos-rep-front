"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "next-auth";
import { signOut } from "next-auth/react";
import { MoreCircle, Profile, Setting2, Logout, ShieldTick, ArrowSwapHorizontal, Clock, ClipboardTick, ClipboardText, Global, Cpu, Sms, SecuritySafe, Video, Profile2User, Send2, Chart, Message, Call } from "@/lib/icons";
import type { Icon } from "@/lib/icons";
import { esSuperadmin, puedeVerTransferencias } from "@/lib/superadmin";
import { usePermisos } from "@/lib/permisos-context";
import { esUsuarioRedes } from "@/lib/redes-sociales-acceso";
import { esProgramadorContenido } from "@/lib/programador-contenido";
import { esDominioKelatos } from "@/lib/dominio-kelatos";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

function IconoDashboard({ icon: IconComp, className }: { icon: Icon; className: string }) {
  return (
    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-white ${className}`}>
      <IconComp className="size-3.5" />
    </span>
  );
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function NavUser({ session }: { session: Session | null }) {
  const { isMobile } = useSidebar();
  const [cerrando, setCerrando] = useState(false);
  const pathname = usePathname();

  const nombre = session?.user?.name || session?.user?.email || "Usuario";
  const email = session?.user?.email || "";
  const esAdmin = session?.user?.role === "admin";
  // Cuenta de "2 puertas" (migración 160, ver src/auth.ts) — acceso total al
  // dashboard pero SIN rol admin/superadmin. Petición del usuario, 2026-09-30
  // (soporte@kelatos.com): sin acceso a Tareas, pero SÍ a Gestión MAILS (con
  // una vista restringida propia — ver mails-related components).
  const accesoCompleto = !!session?.user?.accesoCompleto;
  const { usa } = usePermisos();
  const muestraTransferencias = usa("transferencias.ver", puedeVerTransferencias(email));
  const puedeVerAsistencia = esAdmin || esSuperadmin(email);
  // Un empleado que solo ficha no tiene acceso a nada fuera de /asistencia
  // — "Mi perfil", "Configuración" y los botones de cambiar de dashboard no
  // le sirven de nada (proxy.ts lo rebotaría de vuelta al kiosco), así que
  // se ocultan para esa cuenta. MISMA fórmula que esSoloAsistencia en
  // src/proxy.ts (la que de verdad bloquea el acceso) — una versión más
  // simple aquí (sin viaCredentials/accesoCompleto) dejaba visibles
  // "Reparaciones"/"Tareas" para una cuenta de kiosco con email @kelatos.com
  // vía Credentials (p. ej. Jeannie): el dominio por sí solo no basta,
  // porque Credentials existe precisamente para empleados con un email con
  // forma @kelatos.com que NO deben tratarse como cuenta del dominio (bug
  // real reportado 2026-10-07).
  const esSoloAsistencia = session?.user?.asistenciaEmpleadoId != null &&
    !session?.user?.accesoCompleto &&
    (!!session?.user?.viaCredentials || !esDominioKelatos(email));
  // Agente comercial sin permisos de administrador: MISMA condición con la que src/proxy.ts lo limita a Comercial (y a su fichaje si ficha),
  // así que el menú solo le ofrece esos apartados. Petición del usuario, 2026-11-30.
  const comercialLimitado = !!session?.user?.comercial && !esAdmin && !esSuperadmin(email);
  const conFichaje = session?.user?.asistenciaEmpleadoId != null;
  // Este componente se reutiliza en el sidebar de Transferencias — el
  // enlace de cambio de dashboard debe apuntar siempre al OTRO, no siempre
  // a Transferencias.
  const enTransferencias = pathname?.startsWith("/transferencias") ?? false;
  const enAsistencia = pathname?.startsWith("/asistencia") ?? false;
  const enWebsKelatos = pathname?.startsWith("/webs-kelatos") ?? false;
  const enAgentesV2 = pathname?.startsWith("/agentes-v2") ?? false;
  const enRedesSociales = pathname?.startsWith("/redes-sociales") ?? false;
  const enAgentes = (pathname?.startsWith("/agentes") ?? false) && !enAgentesV2;
  const enMails = pathname?.startsWith("/mails") ?? false;
  const enWhatsapp = pathname?.startsWith("/whatsapp") ?? false;
  const enTareas = pathname?.startsWith("/tareas") ?? false;
  const enRrhh = pathname?.startsWith("/rrhh") ?? false;
  const enCrm = pathname?.startsWith("/crm") ?? false;
  const enComercial = pathname?.startsWith("/comercial") ?? false;
  const enProspeccion = pathname?.startsWith("/prospeccion") ?? false;
  const enRobotLlamadas = pathname?.startsWith("/robot-llamadas") ?? false;
  const enDemos = pathname?.startsWith("/demos") ?? false;
  const enContenido = pathname?.startsWith("/asistencia/contenido") ?? false;
  const enReparaciones = !enTransferencias && !enAsistencia && !enWebsKelatos && !enAgentes && !enAgentesV2 && !enRedesSociales && !enMails && !enWhatsapp && !enTareas && !enCrm && !enProspeccion && !enRobotLlamadas && !enRrhh && !enDemos;
  const puedeVerWebsKelatos = usa("webs_kelatos.ver", esAdmin || esSuperadmin(email));
  const puedeVerAgentes = esAdmin || esSuperadmin(email);
  const puedeVerCrm = usa("crm.ver", esAdmin || esSuperadmin(email));
  // accesoCompleto ve Gestión MAILS, pero con una vista restringida a solo
  // "Centro de mails" y su propio buzón — ver GestionMailsSidebar.
  const puedeVerMails = usa("mails.ver", esAdmin || esSuperadmin(email) || accesoCompleto);
  // WhatsApp (conversaciones de Chatwoot dentro del dashboard): mismo acceso que Gestión MAILS.
  const puedeVerWhatsapp = puedeVerMails;

  return (
    <SidebarFooter className="border-t border-sidebar-border">
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <SidebarMenuButton
              size="lg"
              tooltip={nombre}
              className="data-popup-open:bg-sidebar-primary/15 data-popup-open:text-sidebar-primary"
              render={<DropdownMenuTrigger />}
            >
              <Avatar size="sm" className="rounded-md">
                <AvatarFallback className="rounded-md bg-sidebar-primary/12 text-sidebar-primary">
                  {iniciales(nombre)}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium">{nombre}</span>
                <span className="truncate text-xs text-sidebar-foreground/60">{email}</span>
              </div>
              <MoreCircle className="ml-auto size-4 text-sidebar-foreground/50" />
            </SidebarMenuButton>
            <DropdownMenuContent
              className="min-w-56"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={12}
            >
              {/* MenuPrimitive.GroupLabel (base-ui) exige un Menu.Group como
                  ancestro — a diferencia de Radix, donde el Label suelto
                  funciona sin envoltorio. */}
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="grid gap-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">{nombre}</span>
                    <span className="truncate text-xs text-muted-foreground">{email}</span>
                    <Badge variant={esAdmin ? "default" : "secondary"} className="mt-0.5 w-fit gap-1 text-[10px]">
                      <ShieldTick className="size-3" /> {esAdmin ? "Administrador" : "Usuario"}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              {comercialLimitado ? (
                <>
                  <DropdownMenuSeparator />
                  {!enComercial && (
                    <DropdownMenuItem render={<Link href="/comercial" />}>
                      <IconoDashboard icon={Call} className="from-teal-500 to-cyan-600" />
                      Comercial
                    </DropdownMenuItem>
                  )}
                  {conFichaje && !enAsistencia && (
                    <DropdownMenuItem render={<Link href="/asistencia/kiosk" />}>
                      <IconoDashboard icon={Clock} className="from-violet-500 to-purple-600" />
                      Fichaje
                    </DropdownMenuItem>
                  )}
                  {conFichaje && !enRrhh && (
                    <DropdownMenuItem render={<Link href="/rrhh" />}>
                      <IconoDashboard icon={Profile2User} className="from-sky-500 to-indigo-600" />
                      Recursos Humanos
                    </DropdownMenuItem>
                  )}
                </>
              ) : (
                <>
              {!esSoloAsistencia && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link href="/mi-perfil" />}>
                    <Profile /> Mi perfil
                  </DropdownMenuItem>
                  {esAdmin ? (
                    <DropdownMenuItem render={<Link href="/configuracion" />}>
                      <Setting2 /> Configuración
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem disabled>
                      <Setting2 /> Configuración
                      <span className="ml-auto text-[10px] text-muted-foreground">pronto</span>
                    </DropdownMenuItem>
                  )}
                  {esSuperadmin(email) && (
                    <DropdownMenuItem render={<Link href="/usuarios-permisos" />}>
                      <ShieldTick /> Usuarios y permisos
                    </DropdownMenuItem>
                  )}
                </>
              )}
              {!enRrhh && (
                <DropdownMenuItem render={<Link href={esSuperadmin(email) ? "/rrhh/gestion" : "/rrhh"} />}>
                  <IconoDashboard icon={Profile2User} className="from-sky-500 to-indigo-600" />
                  Recursos Humanos
                </DropdownMenuItem>
              )}
              {/* Un botón por dashboard, oculto cuando ya estás en él — en vez
                  de reetiquetar el botón activo como "Reparaciones", cada uno
                  desaparece por su cuenta y Reparaciones tiene su propia
                  entrada (oculta solo cuando ya estás ahí). Petición del
                  usuario, 2026-09-09: "para cada vista su respectivo botón
                  que no salga". */}
              {!esSoloAsistencia && !enReparaciones && (
                <DropdownMenuItem render={<Link href="/" />}>
                  <IconoDashboard icon={ClipboardTick} className="from-amber-500 to-orange-600" />
                  Reparaciones
                </DropdownMenuItem>
              )}
              {/* Quien tiene ficha de asistencia (p. ej. Iván, Romer o Ricardo con acceso completo) vuelve al fichaje desde aquí. */}
              {!esSoloAsistencia && session?.user?.asistenciaEmpleadoId != null && (
                <DropdownMenuItem render={<Link href="/asistencia/kiosk" />}>
                  <IconoDashboard icon={Clock} className="from-violet-500 to-purple-600" />
                  Fichar
                </DropdownMenuItem>
              )}
              {!esSoloAsistencia && !enTareas && usa("tareas.ver", !accesoCompleto) && (
                <DropdownMenuItem render={<Link href="/tareas" />}>
                  <IconoDashboard icon={ClipboardText} className="from-fuchsia-500 to-purple-600" />
                  Tareas
                </DropdownMenuItem>
              )}
              {muestraTransferencias && !enTransferencias && (
                <DropdownMenuItem render={<Link href="/transferencias" />}>
                  <IconoDashboard icon={ArrowSwapHorizontal} className="from-sky-500 to-blue-600" />
                  Transferencias
                </DropdownMenuItem>
              )}
              {puedeVerAsistencia && !enAsistencia && (
                <DropdownMenuItem render={<Link href="/asistencia" />}>
                  <IconoDashboard icon={Clock} className="from-violet-500 to-purple-600" />
                  Asistencias
                </DropdownMenuItem>
              )}
              {puedeVerWebsKelatos && !enWebsKelatos && (
                <DropdownMenuItem render={<Link href="/webs-kelatos" />}>
                  <IconoDashboard icon={Global} className="from-emerald-500 to-green-600" />
                  Webs Kelatos
                </DropdownMenuItem>
              )}
              {esUsuarioRedes(session?.user) && !puedeVerAgentes && !enAgentes && !enRedesSociales && (
                <DropdownMenuItem render={<Link href={esProgramadorContenido(session?.user) ? "/redes-sociales" : "/agentes/redes"} />}>
                  <IconoDashboard icon={Chart} className="from-pink-500 to-rose-600" />
                  Redes sociales
                </DropdownMenuItem>
              )}
              {puedeVerAgentes && !enRedesSociales && (
                <DropdownMenuItem render={<Link href="/redes-sociales" />}>
                  <IconoDashboard icon={Chart} className="from-pink-500 to-rose-600" />
                  Redes sociales
                </DropdownMenuItem>
              )}
              {puedeVerMails && !enMails && (
                <DropdownMenuItem render={<Link href="/mails" />}>
                  <IconoDashboard icon={Sms} className="from-rose-500 to-pink-600" />
                  Gestión MAILS
                </DropdownMenuItem>
              )}
              {puedeVerWhatsapp && !enWhatsapp && (
                <DropdownMenuItem render={<Link href="/whatsapp" />}>
                  <IconoDashboard icon={Message} className="from-green-500 to-emerald-600" />
                  WhatsApp
                </DropdownMenuItem>
              )}
              {(esAdmin || esSuperadmin(email)) && !enDemos && (
                <DropdownMenuItem render={<Link href="/demos" />}>
                  <IconoDashboard icon={Video} className="from-fuchsia-500 to-purple-600" />
                  Demos
                </DropdownMenuItem>
              )}
              {puedeVerCrm && !enCrm && (
                <DropdownMenuItem render={<Link href="/crm" />}>
                  <IconoDashboard icon={Profile2User} className="from-orange-400 to-rose-600" />
                  CRM
                </DropdownMenuItem>
              )}
              {puedeVerCrm && !enComercial && (
                <DropdownMenuItem render={<Link href="/comercial" />}>
                  <IconoDashboard icon={Call} className="from-teal-500 to-cyan-600" />
                  Comercial
                </DropdownMenuItem>
              )}
              {usa("prospeccion.ver", puedeVerCrm) && !enProspeccion && (
                <DropdownMenuItem render={<Link href="/prospeccion" />}>
                  <IconoDashboard icon={Send2} className="from-sky-500 to-indigo-600" />
                  Prospección
                </DropdownMenuItem>
              )}
              {puedeVerCrm && !enRobotLlamadas && (
                <DropdownMenuItem render={<Link href="/robot-llamadas" />}>
                  <IconoDashboard icon={Call} className="from-blue-500 to-violet-600" />
                  Robot de llamadas
                </DropdownMenuItem>
              )}
              {/* Contenido y Agentes V2 viven ahora dentro de Redes sociales (petición del usuario, 2026-11-04); Agentes V2 sigue accesible desde su menú «avanzado». */}
              {/* Vuelta al kiosco de fichaje desde Contenido — antes era un
                  icono suelto en ContenidoHeader; petición del usuario,
                  2026-10-07: tiene que estar aquí, igual que el resto de
                  botones de cambiar de dashboard. Fuera de los `!esSoloAsistencia`
                  de arriba a propósito: Jeannie (cuenta solo-asistencia) es
                  quien más lo necesita, para volver de Contenido al kiosco. */}
              {(enContenido || (enRedesSociales && esSoloAsistencia)) && (
                <DropdownMenuItem render={<Link href="/asistencia/kiosk" />}>
                  <IconoDashboard icon={Clock} className="from-emerald-500 to-teal-600" />
                  Fichaje
                </DropdownMenuItem>
              )}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={cerrando}
                onClick={() => { setCerrando(true); document.cookie = "kelatos_dashboard=; path=/; max-age=0"; signOut({ redirectTo: "/login" }); }}
              >
                <Logout /> {cerrando ? "Cerrando sesión..." : "Cerrar sesión"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
}

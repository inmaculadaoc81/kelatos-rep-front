import { auth, esDominioKelatos } from "@/auth";
import { esComercialConWhatsapp } from "@/lib/whatsapp-acceso-lista";
import { NextResponse } from "next/server";
import { esSuperadmin, puedeVerTransferencias, puedeVerEfectivoSoloLectura, aterrizaEnFichaje, esCuentaEmpleadosRestringida, COOKIE_IR_DASHBOARD } from "@/lib/superadmin";
import { puedeVerEquiposEntregados } from "@/lib/equipos-entregados";
import { esProgramadorContenido } from "@/lib/programador-contenido";
import { esSoloInstagramComercial, rutaComercialInstagram } from "@/lib/comercial";
import { comprobarAccesoLocal, comprobarAccesoRemotos } from "@/lib/acceso-local";
import { tienePermiso, permisosAplicadosDe } from "@/lib/permisos";
import { esUsuarioRedes, esRutaRedesSociales } from "@/lib/redes-sociales-acceso";
import { puedeVerExtractorDiscos } from "@/lib/extractor-discos-acceso";

/**
 * Protege todas las rutas salvo /login y /api/auth/* — equivalente a la
 * comprobación de Session.getActiveUser() al principio de doGet() en
 * Code.js. La restricción de dominio en sí (@kelatos.com) ya se aplica
 * en el callback signIn de src/auth.ts; aquí solo se exige que exista
 * una sesión válida.
 */
export default auth(async (req) => {
  const isAuthed = !!req.auth?.user;
  // App móvil de compras: tiene su propia pantalla de entrada (con «Recordarme»).
  if (!isAuthed && req.nextUrl.pathname === "/movil/entrar") return NextResponse.next();
  if (!isAuthed && req.nextUrl.pathname.startsWith("/movil")) return NextResponse.redirect(new URL("/movil/entrar", req.nextUrl.origin));
  if (!isAuthed) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    return NextResponse.redirect(loginUrl);
  }
  // Acceso restringido al local: solo afecta a UNA cuenta configurada en el backend (hoy soporte@kelatos.com); administradores y
  // superadmins quedan siempre exentos. Ver src/lib/acceso-local.ts (modo «observar» por defecto: no bloquea, solo anota la IP).
  const bloqueoLocal = await comprobarAccesoLocal(
    req, req.auth?.user?.email, req.auth?.user?.role === "admin" || esSuperadmin(req.auth?.user?.email)
  );
  if (bloqueoLocal) return bloqueoLocal;
  // Administradores (salvo las cuentas del local) y empleados remotos con contraseña: solo desde la IP del equipo de acceso remoto.
  const bloqueoRemoto = await comprobarAccesoRemotos(req, req.auth?.user?.email, req.auth?.user?.role === "admin" || esSuperadmin(req.auth?.user?.email));
  if (bloqueoRemoto) return bloqueoRemoto;
  // Agente comercial: confinado al panel Comercial (y a lo que usa para llamar), más su fichaje si es empleado. Nada más del dashboard, tenga o no correo @kelatos.com.
  // Los administradores y superadmins quedan exentos (ven todo el panel desde su propio menú).
  if (
    req.auth?.user?.comercial &&
    req.auth.user.role !== "admin" &&
    !esSuperadmin(req.auth.user.email)
  ) {
    const ruta = req.nextUrl.pathname;
    const permitida = ruta === "/comercial" || ruta.startsWith("/comercial/") || ruta.startsWith("/api/comercial/") || ruta.startsWith("/api/telefonia/") ||
      /^\/api\/mails\/(mensajes|adjuntos|imagen|imagen-token|buzones)(\/|$)/.test(ruta) ||
      // Alexander atiende además la bandeja de WhatsApp «Automatizaciones n8n» (cada ruta de API limita a esa bandeja).
      (esComercialConWhatsapp(req.auth.user.email) && (ruta === "/whatsapp/bandeja" || /^\/api\/whatsapp\/(catalogo|contadores|conversaciones)(\/|$)/.test(ruta)));
    // Si además está dado de alta para fichar, tiene su fichaje como cualquier empleado (con su buzón y el chat interno), nunca el panel de Asistencia.
    // Al entrar cae en el fichaje. Petición del usuario, 2026-11-30.
    const ficha = req.auth.user.asistenciaEmpleadoId != null;
    const enFichaje =
      ficha &&
      (ruta === "/asistencia/kiosk" || ruta.startsWith("/asistencia/kiosk/") || ruta.startsWith("/api/asistencia/kiosk/") ||
        /^\/(api\/)?rrhh(?!\/gestion)(\/|$)/.test(ruta) || ruta.startsWith("/api/chat/"));
    if (ficha && ruta === "/") return NextResponse.redirect(new URL("/asistencia/kiosk", req.nextUrl.origin));
    if (!permitida && !enFichaje) {
      return ruta.startsWith("/api/")
        ? NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 })
        : NextResponse.redirect(new URL("/comercial", req.nextUrl.origin));
    }
    return NextResponse.next();
  }
  // Configuración (lista de usuarios) es solo para el Administrador.
  if (req.nextUrl.pathname.startsWith("/configuracion") && req.auth?.user?.role !== "admin") {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Permisos de los módulos ya migrados (solo los que mandan; {} = todo con el sistema anterior). `usa(clave, antes)` devuelve el permiso si manda, o `antes`.
  const pm = await permisosAplicadosDe(req.auth?.user?.email);
  const usa = (clave: string, antes: boolean) => (clave in pm ? pm[clave] : antes);
  const ruta0 = req.nextUrl.pathname;
  const emailU = req.auth?.user?.email;
  const esAdminU = req.auth?.user?.role === "admin" || esSuperadmin(emailU);
  // Compras e Informes (páginas): permisos «Compras» e «Informes». Las rutas /api las usan también otros módulos, así que solo se cierran las páginas.
  if (["/compras"].some((r) => ruta0 === r || ruta0.startsWith(`${r}/`)) && !usa("compras.ver", true)) return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  if (["/reportes", "/registro-acciones", "/reporte-equipos", "/notificaciones", "/reporte-items"].some((r) => ruta0 === r || ruta0.startsWith(`${r}/`)) && !usa("informes.ver", true)) return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  // Reparaciones, Catálogos, Ventas, Facturación y Efectivo (SOLO páginas: sus rutas /api las usan también otros módulos). La portada «/» no se restringe.
  const PAGINAS: [string[], string][] = [
    [["/reparaciones", "/historial", "/presupuestos", "/recogidas", "/punto-limpio", "/casilleros"], "reparaciones.ver"],
    [["/clientes", "/proveedores", "/formulario-web"], "clientes.ver"],
    [["/equipos"], "equipos.ver"],
    [["/ventas"], "ventas.ver"],
    [["/facturas-clientes", "/seguimiento-facturas", "/reporte-facturas"], "facturacion.ver"],
    [["/efectivo", "/tpv"], "efectivo.ver"],
  ];
  for (const [prefijos, permiso] of PAGINAS) {
    if (prefijos.some((r) => ruta0 === r || ruta0.startsWith(`${r}/`)) && !usa(permiso, true)) return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Stock (páginas): permiso «Ver stock». Solo manda cuando el módulo está migrado; si no, entra todo el mundo como antes. Las rutas /api/stock-piezas
  // las usan también Reparaciones y Facturación para buscar piezas, así que se protegen por acción (crear/editar/borrar), no por «ver».
  if (["/stock-piezas", "/stock-movimientos"].some((r) => req.nextUrl.pathname.startsWith(r)) && !(await tienePermiso(req.auth?.user?.email, "stock.ver", true))) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Usuarios y permisos — SOLO superadmins (página y API).
  if (["/usuarios-permisos", "/api/usuarios-permisos"].some((r) => req.nextUrl.pathname.startsWith(r)) && !esSuperadmin(req.auth?.user?.email)) {
    return req.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 })
      : NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Llamadas (transcripciones y grabaciones) — SOLO superadmins; las rutas /api/telefonia (llamar) siguen abiertas a cualquier empleado.
  if (["/llamadas", "/api/llamadas"].some((r) => req.nextUrl.pathname.startsWith(r)) && !usa("llamadas.ver", esSuperadmin(req.auth?.user?.email))) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Contabilidad (Importaciones / DUA…) — solo administradores; el menú ya la
  // oculta al resto (navegacion.tsx) y aquí se cierra también la ruta directa.
  // Excepción estrecha: cuentas con puedeVerEfectivoSoloLectura pueden entrar
  // SOLO a /contabilidad/efectivo (página) y /api/contabilidad/efectivo* (la
  // propia ruta ya exige además GET para esas cuentas) — ninguna otra
  // sección de Contabilidad. Petición del usuario, 2026-10-05.
  if (
    (["/importaciones", "/api/importaciones", "/contabilidad", "/api/contabilidad"].some((r) => req.nextUrl.pathname.startsWith(r))) &&
    req.auth?.user?.role !== "admin" &&
    !esSuperadmin(req.auth?.user?.email) &&
    !(
      puedeVerEfectivoSoloLectura(req.auth?.user?.email) &&
      (req.nextUrl.pathname.startsWith("/contabilidad/efectivo") || req.nextUrl.pathname.startsWith("/api/contabilidad/efectivo"))
    )
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Reporte de reseñas — permiso «Reporte de reseñas» (antes: solo administradores).
  if (["/reporte-resenas", "/api/resenas"].some((r) => req.nextUrl.pathname.startsWith(r)) && !usa("informes.resenas", esAdminU)) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Equipos entregados (Reparaciones) — solo administradores, superadmins y la cuenta de empleados (soporte).
  if (
    (req.nextUrl.pathname.startsWith("/equipos-entregados") || req.nextUrl.pathname.startsWith("/api/equipos-entregados")) &&
    !usa("equipos_entregados.ver", puedeVerEquiposEntregados(req.auth?.user))
  ) {
    return req.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 })
      : NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Extractor de discos de clientes — solo Romer, Iván, Ricardo, soporte y superadmins (la copia se hace en el navegador; no hay API).
  if (req.nextUrl.pathname.startsWith("/extractor-discos") && !usa("extractor_discos.ver", puedeVerExtractorDiscos(req.auth?.user))) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Dashboard de Transferencias — vista aparte. Superadmins entran por
  // serlo; puedeVerTransferencias además admite cuentas con acceso SOLO a
  // este módulo, sin el resto de poderes de superadmin.
  if (req.nextUrl.pathname.startsWith("/transferencias") && !usa("transferencias.ver", puedeVerTransferencias(req.auth?.user?.email))) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Dashboard de Webs Kelatos — vista aparte, solo administradores
  // (mismo criterio que nav-user.tsx/webs-kelatos/layout.tsx — defensa en
  // profundidad, igual patrón que Transferencias).
  if (
    req.nextUrl.pathname.startsWith("/webs-kelatos") &&
    !usa("webs_kelatos.ver", esAdminU)
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Dashboard de Agentes IA — vista aparte, solo administradores (mismo
  // criterio que Webs Kelatos — defensa en profundidad, ver también
  // agentes/layout.tsx).
  // Excepción: la community manager (empleada 23) entra SOLO a /agentes-v2/programar (Programar contenido); su
  // layout reducido y el proxy /api/agentes-v2 (allowlist) acotan lo demás.
  const enProgramarContenido = ["/agentes-v2/programar", "/agentes-v2/carruseles"].some((r) => req.nextUrl.pathname === r || req.nextUrl.pathname.startsWith(`${r}/`));
  const programadorPermitido = usa("agentes.programar", esProgramadorContenido(req.auth?.user)) && enProgramarContenido;
  // Carlo, Cielo, Gean y Jeannie entran SOLO a /agentes/redes (analítica de Instagram); ninguna otra pantalla de Agentes.
  const redesPermitido = usa("agentes.redes", esUsuarioRedes(req.auth?.user)) && esRutaRedesSociales(req.nextUrl.pathname);
  if (
    req.nextUrl.pathname.startsWith("/agentes") &&
    !usa("agentes.ver", esAdminU) &&
    !programadorPermitido &&
    !redesPermitido
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Agentes operativos (auditoría de seguridad, SEO de vídeo, oportunidades de PR): solo superadmins (viven en Gestión MAILS).
  // /agentes/redes (analítica de Instagram de siempre) y /agentes-v2 conservan su acceso.
  if (/^\/agentes(\/|$)/.test(req.nextUrl.pathname) && !req.nextUrl.pathname.startsWith("/agentes/redes") && !esSuperadmin(req.auth?.user?.email)) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Gestión MAILS — vista aparte, solo administradores (mismo criterio que
  // Agentes; los buzones guardan credenciales de correo), salvo cuentas
  // accesoCompleto (petición del usuario, 2026-09-30: soporte@kelatos.com
  // ve Gestión MAILS, pero con una vista restringida — ver
  // GestionMailsSidebar/Centro de mails — que esta comprobación no decide,
  // solo deja pasar la ruta). Las rutas de API repiten la comprobación
  // (src/lib/mails-auth.ts), que también necesita la excepción.
  if (
    (req.nextUrl.pathname.startsWith("/mails") || req.nextUrl.pathname.startsWith("/api/mails") || req.nextUrl.pathname.startsWith("/whatsapp") || req.nextUrl.pathname.startsWith("/api/whatsapp")) &&
    !usa("mails.ver", esAdminU || !!req.auth?.user?.accesoCompleto)
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Demos comerciales (datos simulados para vídeos y reuniones): solo administradores y superadmins.
  if (req.nextUrl.pathname.startsWith("/demos") && !esAdminU) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Tareas — oculto para cuentas accesoCompleto (petición del usuario,
  // 2026-09-30: soporte@kelatos.com no debe tener este módulo). El menú ya
  // lo oculta (nav-user.tsx); aquí se cierra también la ruta directa, mismo
  // patrón de defensa en profundidad que el resto de módulos.
  if (
    (req.nextUrl.pathname.startsWith("/tareas") || req.nextUrl.pathname.startsWith("/api/tareas")) &&
    !usa("tareas.ver", !req.auth?.user?.accesoCompleto)
  ) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  // Dentro de Gestión MAILS, una cuenta accesoCompleto solo ve "Centro de
  // mails" (/mails/bandeja) — Buzones/Leads/Direcciones inválidas/Tipos de
  // correo quedan fuera, tanto la página como su API (ninguna la usa
  // Centro de mails). Petición del usuario, 2026-09-30.
  if (
    !usa("mails.administrar", !req.auth?.user?.accesoCompleto) &&
    ["/mails/buzones", "/mails/leads", "/mails/direcciones", "/mails/tipos", "/api/mails/leads", "/api/mails/direcciones", "/api/mails/tipos"].some(
      (r) => req.nextUrl.pathname.startsWith(r)
    )
  ) {
    return req.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 })
      : NextResponse.redirect(new URL("/mails/bandeja", req.nextUrl.origin));
  }
  // Dashboard de Asistencia (fichajes) — un empleado que ficha puede no
  // tener cuenta @kelatos.com (login ampliado en src/auth.ts); esa cuenta
  // solo puede entrar a /asistencia/kiosk (y a sus propias llamadas API
  // en /api/asistencia/kiosk/*), nunca al resto del dashboard. Sin el
  // "/api/asistencia" en esta comprobación, cada fetch() del kiosco
  // (fichar, mis-fichajes, rgpd...) rebotaba en 307 en vez de responder
  // JSON — bug real encontrado verificando con una sesión simulada,
  // 2026-08-28. El panel /asistencia/admin sigue restringido a admins.
  const enAsistencia = req.nextUrl.pathname.startsWith("/asistencia") || req.nextUrl.pathname.startsWith("/api/asistencia");
  const enAsistenciaAdmin = req.nextUrl.pathname.startsWith("/asistencia/admin") || req.nextUrl.pathname.startsWith("/api/asistencia/admin");
  // viaCredentials: el login por email+contraseña nunca cuenta como "del
  // dominio" aunque el email tenga forma @kelatos.com (p.ej.
  // ivan.gonzalez@kelatos.com sin cuenta de Gmail real) — es la vía
  // pensada solo para el kiosco, así que confina igual que una cuenta
  // ajena al dominio. 2026-08-31. Excepción: accesoCompleto (petición del
  // usuario, 2026-09-30) — una cuenta así entra igual de completo por
  // Google o por contraseña, las dos puertas llevan al mismo sitio.
  // Iván, Romer y Ricardo entran por el fichaje, como antes; el botón «Ir al dashboard» del fichaje pone la cookie que les deja ver la portada.
  if (
    req.nextUrl.pathname === "/" &&
    req.auth?.user?.asistenciaEmpleadoId != null &&
    aterrizaEnFichaje(req.auth?.user?.email) &&
    !req.cookies.get(COOKIE_IR_DASHBOARD)
  ) {
    return NextResponse.redirect(new URL("/asistencia/kiosk", req.nextUrl.origin));
  }
  const esSoloAsistencia = req.auth?.user?.asistenciaEmpleadoId != null &&
    !req.auth?.user?.accesoCompleto &&
    (req.auth?.user?.viaCredentials || !esDominioKelatos(req.auth?.user?.email || ""));
  if (
    esSoloAsistencia &&
    !enAsistencia &&
    !/^\/(api\/)?rrhh(\/|$)/.test(req.nextUrl.pathname) &&
    // El chat interno lo usan también quienes solo fichan.
    !req.nextUrl.pathname.startsWith("/api/chat/") &&
    !(esSoloInstagramComercial(req.auth?.user) && (rutaComercialInstagram(req.nextUrl.pathname) || req.nextUrl.pathname.startsWith("/api/comercial/"))) &&
    !(esProgramadorContenido(req.auth?.user) && (enProgramarContenido || req.nextUrl.pathname.startsWith("/api/agentes-v2/") || req.nextUrl.pathname.startsWith("/redes-sociales"))) &&
    !(esUsuarioRedes(req.auth?.user) && (esRutaRedesSociales(req.nextUrl.pathname) || req.nextUrl.pathname.startsWith("/api/agentes-v2/")))
  ) {
    return NextResponse.redirect(new URL("/asistencia/kiosk", req.nextUrl.origin));
  }
  // La cuenta compartida del local no ficha ni modifica fichajes: ninguna escritura del kiosco (2026-11-11).
  if (
    req.nextUrl.pathname.startsWith("/api/asistencia/kiosk/") &&
    req.method !== "GET" &&
    esCuentaEmpleadosRestringida(req.auth?.user?.email)
  ) {
    return NextResponse.json({ ok: false, error: "La cuenta compartida del local (soporte@kelatos.com) no sirve para fichar. Cierra sesión y entra con tu cuenta personal." }, { status: 403 });
  }
  if (enAsistenciaAdmin && req.auth?.user?.role !== "admin" && !esSuperadmin(req.auth?.user?.email)) {
    return NextResponse.redirect(new URL("/asistencia/kiosk", req.nextUrl.origin));
  }
});

export const config = {
  matcher: [
    // api/mails/imagen queda fuera: la piden <img> dentro de un iframe con
    // srcDoc (origen opaco), sin cookie de sesión (SameSite la bloquea) —
    // esa ruta hace su propia comprobación (sesión o token corto, ver
    // mails-image-token.ts) en vez de la cookie que exige este middleware.
    "/((?!login|api/auth|api/mails/imagen|valoracion/|valoracion$|api/valoracion/|encuesta/|encuesta$|api/encuesta/|formulario|api/formulario-cliente|api/formulario-recogida|api/formulario-entrega-venta|presupuesto/|api/presupuesto-cliente/|api/acceso-local/latido|api/acceso-local/alta|_next/static|_next/image|favicon.ico|robots.txt|logos).*)",
  ],
};

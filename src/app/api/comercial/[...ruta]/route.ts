import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { kelatosApiGet, kelatosApiPost } from "@/lib/kelatos-api";
import { esAgenteComercial, esSoloInstagramComercial, puedeAdministrarComercial } from "@/lib/comercial";

/**
 * Proxy hacia /v1/comercial/* con lista cerrada de rutas.
 *  - AGENTE (cuenta de comercial_agentes): solo sus propios contactos y llamadas. El correo del agente SIEMPRE sale de la sesión, nunca del cliente,
 *    así que no puede pedir ni tocar lo de otro agente. No ve transcripciones: esas rutas ni existen aquí (son de /api/llamadas, solo superadmin).
 *  - ADMIN / superadmin: todo lo anterior para cualquier agente, más listas, importación, agentes, actividad y guion.
 */
type Metodo = "GET" | "POST" | "PATCH" | "PUT";
interface Regla { metodo: Metodo; patron: RegExp; admin: boolean }

const REGLAS: Regla[] = [
  // agente y admin
  { metodo: "GET", patron: /^cola$/, admin: false },
  { metodo: "GET", patron: /^contactos\/\d+\/propuesta$/, admin: false },
  { metodo: "POST", patron: /^presupuesto$/, admin: false },
  { metodo: "POST", patron: /^presupuesto\/iniciar$/, admin: false },
  { metodo: "GET", patron: /^presupuesto\/estado\/[a-z0-9]+$/, admin: false },
  { metodo: "GET", patron: /^filtros$/, admin: false },
  { metodo: "GET", patron: /^contactos$/, admin: false },
  { metodo: "GET", patron: /^correos-enviados$/, admin: false },
  { metodo: "GET", patron: /^envios-resumen$/, admin: false },
  { metodo: "POST", patron: /^contactos$/, admin: false },
  { metodo: "POST", patron: /^contactos\/\d+\/eliminar$/, admin: false },
  { metodo: "POST", patron: /^leads-instagram\/eliminar$/, admin: false },
  { metodo: "GET", patron: /^contactos\/\d+$/, admin: false },
  { metodo: "POST", patron: /^contactos\/\d+\/gestion$/, admin: false },
  { metodo: "GET", patron: /^historial$/, admin: false },
  { metodo: "GET", patron: /^reuniones$/, admin: false },
  { metodo: "PATCH", patron: /^reuniones\/\d+$/, admin: false },
  { metodo: "GET", patron: /^resumen$/, admin: false },
  { metodo: "GET", patron: /^estadisticas$/, admin: false },
  { metodo: "GET", patron: /^calendario$/, admin: false },
  { metodo: "GET", patron: /^reservas$/, admin: false },
  { metodo: "GET", patron: /^guion$/, admin: false },
  { metodo: "GET", patron: /^leads-instagram$/, admin: false },
  { metodo: "POST", patron: /^leads-instagram\/estado$/, admin: false },
  { metodo: "POST", patron: /^leads-instagram\/(sugerir|correo)$/, admin: false },
  { metodo: "GET", patron: /^leads-instagram\/correos$/, admin: false },
  { metodo: "GET", patron: /^leads-instagram\/[^/]+\/correos-crm$/, admin: false },
  { metodo: "GET", patron: /^ig\/trabajos$/, admin: false },
  { metodo: "GET", patron: /^ig\/sin-contacto$/, admin: false },
  { metodo: "GET", patron: /^robot\/agente$/, admin: true },
  { metodo: "GET", patron: /^robot\/cola$/, admin: true },
  { metodo: "GET", patron: /^robot\/cola\/(buscar|fuentes|mas-tarde)$/, admin: true },
  { metodo: "POST", patron: /^robot\/cola\/(anadir|quitar|restaurar|importar|mas-tarde|mas-tarde\/subir|mas-tarde\/quitar|quitar-lista|importar-fuente)$/, admin: true },
  { metodo: "PUT", patron: /^robot\/cola\/orden$/, admin: true },
  { metodo: "POST", patron: /^robot\/llamadas\/\d+\/revisado$/, admin: true },
  { metodo: "GET", patron: /^robot\/llamadas\/\d+\/grabacion$/, admin: true },
  { metodo: "PUT", patron: /^robot\/agente$/, admin: true },
  { metodo: "POST", patron: /^robot\/agente\/mejorar$/, admin: true },
  { metodo: "POST", patron: /^ig\/trabajos$/, admin: false },
  { metodo: "GET", patron: /^ig\/trabajos\/\d+$/, admin: false },
  { metodo: "POST", patron: /^ig\/trabajos\/\d+\/(cerrar|cancelar|enriquecer-todos|a-llamadas)$/, admin: false },
  { metodo: "POST", patron: /^ig\/contactos\/\d+\/(enriquecer|lead|descartar|dato|dato-quitar)$/, admin: false },
  { metodo: "POST", patron: /^ig\/leads\/(dato|dato-quitar)$/, admin: false },
  { metodo: "POST", patron: /^ig\/(pausa|cola\/vaciar-info)$/, admin: false },
  // Scrapping de Google Maps
  { metodo: "GET", patron: /^maps\/busquedas$/, admin: false },
  { metodo: "POST", patron: /^maps\/busquedas$/, admin: false },
  { metodo: "POST", patron: /^maps\/busquedas\/\d+\/cancelar$/, admin: false },
  { metodo: "GET", patron: /^maps\/busquedas\/\d+\/negocios$/, admin: false },
  { metodo: "POST", patron: /^maps\/negocios\/\d+\/(descartar|dato|dato-quitar|lead|seguimiento|analizar|correo-estado|enviar-correo)$/, admin: false },
  { metodo: "POST", patron: /^maps\/busquedas\/\d+\/(analizar-todos|analizar-parar)$/, admin: false },
  { metodo: "GET", patron: /^maps\/busquedas\/\d+\/analizar-progreso$/, admin: false },
  { metodo: "GET", patron: /^maps\/envio-activo$/, admin: false },
  { metodo: "POST", patron: /^maps\/(analizar-lote|analizar-lote-parar)$/, admin: false },
  { metodo: "GET", patron: /^maps\/analizar-lote-progreso$/, admin: false },
  { metodo: "GET", patron: /^maps\/leads$/, admin: false },
  // ventas y comisión, seguimiento, correos desde la ficha, «no volver a llamar», avisos y objetivos
  { metodo: "GET", patron: /^ventas$/, admin: false },
  { metodo: "POST", patron: /^ventas$/, admin: false },
  { metodo: "POST", patron: /^ventas\/\d+\/accion$/, admin: true },
  { metodo: "POST", patron: /^contactos\/\d+\/seguimiento$/, admin: false },
  { metodo: "GET", patron: /^contactos\/\d+\/correos$/, admin: false },
  { metodo: "POST", patron: /^contactos\/\d+\/correo$/, admin: false },
  { metodo: "GET", patron: /^correo\/bandeja$/, admin: false },
  { metodo: "GET", patron: /^correo\/mensajes\/\d+$/, admin: false },
  { metodo: "GET", patron: /^correo\/plantillas$/, admin: false },
  { metodo: "PUT", patron: /^correo\/plantillas$/, admin: true },
  { metodo: "POST", patron: /^no-llamar$/, admin: false },
  { metodo: "GET", patron: /^robot$/, admin: true },
  { metodo: "PUT", patron: /^robot\/config$/, admin: true },
  { metodo: "POST", patron: /^robot\/prueba$/, admin: true },
  { metodo: "GET", patron: /^robot\/vivo$/, admin: true },
  { metodo: "GET", patron: /^robot\/llamadas$/, admin: true },
  { metodo: "GET", patron: /^robot\/llamadas\/\d+$/, admin: true },
  { metodo: "GET", patron: /^no-llamar$/, admin: true },
  { metodo: "POST", patron: /^no-llamar\/quitar$/, admin: true },
  { metodo: "GET", patron: /^avisos$/, admin: false },
  { metodo: "GET", patron: /^seguimientos-reunion$/, admin: false },
  { metodo: "GET", patron: /^reuniones-cal\/auto-estado$/, admin: false },
  { metodo: "GET", patron: /^reuniones-cal\/\d+\/historial$/, admin: false },
  { metodo: "POST", patron: /^reuniones-cal\/automatizar$/, admin: false },
  { metodo: "POST", patron: /^reuniones-cal\/\d+\/(asistencia|seguimiento|correo-borrador|correo-enviar)$/, admin: false },
  { metodo: "GET", patron: /^objetivos$/, admin: false },
  { metodo: "PUT", patron: /^objetivos$/, admin: true },
  // solo admin
  { metodo: "GET", patron: /^agentes$/, admin: true },
  { metodo: "POST", patron: /^agentes$/, admin: true },
  { metodo: "PATCH", patron: /^agentes\/[^/]+$/, admin: true },
  { metodo: "GET", patron: /^listas$/, admin: true },
  { metodo: "POST", patron: /^listas\/importar$/, admin: true },
  { metodo: "PATCH", patron: /^listas\/\d+$/, admin: true },
  { metodo: "GET", patron: /^actividad$/, admin: true },
  { metodo: "GET", patron: /^bajas$/, admin: true },
  { metodo: "GET", patron: /^diario$/, admin: true },
  // guion y recursos personales: cada uno, los suyos
  { metodo: "PUT", patron: /^guion$/, admin: false },
  { metodo: "GET", patron: /^recursos$/, admin: false },
  { metodo: "POST", patron: /^recursos$/, admin: false },
  { metodo: "POST", patron: /^recursos\/borrar$/, admin: false },
  { metodo: "POST", patron: /^calendario\/sincronizar$/, admin: true },
];

const PARAMETROS = ["agente", "q", "estado", "listaId", "limit", "offset", "desde", "hasta", "antes", "leer", "fresco", "llamada", "resultado", "pestana", "origen", "sector", "ciudad", "zona", "cuenta", "temperatura", "sentimiento", "grupo"];

async function resolver(req: Request, params: Promise<{ ruta: string[] }>, metodo: Metodo) {
  const session = await auth();
  const user = session?.user;
  const email = (user?.email || "").toLowerCase();
  const admin = puedeAdministrarComercial(user);
  if (!email || !(admin || esAgenteComercial(user) || esSoloInstagramComercial(user))) return NextResponse.json({ ok: false, error: "Sin acceso" }, { status: 403 });

  const ruta = (await params).ruta.join("/");
  const regla = REGLAS.find((r) => r.metodo === metodo && r.patron.test(ruta));
  if (!regla) return NextResponse.json({ ok: false, error: "Ruta no válida" }, { status: 404 });
  // Quien solo procesa Instagram (la community manager): únicamente el scrapping de Instagram y lo que usan sus fichas; nada de ventas, listas ni llamadas.
  if (esSoloInstagramComercial(user) && !/^(ig\/|leads-instagram|contactos(\/|$)|filtros$|avisos$|resumen$|presupuesto|correo\/plantillas$)/.test(ruta)) return NextResponse.json({ ok: false, error: "Sin acceso" }, { status: 403 });
  if (regla.admin && !admin) return NextResponse.json({ ok: false, error: "Solo un administrador puede hacer esto" }, { status: 403 });

  try {
    if (metodo === "GET") {
      const sp = new URL(req.url).searchParams;
      const q: Record<string, string> = {};
      for (const k of PARAMETROS) {
        const v = sp.get(k);
        if (v) q[k] = v;
      }
      if (!admin) q.agente = email; // un agente solo ve lo suyo
      else if (!regla.admin || ruta.startsWith("robot")) q.admin = "1";
      // El guion, los recursos y los avisos son personales también para un administrador: siempre los de la sesión.
      if (/^(guion|recursos|avisos)$/.test(ruta)) q.agente = email;
      return NextResponse.json(await kelatosApiGet<object>(`/v1/comercial/${ruta}`, q));
    }
    const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const data: Record<string, unknown> = { ...cuerpo, usuario: email };
    delete data.admin;
    if (!admin) data.agente = email;
    else if (!regla.admin) { data.admin = true; if (!data.agente) data.agente = email; }
    else if (ruta.startsWith("robot")) data.admin = true; // el robot comprueba el rol en la API
    return NextResponse.json(await kelatosApiPost<object>(`/v1/comercial/${ruta}`, data, metodo));
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Error desconocido" }, { status: 400 });
  }
}

type Ctx = { params: Promise<{ ruta: string[] }> };
export const GET = (req: Request, c: Ctx) => resolver(req, c.params, "GET");
export const POST = (req: Request, c: Ctx) => resolver(req, c.params, "POST");
export const PATCH = (req: Request, c: Ctx) => resolver(req, c.params, "PATCH");
export const PUT = (req: Request, c: Ctx) => resolver(req, c.params, "PUT");

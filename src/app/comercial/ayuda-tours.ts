// Contenido de la ayuda guiada del panel Comercial: un recorrido por cada vista del menú lateral.
// Cada paso apunta a una parte de la pantalla por su texto visible (`txt`) o por un selector CSS (`sel`). `en` limita la búsqueda a una zona
// (por ejemplo el menú lateral). Si un paso no encuentra su elemento (porque esa parte no está en pantalla ahora), se muestra centrado: nunca se rompe.

export interface PasoTour { txt?: string; sel?: string; en?: "lateral" | "cabecera"; titulo: string; texto: string }
export interface Tour { titulo: string; resumen: string; pasos: PasoTour[] }

const LAT = "lateral" as const;
const CAB = "cabecera" as const;

export const TOURS: Record<string, Tour> = {
  "/comercial": {
    titulo: "Hoy: tu panel de trabajo",
    resumen: "Esto es tu panel comercial. Aquí ves qué te toca hacer hoy; el resto de herramientas están en el menú de la izquierda.",
    pasos: [
      { sel: "[data-sidebar='sidebar'], aside", titulo: "El menú de la izquierda", texto: "Desde aquí vas a todas tus herramientas. Cada opción abre una vista distinta, y en cada una puedes volver a pulsar «Ayuda» para que te la explique." },
      { txt: "Hoy", en: LAT, titulo: "Hoy", texto: "Esta pantalla. Es tu punto de partida cada día: la siguiente llamada y las próximas reuniones." },
      { txt: "Contactos", en: LAT, titulo: "Contactos", texto: "Todas las empresas que puedes llamar. Buscas, filtras y abres su ficha." },
      { txt: "Scrapping", en: LAT, titulo: "Scrapping: conseguir contactos nuevos", texto: "Aquí el sistema busca empresas por ti: leads de Instagram, reels virales y negocios de Google Maps. Tú revisas y decides a quién contactar." },
      { txt: "Mis llamadas", en: LAT, titulo: "Mis llamadas y seguimientos", texto: "El historial de lo que has llamado, y los seguimientos de las reuniones (quién vino y a quién hay que volver a escribir)." },
      { txt: "Reuniones", en: LAT, titulo: "Reuniones", texto: "Las citas que se agendan con los clientes (Cal.com) y las reuniones de tus contactos." },
      { txt: "Correo", en: LAT, titulo: "Correo", texto: "Tu bandeja de correo comercial: escribir a los contactos y ver sus respuestas." },
      { txt: "Mi guion de llamada", en: LAT, titulo: "Guion, recursos y precios", texto: "Tu guion de llamada, tus notas y enlaces a mano, y el catálogo de precios para preparar presupuestos." },
      { txt: "Ventas y comisión", en: LAT, titulo: "Ventas y comisión", texto: "Tus ventas cerradas y lo que te corresponde de comisión." },
      { txt: "Siguiente llamada", titulo: "Siguiente llamada", texto: "El sistema te propone a quién llamar ahora. Puedes llamar, ver su ficha o saltarlo si no toca." },
      { txt: "Iniciar llamadas automáticas", titulo: "Llamadas seguidas", texto: "Si lo activas, pasa a la siguiente empresa al terminar cada llamada, sin que tengas que buscarla. Lo puedes pausar cuando quieras." },
      { txt: "Próximas reuniones", titulo: "Próximas reuniones", texto: "Las citas que tienes en los próximos días, para que no se te pase ninguna." },
      { txt: "Marcar un número", en: CAB, titulo: "Marcar un número", texto: "Para llamar a cualquier teléfono escribiéndolo, aunque no esté en tus listas." },
      { sel: "header button[aria-label*='viso' i], header [aria-label*='otific' i]", en: CAB, titulo: "Avisos", texto: "La campana te avisa de cosas importantes: reuniones, respuestas de clientes y seguimientos pendientes." },
    ],
  },
  "/comercial/contactos": {
    titulo: "Contactos",
    resumen: "El listado de todas las empresas con las que trabajas. Desde aquí buscas, filtras, llamas y abres cada ficha.",
    pasos: [
      { txt: "Buscar empresa, teléfono, ciudad", titulo: "Buscador", texto: "Escribe parte del nombre, del teléfono o de la ciudad y la lista se filtra." },
      { txt: "Correos enviados", titulo: "Correos enviados", texto: "Todos los correos que se han enviado a tus contactos (desde Instagram, Maps o contactos), con filtros por día, persona y origen." },
      { txt: "Empresa", sel: "th", titulo: "La tabla", texto: "Cada fila es una empresa: contacto, teléfono, ciudad o sector, estado y cuándo fue la última gestión. Pulsa una fila para abrir su ficha." },
      { txt: "Estado", sel: "th", titulo: "Estado", texto: "Dice en qué punto va cada contacto: pendiente, contactado, reunión, etc. Se actualiza con cada llamada que registras." },
    ],
  },
  "/comercial/historial": {
    titulo: "Mis llamadas",
    resumen: "El historial de las llamadas que has hecho: cuándo, a quién, cuánto duró y cómo acabó.",
    pasos: [
      { txt: "Empresa o teléfono", titulo: "Buscar", texto: "Encuentra una llamada concreta por empresa o por teléfono." },
      { txt: "Quitar filtros", titulo: "Filtros", texto: "Filtra por fecha, resultado y más. «Quitar filtros» lo deja todo como estaba." },
      { txt: "Resultado", sel: "th", titulo: "Resultado y nota", texto: "Lo que anotaste al colgar: cómo acabó la llamada y tu nota. Sirve para saber qué prometiste." },
      { txt: "Ver ficha de la empresa", titulo: "Ficha de la empresa", texto: "Abre la ficha completa del contacto desde su llamada." },
    ],
  },
  "/comercial/estadisticas": {
    titulo: "Estadísticas",
    resumen: "Cómo van tus llamadas y en qué estado están tus contactos.",
    pasos: [
      { txt: "Hoy", sel: "button", titulo: "Periodo", texto: "Elige qué periodo mirar: hoy, 7 días, 30 días o todo." },
      { sel: "h2", titulo: "Los bloques", texto: "Cada bloque resume una parte de tu trabajo: llamadas hechas, resultados y estado de los contactos. Te sirve para ver si vas bien o qué toca reforzar." },
    ],
  },
  "/comercial/reuniones": {
    titulo: "Reuniones Cal.com",
    resumen: "El calendario con las reuniones que los clientes reservan a través del enlace de reserva.",
    pasos: [
      { txt: "Copiar enlace de reserva", titulo: "Enlace de reserva", texto: "Cópialo y mándalo al cliente: así reserva él mismo la cita en tu calendario." },
      { txt: "Mes", sel: "button[aria-label*='Mes']", titulo: "Navegar por el calendario", texto: "Cambia de mes con las flechas. «Hoy» te devuelve al día actual." },
      { sel: "button[aria-label='Actualizar']", titulo: "Actualizar", texto: "Si acaba de reservarse una cita y no la ves, actualiza." },
    ],
  },
  "/comercial/reuniones-contactos": {
    titulo: "Reuniones de contactos",
    resumen: "Las reuniones agendadas con las empresas de tus contactos.",
    pasos: [
      { txt: "Copiar enlace de reserva", titulo: "Enlace de reserva", texto: "Para que un contacto reserve su reunión contigo." },
      { sel: "button[aria-label*='Mes']", titulo: "Calendario", texto: "Mueve el mes con las flechas y pulsa una reunión para ver su detalle." },
    ],
  },
  "/comercial/seguimientos": {
    titulo: "Seguimientos de reuniones",
    resumen: "Después de cada reunión toca saber quién vino y a quién volver a escribir. Aquí lo controlas.",
    pasos: [
      { txt: "Se presentó", titulo: "Asistencia", texto: "Marca si la persona se presentó o no a la reunión." },
      { txt: "Redactar correo", titulo: "Escribirles", texto: "Prepara el correo de seguimiento. Puedes copiarlo o abrirlo en tu correo." },
      { txt: "Ya le contacté", titulo: "Ya contactado", texto: "Márcalo cuando ya le hayas escrito, para que salga de pendientes." },
      { txt: "Automatizar envíos", titulo: "Automático", texto: "Activa el envío automático del seguimiento. «Parar automático» lo detiene." },
    ],
  },
  "/comercial/instagram": {
    titulo: "Leads de Instagram",
    resumen: "Personas de Instagram que han mostrado interés. Aquí ves su información, sus mensajes y los correos que se les han enviado.",
    pasos: [
      { sel: "h1", titulo: "Qué ves aquí", texto: "Cada lead es una cuenta de Instagram interesada en automatizar. El sistema le busca contacto y le prepara el mensaje." },
      { txt: "Quitar", titulo: "Filtros por dato", texto: "Filtra según el dato que tengas de cada lead (correo, teléfono, WhatsApp…). «Quitar» limpia el filtro." },
      { txt: "Abrir perfil", titulo: "Abrir su perfil", texto: "Abre su Instagram. También puedes ver el comentario o el reel donde apareció." },
      { txt: "Mensajes", sel: "button, [role='tab']", titulo: "Mensajes y correos", texto: "En la ficha ves el mensaje sugerido y los correos del CRM que se le han enviado automáticamente." },
      { txt: "Guardar nota", titulo: "Seguimiento", texto: "Anota cómo va y márcalo como contactado, para no repetirlo." },
    ],
  },
  "/comercial/instagram/sin-contacto": {
    titulo: "Instagram · Sin contacto",
    resumen: "Cuentas de Instagram interesadas pero sin ningún correo, teléfono ni WhatsApp encontrado.",
    pasos: [
      { txt: "Ver ficha", titulo: "Ver ficha", texto: "Mira lo que se sabe de esa cuenta y, si encuentras un dato, añádelo a mano." },
      { txt: "Crear lead", titulo: "Crear lead", texto: "Si quieres trabajarla igualmente, la pasas a leads." },
      { txt: "Descartar", titulo: "Descartar", texto: "Si no merece la pena, la apartas." },
    ],
  },
  "/comercial/reels": {
    titulo: "Reels virales",
    resumen: "Reels de Instagram con muchos comentarios. El sistema saca quién comentó, para encontrar posibles clientes.",
    pasos: [
      { txt: "Comentaristas", titulo: "Comentaristas del reel", texto: "Las personas que comentaron. Cada una trae una nota (0–100) de lo buena que parece como cliente, y el motivo." },
      { txt: "Marcar los", titulo: "Acciones en masa", texto: "Marca varios a la vez y créales lead o descártalos de golpe." },
      { txt: "Buscar información", titulo: "Buscar información", texto: "Pide al sistema que busque el correo, teléfono o web de esa cuenta." },
      { txt: "Descartar", titulo: "Descartar", texto: "Aparta los que no te interesan. Siempre puedes recuperarlos en «Descartados»." },
    ],
  },
  "/comercial/maps": {
    titulo: "Google Maps: buscar negocios",
    resumen: "Buscas un tipo de negocio en una zona y el sistema lee Google Maps: nombre, teléfono, web, correo y valoración.",
    pasos: [
      { txt: "Tipo de negocio", titulo: "Tipo de negocio", texto: "Elige una categoría de la lista desplegable de Google (o escribe la tuya). Usar la categoría exacta da resultados más limpios." },
      { txt: "Ciudad o zona", titulo: "Ciudad o zona", texto: "Escribe una ciudad o pulsa «Códigos postales» para buscar por un código concreto (empieza por la Comunidad de Madrid)." },
      { txt: "Cuántos", titulo: "Cuántos negocios", texto: "De 5 a 120 por búsqueda." },
      { txt: "Lector", titulo: "El lector", texto: "Indica si el lector está conectado y cuántos negocios lleva hoy frente a su límite diario." },
      { txt: "Búsquedas", sel: "h2, h3", titulo: "Tus búsquedas", texto: "Pulsa una búsqueda para ver sus negocios. Puedes crear lead, descartar y analizar su web." },
      { txt: "Analizar todos", titulo: "Analizar", texto: "Mira la web de cada negocio, detecta qué automatizaciones ya usa y propone cuáles le encajan, con un correo sugerido." },
    ],
  },
  "/comercial/maps/leads": {
    titulo: "Leads de Google Maps",
    resumen: "Los negocios de Maps que has pasado a lead, listos para contactar.",
    pasos: [
      { txt: "Le encajaría", sel: "th", titulo: "Qué automatizaciones le encajan", texto: "Después de analizar su web, aquí ves qué le conviene ofrecerle." },
      { txt: "Buscar su información", titulo: "Preparar el correo", texto: "Selecciona varios y el sistema busca su información y prepara el correo personalizado." },
      { txt: "Ya contactado", titulo: "Estado", texto: "Marca cómo va cada lead para saber a quién escribir y a quién no." },
    ],
  },
  "/comercial/correo": {
    titulo: "Correo",
    resumen: "Tu bandeja de correo comercial.",
    pasos: [
      { txt: "Redactar", titulo: "Redactar", texto: "Escribe un correo nuevo a un contacto." },
      { txt: "Entrada", titulo: "Entrada y enviados", texto: "Cambia entre lo que te llega y lo que has enviado." },
      { txt: "Buscar", titulo: "Buscar", texto: "Encuentra un correo por asunto, remitente o contenido." },
    ],
  },
  "/comercial/guion": {
    titulo: "Mi guion de llamada",
    resumen: "Tu guion personal para las llamadas. Solo lo ves tú.",
    pasos: [
      { txt: "Empezar con una plantilla", titulo: "Empezar", texto: "Parte de una plantilla y cámbiala a tu manera, o empieza en blanco." },
      { txt: "Editar guion", titulo: "Editar", texto: "Modifica tu guion cuando quieras." },
      { txt: "Copiar", titulo: "Copiar", texto: "Copia el guion para tenerlo a mano durante la llamada." },
    ],
  },
  "/comercial/recursos": {
    titulo: "Mis recursos",
    resumen: "Enlaces, mensajes y notas para tener a mano. Solo los ves tú.",
    pasos: [
      { txt: "Nuevo recurso", titulo: "Nuevo recurso", texto: "Guarda un enlace, un mensaje que repites o una nota." },
      { txt: "Copiar", titulo: "Copiar", texto: "Copia el recurso con un clic para pegarlo en un chat o correo." },
    ],
  },
  "/comercial/precios": {
    titulo: "Precios de automatizaciones",
    resumen: "El catálogo de automatizaciones con precio y los packs por sector, para preparar presupuestos.",
    pasos: [
      { txt: "Automatizaciones", sel: "button, [role='tab']", titulo: "Catálogo y packs", texto: "Cambia entre las automatizaciones sueltas y los packs ya armados por sector." },
      { txt: "Todas las categorías", titulo: "Filtrar", texto: "Filtra por categoría y ordena por precio." },
      { txt: "Usar en el presupuesto", titulo: "Presupuesto", texto: "Añade una automatización al presupuesto del cliente y envíaselo." },
    ],
  },
  "/comercial/ventas": {
    titulo: "Ventas y comisión",
    resumen: "Las ventas que has cerrado y la comisión que te corresponde (5 %).",
    pasos: [
      { sel: "h1", titulo: "Tus ventas", texto: "Registra cada venta cerrada y consulta lo acumulado. La comisión se calcula sola." },
    ],
  },
};

// Vistas de administración: explicación breve (sin recorrido por partes).
const ADMIN: Record<string, [string, string]> = {
  "/comercial/admin/ajustes": ["Ajustes", "Configuración del panel comercial: horarios, límites y opciones generales."],
  "/comercial/admin/listas": ["Listas e importación", "Importa listas de empresas para que los agentes las llamen y gestiona las que ya hay."],
  "/comercial/admin/agentes": ["Agentes", "Los agentes comerciales: quién trabaja, qué listas tiene y su actividad."],
  "/comercial/admin/control": ["Control diario", "El resumen del día: cuánto ha trabajado cada agente."],
  "/comercial/admin/bajas": ["Bajas de correo", "Las personas que pidieron no recibir más correos. No se les vuelve a escribir."],
  "/comercial/admin/actividad": ["Actividad", "Lo que ha hecho cada agente: llamadas, gestiones y resultados."],
  "/comercial/admin/robot": ["Robot de llamadas", "El robot que llama a listas de empresas."],
};
for (const [ruta, [t, r]] of Object.entries(ADMIN)) TOURS[ruta] = { titulo: t, resumen: r, pasos: [] };

/** Busca el recorrido de la ruta actual (la ruta más específica que coincida). */
export function tourDe(ruta: string): Tour | null {
  const limpia = ruta.replace(/\/+$/, "") || "/";
  if (TOURS[limpia]) return TOURS[limpia];
  const claves = Object.keys(TOURS).filter((k) => limpia.startsWith(k + "/")).sort((a, b) => b.length - a.length);
  return claves.length ? TOURS[claves[0]] : null;
}

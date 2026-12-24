import type { Contacto } from "@/lib/comercial";

/** Qué contarle a un negocio según su sector: un solo ejemplo concreto y fácil de entender (el mismo criterio que el robot). */
const EJEMPLOS: { claves: RegExp; titulo: string; ejemplo: string }[] = [
  { claves: /veterin|mascota|animal/i, titulo: "Veterinaria", ejemplo: "Un asistente de WhatsApp contesta a tus clientes aunque no estés: da las citas, pregunta qué servicio necesitan (vacuna, revisión, peluquería) y recuerda las próximas visitas." },
  { claves: /cl[ií]nica|m[eé]dic|dental|dentist|fisio|psicolog|est[eé]tica|belleza|spa|bienestar|farmacia|salud|u[ñn]as|peluquer/i, titulo: "Salud y belleza", ejemplo: "Un asistente de WhatsApp atiende a los clientes a cualquier hora: da cita, pregunta qué tratamiento quieren y manda un recordatorio para que no se olviden de ir." },
  { claves: /restaur|hostel|bar\b|cafeter|aliment|comida|gastro/i, titulo: "Hostelería", ejemplo: "Un asistente de WhatsApp toma las reservas y los pedidos solo, contesta horarios y carta, y avisa al cliente de su mesa." },
  { claves: /hotel|aloja|viaje|turismo|hostal/i, titulo: "Hoteles y turismo", ejemplo: "Un asistente contesta por WhatsApp a quien pregunta por disponibilidad y precios, y deja la reserva casi hecha, también de noche y en fin de semana." },
  { claves: /taller|autom[oó]|coche|mec[aá]nic|neum[aá]t/i, titulo: "Taller", ejemplo: "Un asistente de WhatsApp da cita para el taller, pregunta qué le pasa al coche y avisa al cliente cuando ya está listo." },
  { claves: /gimnas|deporte|fitness|yoga|crossfit/i, titulo: "Gimnasio", ejemplo: "Un asistente contesta a los interesados al momento, les reserva una clase de prueba y recuerda a los socios sus clases." },
  { claves: /inmobil|vivienda|propiedad/i, titulo: "Inmobiliaria", ejemplo: "Un asistente de WhatsApp contesta a quien pregunta por un piso, le pide lo que busca y le agenda la visita." },
  { claves: /abogad|notar|consultor|asesor|gestor|arquitect|interior/i, titulo: "Servicios profesionales", ejemplo: "Un asistente atiende las primeras consultas por WhatsApp, recoge los datos de la persona y le da cita con el equipo." },
  { claves: /educa|formaci[oó]n|academia|colegio|curso/i, titulo: "Formación", ejemplo: "Un asistente contesta a familias y alumnos sobre cursos, horarios y matrículas, y apunta a los interesados." },
  { claves: /comercio|tienda|moda|calzado|mueble|hogar|florist|jard[ií]n|ropa/i, titulo: "Tienda", ejemplo: "Un asistente de WhatsApp contesta sobre productos, horarios y disponibilidad, y toma pedidos aunque la tienda esté cerrada." },
  { claves: /construc|reforma|instalac|carpinter|cerraj|limpieza|mantenim|energ/i, titulo: "Obras y servicios", ejemplo: "Un asistente recoge por WhatsApp las peticiones de presupuesto, pregunta lo básico del trabajo y te lo deja ordenado para que llames solo a quien interesa." },
  { claves: /evento|boda|fotograf|audiovisual|ocio|cultura/i, titulo: "Eventos y foto", ejemplo: "Un asistente contesta a quien pregunta por fechas y precios, y agenda una llamada o visita contigo." },
];
const GENERAL = { titulo: "General", ejemplo: "Un asistente de WhatsApp contesta a tus clientes aunque no estés, les da cita y te ahorra tiempo." };

export interface PuntosLlamada {
  tipo: string;
  queHace: string[];
  gancho: string;
  consejos: string[];
}

export function puntosLlamada(c: Pick<Contacto, "empresa" | "sector" | "ciudad" | "web" | "notas" | "ficha">): PuntosLlamada {
  const f = c.ficha || {};
  const texto = [c.sector, f.nicho, f.categoria, f.bio, c.empresa].filter(Boolean).join(" ");
  const ej = EJEMPLOS.find((e) => e.claves.test(texto)) || GENERAL;
  const queHace: string[] = [];
  if (f.bio) queHace.push(`En su Instagram dicen: «${f.bio.slice(0, 220)}»`);
  const sec = [f.categoria, f.nicho || c.sector].filter(Boolean).join(" · ");
  if (sec) queHace.push(`Sector: ${sec}`);
  if (c.ciudad || f.direccion) queHace.push(`Dónde: ${f.direccion || c.ciudad}`);
  if (c.web) queHace.push(`Web: ${c.web}${f.plataforma_web ? ` (${f.plataforma_web})` : ""}`);
  if (f.tiene_chat_o_reservas) queHace.push(`En su web tienen: ${f.tiene_chat_o_reservas}`);
  if (f.seguidores) queHace.push(`${f.seguidores.toLocaleString("es-ES")} seguidores${f.instagram ? ` · @${f.instagram}` : ""}`);
  if (f.comentario) queHace.push(`Comentó en un reel${f.reel_autor ? ` de @${f.reel_autor}` : ""}: «${f.comentario.slice(0, 160)}» (le interesa automatizar)`);
  if (!queHace.length && c.notas) queHace.push(c.notas.slice(0, 220));
  return {
    tipo: ej.titulo,
    queHace,
    gancho: ej.ejemplo,
    consejos: [
      "Preséntate en una frase y di por qué llamas (vio nuestro contenido / te llamamos de ene ocho ene Labs).",
      "Cuenta UN solo ejemplo, el de arriba, con palabras sencillas.",
      "Pregunta por su caso: cómo atienden hoy a sus clientes por WhatsApp.",
      "Cierra con un paso fácil: mandarle información por WhatsApp o agendar una videollamada corta.",
    ],
  };
}

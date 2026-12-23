// Datos 100 % INVENTADOS para las demos comerciales (vídeos y reuniones). No sale nada de la base de datos real:
// ni nombres, ni teléfonos (van con el centro tapado), ni conversaciones. Se pueden editar libremente.

export type Rol = "cliente" | "bot" | "equipo" | "nota";
export type Mensaje = { rol: Rol; texto: string; hora: string };
export type Conv = {
  id: string;
  nombre: string;
  telefono: string;
  estado: "open" | "pending" | "resolved";
  hora: string;
  noLeidos: number;
  etiquetas: string[];
  asignado: "bot" | "equipo";
  resumen: string;
  resultado?: string;
  mensajes: Mensaje[];
};
export type PasoVivo = { cliente: string; bot: string; log: string[] };
export type Respuesta = { claves: string[]; texto: string; log: string[] };
export type Kpis = {
  periodo: string;
  tiempoAntes: string;
  tiempoDespues: string;
  mensajesMes: number;
  sinHumanoPct: number;
  citasMes: number;
  citasEtiqueta: string;
  fueraHorarioPct: number;
  horasAhorradasMes: number;
};
export type Negocio = {
  clave: string;
  nombre: string;
  sector: string;
  bandeja: string;
  botNombre: string;
  logoIniciales: string;
  /** Datos del negocio ficticio que lee la IA en el chat en vivo (servicios, precios, horario). */
  ficha: string;
  convs: Conv[];
  kpis: Kpis;
  meses: { mes: string; mensajes: number; antes: number }[];
  horas: number[]; // % de mensajes por hora (0-23)
  guion: PasoVivo[];
  respuestas: Respuesta[];
  fallback: string;
  saludoVivo: string;
};

const HORAS_COMUNES = [2, 1, 1, 0, 0, 1, 2, 4, 7, 9, 8, 7, 5, 4, 5, 7, 8, 8, 7, 6, 5, 4, 3, 2];

const clinica: Negocio = {
  clave: "clinica",
  nombre: "Clínica Aura",
  sector: "Clínica estética",
  bandeja: "WhatsApp Clínica Aura",
  botNombre: "Asistente Aura",
  logoIniciales: "CA",
  ficha: "Clínica estética Aura en Madrid (Salamanca). Horario: lunes a viernes 10:00-20:00, sábados 10:00-14:00, domingos cerrado. Tratamientos: limpieza facial 60 € (60 min), peeling químico 90 €, bótox desde 190 € (valoración previa gratuita), ácido hialurónico desde 250 €, depilación láser (piernas completas 120 € por sesión), radiofrecuencia facial 85 €. Primera valoración gratuita y sin compromiso. Cancelación gratuita hasta 24 h antes. Se paga en clínica, tarjeta o efectivo.",
  kpis: { periodo: "Últimos 90 días", tiempoAntes: "4 h 10 min", tiempoDespues: "9 s", mensajesMes: 1840, sinHumanoPct: 78, citasMes: 214, citasEtiqueta: "Citas reservadas", fueraHorarioPct: 41, horasAhorradasMes: 96 },
  meses: [
    { mes: "Jul", mensajes: 1210, antes: 1210 },
    { mes: "Ago", mensajes: 1295, antes: 1130 },
    { mes: "Sep", mensajes: 1620, antes: 1240 },
    { mes: "Oct", mensajes: 1770, antes: 1180 },
    { mes: "Nov", mensajes: 1840, antes: 1210 },
  ],
  horas: HORAS_COMUNES,
  saludoVivo: "Hola, quería información sobre el láser",
  guion: [
    { cliente: "Hola, quería información sobre la depilación láser", bot: "¡Hola! 👋 Soy el asistente de Clínica Aura. La depilación láser de cuerpo completo son 6 sesiones y la primera valoración es gratuita. ¿Quieres que te reserve una?", log: ["Mensaje recibido por WhatsApp", "Intención detectada: información de tratamiento", "Consulta de la tarifa y del catálogo"] },
    { cliente: "Sí, ¿para esta semana hay algo?", bot: "Tengo hueco el jueves a las 17:30 o el viernes a las 10:00. ¿Cuál te va mejor?", log: ["Intención: pedir cita", "Consulta de la agenda de la clínica", "2 huecos libres encontrados"] },
    { cliente: "El jueves a las 17:30", bot: "Perfecto, te dejo apuntada el jueves a las 17:30 para la valoración gratuita. Te llegará un recordatorio el día antes. ¿A qué nombre la pongo?", log: ["Hueco reservado de forma provisional", "Falta el nombre del cliente"] },
    { cliente: "Marta López", bot: "Hecho, Marta ✅ Cita confirmada: jueves 17:30 en Clínica Aura. Si necesitas cambiarla, escríbeme por aquí.", log: ["Cita creada en la agenda", "Contacto guardado en el CRM", "Recordatorio programado (día antes, 18:00)", "Etiqueta añadida: cita-valoración"] },
  ],
  respuestas: [
    { claves: ["precio", "cuesta", "cuánto", "cuanto", "tarifa"], texto: "Depende del tratamiento. Por ejemplo: limpieza facial desde 49 €, láser axilas 39 € por sesión y bono de 6 sesiones de cuerpo completo desde 590 €. ¿Te cuento alguno en concreto?", log: ["Intención: precios", "Consulta de la tarifa vigente"] },
    { claves: ["horario", "abierto", "abris", "abrís", "hora"], texto: "Abrimos de lunes a viernes de 10:00 a 20:00 y los sábados de 10:00 a 14:00. ¿Quieres que te reserve una cita?", log: ["Intención: horario", "Respuesta desde la ficha del negocio"] },
    { claves: ["cita", "reserva", "reservar", "cancelar", "cambiar"], texto: "Claro. ¿Qué día te vendría bien? Tengo hueco esta semana el jueves y el viernes.", log: ["Intención: gestionar cita", "Consulta de la agenda"] },
    { claves: ["dolor", "duele", "embarazada", "alergia", "reclamación", "queja"], texto: "Esto es mejor que lo vea una persona del equipo. Le paso tu mensaje ahora y te escribirá en cuanto pueda. 🙏", log: ["Tema sensible detectado", "Conversación pasada al equipo", "Aviso enviado al responsable"] },
  ],
  fallback: "No quiero darte un dato equivocado, así que le paso tu consulta al equipo y te responderá en cuanto abra. 🙏",
  convs: [
    { id: "c1", nombre: "Marta López", telefono: "+34 612 ••• 481", estado: "open", hora: "17:42", noLeidos: 0, etiquetas: ["cita-valoración", "láser"], asignado: "bot", resumen: "Quiere información sobre depilación láser. Cita de valoración reservada para el jueves a las 17:30.", resultado: "Cita reservada", mensajes: [
      { rol: "cliente", texto: "Hola, quería información sobre la depilación láser", hora: "17:38" },
      { rol: "bot", texto: "¡Hola! 👋 Soy el asistente de Clínica Aura. La depilación láser de cuerpo completo son 6 sesiones y la primera valoración es gratuita. ¿Quieres que te reserve una?", hora: "17:38" },
      { rol: "cliente", texto: "Sí, ¿para esta semana hay algo?", hora: "17:39" },
      { rol: "bot", texto: "Tengo hueco el jueves a las 17:30 o el viernes a las 10:00. ¿Cuál te va mejor?", hora: "17:39" },
      { rol: "cliente", texto: "El jueves a las 17:30", hora: "17:41" },
      { rol: "bot", texto: "Perfecto, Marta ✅ Cita confirmada: jueves 17:30 en Clínica Aura. Te llegará un recordatorio el día antes.", hora: "17:41" },
    ] },
    { id: "c2", nombre: "Lucía Fernández", telefono: "+34 655 ••• 207", estado: "open", hora: "16:05", noLeidos: 2, etiquetas: ["precios", "facial"], asignado: "equipo", resumen: "Pregunta por un tratamiento facial con ácido hialurónico. El bot pasó la conversación al equipo por ser un tema médico.", resultado: "Pasada al equipo", mensajes: [
      { rol: "cliente", texto: "Buenas tardes, ¿hacéis ácido hialurónico en labios?", hora: "15:58" },
      { rol: "bot", texto: "¡Hola Lucía! Sí, lo hacemos. Esto lo valora siempre la doctora en una consulta previa. Le paso tu mensaje al equipo y te escribirán hoy mismo. 🙏", hora: "15:58" },
      { rol: "nota", texto: "Pasada al equipo por tema médico. Prioridad media.", hora: "15:58" },
      { rol: "cliente", texto: "Vale, gracias. Mejor por la mañana si puede ser", hora: "16:03" },
      { rol: "cliente", texto: "¿Cuánto suele costar más o menos?", hora: "16:05" },
    ] },
    { id: "c3", nombre: "Carmen Ruiz", telefono: "+34 699 ••• 330", estado: "resolved", hora: "11:20", noLeidos: 0, etiquetas: ["horario"], asignado: "bot", resumen: "Duda sobre el horario del sábado. Resuelta sin intervención humana.", resultado: "Resuelta por el bot", mensajes: [
      { rol: "cliente", texto: "¿Abrís los sábados?", hora: "11:19" },
      { rol: "bot", texto: "Sí, los sábados abrimos de 10:00 a 14:00. ¿Quieres que te reserve una cita?", hora: "11:19" },
      { rol: "cliente", texto: "No, solo era por saberlo, gracias", hora: "11:20" },
      { rol: "bot", texto: "¡A ti! Aquí estamos para lo que necesites 😊", hora: "11:20" },
    ] },
    { id: "c4", nombre: "Paula Martín", telefono: "+34 622 ••• 915", estado: "open", hora: "09:12", noLeidos: 0, etiquetas: ["cita-valoración", "fuera-de-horario"], asignado: "bot", resumen: "Escribió a las 23:48 de ayer, fuera de horario. Cita reservada para el martes a las 10:00.", resultado: "Cita reservada (fuera de horario)", mensajes: [
      { rol: "cliente", texto: "Hola, quiero pedir cita para una limpieza facial", hora: "23:48" },
      { rol: "bot", texto: "¡Hola Paula! A estas horas la clínica está cerrada, pero puedo reservarte yo. Tengo martes a las 10:00 o miércoles a las 16:30.", hora: "23:48" },
      { rol: "cliente", texto: "El martes a las 10", hora: "23:50" },
      { rol: "bot", texto: "Hecho ✅ Martes 10:00, limpieza facial. Te recordaré el día antes.", hora: "23:50" },
    ] },
    { id: "c5", nombre: "Ana Beltrán", telefono: "+34 644 ••• 062", estado: "pending", hora: "Ayer", noLeidos: 0, etiquetas: ["queja"], asignado: "equipo", resumen: "Reclamación por una sesión. El bot detectó el tono y avisó al responsable.", resultado: "Avisado el responsable", mensajes: [
      { rol: "cliente", texto: "Estoy muy disgustada, la última sesión no salió como me dijeron", hora: "19:02" },
      { rol: "bot", texto: "Siento mucho oírlo, Ana. Esto lo tiene que ver una persona del equipo. Ya le he avisado y te llamarán mañana a primera hora. 🙏", hora: "19:02" },
      { rol: "nota", texto: "Aviso enviado a la responsable de la clínica. Llamar mañana antes de las 11:00.", hora: "19:02" },
    ] },
  ],
};

const inmobiliaria: Negocio = {
  clave: "inmobiliaria",
  nombre: "Casa Norte Inmobiliaria",
  sector: "Inmobiliaria",
  bandeja: "WhatsApp Casa Norte",
  botNombre: "Asistente Casa Norte",
  logoIniciales: "CN",
  ficha: "Inmobiliaria Casa Norte en Madrid (zona centro y norte). Horario: lunes a viernes 9:30-19:00, sábados visitas con cita 10:00-14:00. Cartera de ejemplo: piso 2 hab. calle Sol, 62 m², 1.150 €/mes alquiler; ático 3 hab. en Chamberí 540.000 €; estudio en Malasaña 850 €/mes; piso 3 hab. en Tetuán 365.000 €. Comisión de venta 3 % + IVA; alquiler: un mes de honorarios. Visitas con agente, 30 min. Para ofrecer opciones necesitas saber presupuesto, zona y si es compra o alquiler.",
  kpis: { periodo: "Últimos 90 días", tiempoAntes: "6 h 30 min", tiempoDespues: "12 s", mensajesMes: 960, sinHumanoPct: 71, citasMes: 88, citasEtiqueta: "Visitas agendadas", fueraHorarioPct: 47, horasAhorradasMes: 64 },
  meses: [
    { mes: "Jul", mensajes: 610, antes: 610 },
    { mes: "Ago", mensajes: 680, antes: 590 },
    { mes: "Sep", mensajes: 820, antes: 640 },
    { mes: "Oct", mensajes: 905, antes: 620 },
    { mes: "Nov", mensajes: 960, antes: 630 },
  ],
  horas: [1, 1, 0, 0, 0, 1, 2, 3, 6, 8, 8, 7, 6, 5, 6, 7, 8, 9, 9, 8, 6, 5, 3, 2],
  saludoVivo: "Hola, vi el piso de la calle Mayor",
  guion: [
    { cliente: "Hola, vi el piso de la calle Mayor en el portal", bot: "¡Hola! 👋 Soy el asistente de Casa Norte. Te hablo del piso de calle Mayor: 3 habitaciones, 2 baños, 95 m², 245.000 €. ¿Buscas para comprar o alquilar?", log: ["Mensaje recibido por WhatsApp", "Inmueble identificado en el catálogo", "Intención: información de vivienda"] },
    { cliente: "Comprar. ¿Aún está disponible?", bot: "Sí, sigue disponible. Para ver si encaja contigo, ¿qué presupuesto manejas y cuándo te gustaría mudarte?", log: ["Disponibilidad comprobada", "Cualificación del contacto: presupuesto y plazo"] },
    { cliente: "Hasta 260.000 y en 2-3 meses", bot: "Encaja perfecto 👌 ¿Te va bien una visita el sábado a las 11:00 o el lunes a las 18:00?", log: ["Contacto cualificado: CALIENTE", "Consulta de la agenda del agente", "2 huecos de visita libres"] },
    { cliente: "El sábado a las 11", bot: "Visita confirmada ✅ Sábado 11:00, calle Mayor. Te lo paso a Elena, la agente que te acompañará, y te envío la ubicación.", log: ["Visita creada en la agenda de Elena", "Contacto guardado en el CRM como lead caliente", "Aviso enviado a la agente"] },
  ],
  respuestas: [
    { claves: ["precio", "cuesta", "cuánto", "cuanto"], texto: "El de calle Mayor está en 245.000 €. Si te cuadra el rango, te puedo reservar una visita. ¿Cuándo te viene bien?", log: ["Intención: precio", "Consulta del catálogo"] },
    { claves: ["visita", "ver", "cita", "agenda"], texto: "Claro. Tengo visitas el sábado a las 11:00 y el lunes a las 18:00. ¿Cuál prefieres?", log: ["Intención: pedir visita", "Consulta de la agenda"] },
    { claves: ["hipoteca", "financiación", "financiacion", "banco"], texto: "Trabajamos con asesores hipotecarios que te hacen un estudio sin compromiso. ¿Quieres que te pase con uno?", log: ["Intención: hipoteca", "Oferta de asesor hipotecario"] },
    { claves: ["alquiler", "alquilar"], texto: "También tenemos alquileres. ¿En qué zona y con qué presupuesto mensual?", log: ["Intención: alquiler", "Cualificación del contacto"] },
  ],
  fallback: "Mejor que te lo confirme una persona del equipo. Le paso tu consulta y te escribe hoy mismo. 🙏",
  convs: [
    { id: "c1", nombre: "Javier Ortega", telefono: "+34 633 ••• 774", estado: "open", hora: "18:10", noLeidos: 0, etiquetas: ["caliente", "visita"], asignado: "bot", resumen: "Interesado en el piso de calle Mayor. Presupuesto hasta 260.000 €, plazo 2-3 meses. Visita agendada el sábado.", resultado: "Visita agendada", mensajes: [
      { rol: "cliente", texto: "Hola, vi el piso de la calle Mayor en el portal", hora: "18:03" },
      { rol: "bot", texto: "¡Hola! 👋 Soy el asistente de Casa Norte. Es un piso de 3 habitaciones, 2 baños, 95 m², 245.000 €. ¿Buscas para comprar o alquilar?", hora: "18:03" },
      { rol: "cliente", texto: "Comprar. ¿Aún está disponible?", hora: "18:05" },
      { rol: "bot", texto: "Sí, sigue disponible. ¿Qué presupuesto manejas y cuándo te gustaría mudarte?", hora: "18:05" },
      { rol: "cliente", texto: "Hasta 260.000 y en 2-3 meses", hora: "18:08" },
      { rol: "bot", texto: "Visita confirmada ✅ Sábado 11:00, calle Mayor. Te acompañará Elena.", hora: "18:10" },
    ] },
    { id: "c2", nombre: "Sofía Navarro", telefono: "+34 611 ••• 056", estado: "open", hora: "15:30", noLeidos: 1, etiquetas: ["hipoteca"], asignado: "equipo", resumen: "Pregunta por financiación. Pasada a un asesor hipotecario.", resultado: "Pasada al equipo", mensajes: [
      { rol: "cliente", texto: "¿Me podéis ayudar con la hipoteca?", hora: "15:28" },
      { rol: "bot", texto: "Claro, trabajamos con asesores hipotecarios. Le paso tu consulta a Pablo y te escribe hoy. 🙏", hora: "15:28" },
      { rol: "nota", texto: "Pasada a Pablo (hipotecas). Primera vivienda, ingresos estables.", hora: "15:28" },
      { rol: "cliente", texto: "Perfecto, a partir de las 17h me va bien", hora: "15:30" },
    ] },
    { id: "c3", nombre: "Raúl Campos", telefono: "+34 688 ••• 123", estado: "resolved", hora: "12:44", noLeidos: 0, etiquetas: ["frío"], asignado: "bot", resumen: "Solo curioseaba precios. Resuelta sin intervención humana.", resultado: "Resuelta por el bot", mensajes: [
      { rol: "cliente", texto: "¿Cuánto cuesta el ático de Gran Vía?", hora: "12:43" },
      { rol: "bot", texto: "El ático de Gran Vía está en 389.000 €. Si quieres, te agendo una visita.", hora: "12:43" },
      { rol: "cliente", texto: "Por ahora solo miro, gracias", hora: "12:44" },
      { rol: "bot", texto: "Sin problema, aquí me tienes cuando quieras. 😊", hora: "12:44" },
    ] },
    { id: "c4", nombre: "Isabel Molina", telefono: "+34 677 ••• 489", estado: "open", hora: "08:55", noLeidos: 0, etiquetas: ["caliente", "fuera-de-horario"], asignado: "bot", resumen: "Escribió a las 00:20. Quiere alquilar en el centro. Visita pedida para el lunes.", resultado: "Visita agendada (fuera de horario)", mensajes: [
      { rol: "cliente", texto: "Busco alquiler en el centro, máximo 900 €", hora: "00:20" },
      { rol: "bot", texto: "¡Hola Isabel! Tengo 2 opciones en el centro dentro de tu presupuesto. Te las paso y, si te gustan, reservamos visita.", hora: "00:20" },
      { rol: "cliente", texto: "Me gusta la de calle Sol, ¿la puedo ver el lunes?", hora: "00:24" },
      { rol: "bot", texto: "Hecho ✅ Lunes 18:00 en calle Sol.", hora: "00:24" },
    ] },
  ],
};

const taller: Negocio = {
  clave: "taller",
  nombre: "TecnoFix Reparaciones",
  sector: "Taller de reparaciones",
  bandeja: "WhatsApp TecnoFix",
  botNombre: "Asistente TecnoFix",
  logoIniciales: "TF",
  ficha: "Taller de reparaciones TecnoFix en Madrid (Calle Alcalá). Horario: lunes a viernes 9:30-19:00, sábados 10:00-13:30. Reparamos portátiles, móviles, tablets y consolas. Revisión gratuita y sin compromiso; presupuesto cerrado antes de tocar nada. Precios orientativos: cambio de pantalla de portátil desde 89 €, batería desde 49 €, cambio de pantalla de móvil desde 59 €, limpieza y pasta térmica 39 €, recuperación de datos desde 79 €. Garantía de 6 meses en pieza y mano de obra. Recogida y entrega a domicilio en Madrid (gratis desde 80 €). Plazos habituales: 24-72 h.",
  kpis: { periodo: "Últimos 90 días", tiempoAntes: "2 h 45 min", tiempoDespues: "7 s", mensajesMes: 2350, sinHumanoPct: 84, citasMes: 312, citasEtiqueta: "Recogidas y presupuestos", fueraHorarioPct: 36, horasAhorradasMes: 128 },
  meses: [
    { mes: "Jul", mensajes: 1500, antes: 1500 },
    { mes: "Ago", mensajes: 1620, antes: 1450 },
    { mes: "Sep", mensajes: 2010, antes: 1520 },
    { mes: "Oct", mensajes: 2240, antes: 1490 },
    { mes: "Nov", mensajes: 2350, antes: 1510 },
  ],
  horas: HORAS_COMUNES,
  saludoVivo: "Hola, mi portátil no enciende",
  guion: [
    { cliente: "Hola, mi portátil no enciende", bot: "¡Hola! 👋 Soy el asistente de TecnoFix. Vamos a ver qué le pasa. ¿Qué marca y modelo es, y se enciende alguna luz al conectarlo al cargador?", log: ["Mensaje recibido por WhatsApp", "Intención: avería", "Se inicia el diagnóstico guiado"] },
    { cliente: "Es un Lenovo ThinkPad, no hace nada ni con el cargador", bot: "Gracias. Suele ser la batería, la placa o el cargador. Con una revisión te lo confirmamos, sin compromiso. ¿Te recogemos mañana o prefieres traerlo?", log: ["Datos del equipo guardados", "Posibles causas consultadas en la base de reparaciones", "Oferta de recogida o entrega"] },
    { cliente: "Que lo recojáis, por favor", bot: "Perfecto. ¿Me dices la dirección y una franja (mañana o tarde)?", log: ["Intención: recogida a domicilio", "Faltan dirección y franja"] },
    { cliente: "Calle Alcalá 120, por la mañana", bot: "Hecho ✅ Recogida mañana por la mañana en Calle Alcalá 120. Te mando el número de seguimiento y te aviso con el presupuesto en cuanto lo revisemos.", log: ["Recogida creada en la ruta de mañana", "Resguardo generado y enviado por WhatsApp", "Contacto guardado en el CRM"] },
  ],
  respuestas: [
    { claves: ["precio", "cuesta", "cuánto", "cuanto", "presupuesto"], texto: "Depende de la avería. Una revisión es gratuita y después te damos el presupuesto cerrado antes de tocar nada. ¿Qué equipo es?", log: ["Intención: precio", "Política de presupuesto sin compromiso"] },
    { claves: ["estado", "cómo va", "como va", "listo", "reparación", "reparacion"], texto: "Dime tu número de resguardo y te digo en qué estado está tu reparación.", log: ["Intención: estado de la reparación", "Se pide el número de resguardo"] },
    { claves: ["horario", "abierto", "abris", "abrís"], texto: "Abrimos de lunes a viernes de 9:30 a 19:00 y los sábados de 10:00 a 13:30. También recogemos a domicilio.", log: ["Intención: horario", "Respuesta desde la ficha del negocio"] },
    { claves: ["garantía", "garantia"], texto: "Todas las reparaciones llevan 6 meses de garantía en la pieza y la mano de obra.", log: ["Intención: garantía", "Respuesta desde las condiciones del taller"] },
  ],
  fallback: "Eso prefiero que lo vea un técnico. Le paso tu consulta y te escribe en cuanto abra. 🙏",
  convs: [
    { id: "c1", nombre: "Diego Herrera", telefono: "+34 611 ••• 902", estado: "open", hora: "19:25", noLeidos: 0, etiquetas: ["recogida", "portátil"], asignado: "bot", resumen: "ThinkPad que no enciende. Recogida programada para mañana por la mañana.", resultado: "Recogida programada", mensajes: [
      { rol: "cliente", texto: "Hola, mi portátil no enciende", hora: "19:20" },
      { rol: "bot", texto: "¡Hola! 👋 Soy el asistente de TecnoFix. ¿Qué marca y modelo es, y se enciende alguna luz al conectarlo?", hora: "19:20" },
      { rol: "cliente", texto: "Es un Lenovo ThinkPad, no hace nada ni con el cargador", hora: "19:22" },
      { rol: "bot", texto: "Gracias. Con una revisión te lo confirmamos sin compromiso. ¿Te lo recogemos mañana?", hora: "19:22" },
      { rol: "cliente", texto: "Que lo recojáis, por favor. Calle Alcalá 120, por la mañana", hora: "19:24" },
      { rol: "bot", texto: "Hecho ✅ Recogida mañana por la mañana. Te mando el resguardo por aquí.", hora: "19:25" },
    ] },
    { id: "c2", nombre: "Elena Vidal", telefono: "+34 655 ••• 318", estado: "open", hora: "17:02", noLeidos: 0, etiquetas: ["estado-reparación"], asignado: "bot", resumen: "Consulta el estado de su reparación. El bot lo comprobó y le dio el plazo.", resultado: "Resuelta por el bot", mensajes: [
      { rol: "cliente", texto: "¿Cómo va mi reparación? Resguardo 18631", hora: "17:01" },
      { rol: "bot", texto: "Tu equipo está en reparación: ya está cambiada la pantalla y falta la prueba final. Estará listo mañana por la tarde y te avisamos.", hora: "17:01" },
      { rol: "cliente", texto: "Genial, gracias", hora: "17:02" },
    ] },
    { id: "c3", nombre: "Marcos Gil", telefono: "+34 699 ••• 740", estado: "open", hora: "13:40", noLeidos: 1, etiquetas: ["presupuesto"], asignado: "equipo", resumen: "Presupuesto alto por una placa. Pasa a un técnico para negociar.", resultado: "Pasada al equipo", mensajes: [
      { rol: "cliente", texto: "El presupuesto de 280 € me parece muy caro", hora: "13:38" },
      { rol: "bot", texto: "Entiendo. Le pido a un técnico que revise si hay otra opción más económica y te escribe hoy. 🙏", hora: "13:38" },
      { rol: "nota", texto: "Revisar alternativa con placa reacondicionada. Llamar antes de las 18:00.", hora: "13:38" },
      { rol: "cliente", texto: "Vale, gracias", hora: "13:40" },
    ] },
    { id: "c4", nombre: "Nuria Soto", telefono: "+34 622 ••• 561", estado: "resolved", hora: "10:15", noLeidos: 0, etiquetas: ["horario"], asignado: "bot", resumen: "Pregunta el horario del sábado. Resuelta.", resultado: "Resuelta por el bot", mensajes: [
      { rol: "cliente", texto: "¿Abrís el sábado?", hora: "10:14" },
      { rol: "bot", texto: "Sí, los sábados de 10:00 a 13:30. También recogemos a domicilio entre semana.", hora: "10:14" },
      { rol: "cliente", texto: "Gracias, paso esta mañana", hora: "10:15" },
    ] },
  ],
};


const veterinaria: Negocio = {
  clave: "veterinaria",
  nombre: "Clínica Veterinaria Huellas",
  sector: "Veterinaria",
  bandeja: "WhatsApp Huellas",
  botNombre: "Asistente Huellas",
  logoIniciales: "VH",
  ficha: "Clínica veterinaria Huellas en Madrid (Arganzuela). Horario: lunes a viernes 9:30-20:00, sábados 10:00-14:00, domingos cerrado. Urgencias 24 h por teléfono (91 000 00 00 ficticio). Servicios: consulta general 35 €, vacuna antirrábica 28 €, vacuna polivalente (perros) 32 €, vacuna trivalente (gatos) 30 €, desparasitación 15 €, microchip 40 € (con registro), analítica básica 55 €, limpieza dental desde 90 €, peluquería canina desde 25 €. Tarjeta de vacunas digital: se avisa por WhatsApp unos días antes de cada vacuna o desparasitación y se puede pedir cita con un mensaje. Se necesita nombre del dueño, nombre y especie de la mascota y motivo.",
  kpis: { periodo: "Últimos 90 días", tiempoAntes: "3 h 20 min", tiempoDespues: "8 s", mensajesMes: 1420, sinHumanoPct: 81, citasMes: 236, citasEtiqueta: "Citas y vacunas", fueraHorarioPct: 44, horasAhorradasMes: 96 },
  meses: [
    { mes: "Jul", mensajes: 980, antes: 980 },
    { mes: "Ago", mensajes: 1050, antes: 960 },
    { mes: "Sep", mensajes: 1210, antes: 990 },
    { mes: "Oct", mensajes: 1330, antes: 1000 },
    { mes: "Nov", mensajes: 1420, antes: 1010 },
  ],
  horas: HORAS_COMUNES,
  saludoVivo: "Hola, quiero vacunar a mi perro",
  guion: [
    { cliente: "Hola, quiero vacunar a mi perro", bot: "¡Hola! 🐶 Soy el asistente de Huellas. ¿Cómo se llama tu perro y cuándo fue su última vacuna?", log: ["Mensaje recibido por WhatsApp", "Intención: pedir cita de vacunación", "Se abre su ficha de mascota"] },
    { cliente: "Se llama Toby, la última fue hace un año", bot: "Gracias. A Toby le toca la polivalente y el refuerzo de la antirrábica (60 € en total). ¿Te va bien el jueves a las 18:30?", log: ["Ficha de Toby localizada", "Calendario de vacunas consultado: toca refuerzo anual", "Hueco libre propuesto: jueves 18:30"] },
    { cliente: "Sí, el jueves perfecto", bot: "Hecho ✅ Jueves a las 18:30 para Toby. Te escribo el miércoles para recordártelo y te dejo su tarjeta de vacunas actualizada por aquí.", log: ["Cita creada en la agenda", "Recordatorio programado 24 h antes", "Tarjeta de vacunas digital actualizada"] },
  ],
  respuestas: [
    { claves: ["precio", "cuesta", "cuánto", "cuanto"], texto: "Consulta general 35 €, antirrábica 28 € y desparasitación 15 €. ¿Qué necesita tu mascota?", log: ["Intención: precio", "Tarifas consultadas"] },
    { claves: ["horario", "abierto", "abris", "abrís"], texto: "Abrimos de lunes a viernes de 9:30 a 20:00 y los sábados de 10:00 a 14:00. Urgencias 24 h por teléfono.", log: ["Intención: horario", "Respuesta desde la ficha de la clínica"] },
    { claves: ["urgencia", "urgente", "grave", "veneno"], texto: "Llámanos ahora mismo al teléfono de urgencias 24 h y ve preparando a tu mascota. Aviso al veterinario de guardia. 🚨", log: ["Intención: urgencia", "Aviso inmediato al veterinario de guardia"] },
  ],
  fallback: "Eso prefiero que lo vea un veterinario. Le paso tu consulta y te escribe en cuanto pueda. 🐾",
  convs: [
    { id: "c1", nombre: "Lucía Marín", telefono: "+34 611 ••• 120", estado: "open", hora: "18:05", noLeidos: 0, etiquetas: ["vacuna", "perro"], asignado: "bot", resumen: "Cita de vacunación para su perro Toby. Recordatorio programado.", resultado: "Cita reservada", mensajes: [
      { rol: "cliente", texto: "Hola, quiero vacunar a mi perro", hora: "18:00" },
      { rol: "bot", texto: "¡Hola! 🐶 ¿Cómo se llama tu perro y cuándo fue su última vacuna?", hora: "18:00" },
      { rol: "cliente", texto: "Toby, hace un año", hora: "18:02" },
      { rol: "bot", texto: "Le toca el refuerzo anual. ¿Te va bien el jueves a las 18:30?", hora: "18:02" },
      { rol: "cliente", texto: "Sí, perfecto", hora: "18:04" },
      { rol: "bot", texto: "Hecho ✅ Jueves 18:30. Te aviso el miércoles.", hora: "18:05" },
    ] },
    { id: "c2", nombre: "Pablo Ríos", telefono: "+34 622 ••• 774", estado: "open", hora: "11:40", noLeidos: 1, etiquetas: ["urgencia"], asignado: "equipo", resumen: "Gato que no come desde ayer. Pasado al veterinario de guardia.", resultado: "Pasada al equipo", mensajes: [
      { rol: "cliente", texto: "Mi gato no come desde ayer y está muy decaído", hora: "11:38" },
      { rol: "bot", texto: "Lo siento mucho. Aviso ahora mismo al veterinario para que te llame en unos minutos. 🙏", hora: "11:38" },
      { rol: "nota", texto: "Llamar ya. Posible cuadro digestivo, ofrecer hueco hoy.", hora: "11:38" },
    ] },
    { id: "c3", nombre: "Marta Gil", telefono: "+34 699 ••• 305", estado: "resolved", hora: "09:55", noLeidos: 0, etiquetas: ["horario"], asignado: "bot", resumen: "Pregunta el horario del sábado. Resuelta.", resultado: "Resuelta por el bot", mensajes: [
      { rol: "cliente", texto: "¿Abrís el sábado?", hora: "09:54" },
      { rol: "bot", texto: "Sí, los sábados de 10:00 a 14:00. 🐾", hora: "09:54" },
    ] },
  ],
};

export const NEGOCIOS: Negocio[] = [veterinaria, clinica, inmobiliaria, taller];
export const NEGOCIO_POR_DEFECTO = NEGOCIOS[0].clave;
export const negocioPorClave = (clave: string): Negocio => NEGOCIOS.find((n) => n.clave === clave) ?? NEGOCIOS[0];

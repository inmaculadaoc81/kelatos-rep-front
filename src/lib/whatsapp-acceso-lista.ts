/**
 * Agentes comerciales que además atienden la bandeja de WhatsApp «Automatizaciones n8n» (Conversaciones). Solo ven y contestan esa bandeja:
 * el servidor fuerza la bandeja en cada llamada y comprueba la de cada conversación (petición del usuario, 2026-12-04).
 * Archivo sin dependencias de servidor: lo usan el proxy y el menú (componente de cliente).
 */
export const WA_COMERCIALES_AUTOMATIZACIONES = ["alexanderluna@kelatos.com"];
export const WA_BANDEJA_AUTOMATIZACIONES = 3;

export const esComercialConWhatsapp = (email?: string | null) => WA_COMERCIALES_AUTOMATIZACIONES.includes(String(email || "").toLowerCase());

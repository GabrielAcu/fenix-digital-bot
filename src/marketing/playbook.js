// ==============================================================
// PLAYBOOK COMERCIAL — FÉNIX DIGITAL (@somosfenixdigital)
// ==============================================================

export const PILLARS = {
  DOLOR: {
    key: 'DOLOR',
    label: 'Dolor Comercial',
    framework: 'PAS (Problema → Agitación → Solución)',
    goal: 'Que un dueño de negocio sienta que está perdiendo clientes hoy por no tener web/catálogo.',
    badge: 'DEJÁ DE PERDER VENTAS',
    accent: '#ff5a1f',
  },
  DEMO: {
    key: 'DEMO',
    label: 'Proyecto Real en Vivo',
    framework: 'Caso real comprobable',
    goal: 'Mostrar trabajos reales funcionando que generan confianza instantánea.',
    badge: 'PROYECTO REAL EN VIVO',
    accent: '#00d4ff',
  },
  AUTORIDAD: {
    key: 'AUTORIDAD',
    label: 'Autoridad Digital',
    framework: 'Tip guardable para negocios',
    goal: 'Educar a dueños de PyMEs sobre cómo vender mejor por web y WhatsApp.',
    badge: 'CLAVE PARA VENDER',
    accent: '#00d4ff',
  },
  IA_BOTS: {
    key: 'IA_BOTS',
    label: 'Robots e Inteligencia Artificial',
    framework: 'Diferencial futurista',
    goal: 'Mostrar que Fénix Digital automatiza redes, historias y consultas con IA.',
    badge: 'AUTOMATIZACIÓN & IA',
    accent: '#facc15',
  },
  OBJECION: {
    key: 'OBJECION',
    label: 'Derribar Objeciones',
    framework: 'Precios claros + pago en 2 etapas',
    goal: 'Destrabar el miedo a que "una web sale fortuna" o "tardan meses".',
    badge: 'SIN VUELTAS NI LETRA CHICA',
    accent: '#ff8a1f',
  },
  CIERRE: {
    key: 'CIERRE',
    label: 'Cierre Directo',
    framework: 'Oferta sin fricción (Presupuesto sin cargo)',
    goal: 'Empujar mensajes al WhatsApp +54 9 11 6977-3348 o comentarios con palabra clave.',
    badge: 'PRESUPUESTO SIN CARGO',
    accent: '#ff5a1f',
  },
};

export const WEEKLY_FUNNEL = {
  1: 'DOLOR',     // Lunes
  2: 'DEMO',      // Martes
  3: 'AUTORIDAD', // Miércoles
  4: 'IA_BOTS',   // Jueves
  5: 'OBJECION',  // Viernes
  6: 'DEMO',      // Sábado
  0: 'CIERRE',    // Domingo
};

// 3 Historias diarias con propósitos distintos (10:00, 14:00, 20:30 ART)
export const STORY_SLOTS = {
  MANANA: {
    slot: 'MANANA',
    pillar: 'DOLOR',
    badge: 'BUEN DÍA · ¿TU NEGOCIO VENDE ONLINE?',
    accent: '#ff5a1f',
  },
  MEDIODIA: {
    slot: 'MEDIODIA',
    pillar: 'DEMO',
    badge: 'PROYECTO REAL · PROBÁ EL LINK',
    accent: '#00d4ff',
  },
  NOCHE: {
    slot: 'NOCHE',
    pillar: 'CIERRE',
    badge: 'PRESUPUESTO SIN CARGO HOY',
    accent: '#facc15',
  },
};

export function inferStorySlot(hour) {
  const forced = process.env.STORY_SLOT?.trim()?.toUpperCase();
  if (forced && STORY_SLOTS[forced]) return STORY_SLOTS[forced];
  if (hour < 12) return STORY_SLOTS.MANANA;
  if (hour < 17) return STORY_SLOTS.MEDIODIA;
  return STORY_SLOTS.NOCHE;
}

const HASHTAG_CLUSTERS = {
  base: ['#FenixDigital', '#SomosFenixDigital', '#DisenoWebArgentina', '#PaginasWeb', '#EmprendedoresArgentina', '#PymesArgentina', '#BuenosAires', '#ZonaSur'],
  catalogo_whatsapp: ['#CatalogoWhatsApp', '#VentasPorWhatsApp', '#TiendaOnlineArgentina'],
  web_negocio: ['#DesarrolloWeb', '#WebParaNegocios', '#MarketingDigitalArgentina'],
  bots_ia: ['#InteligenciaArtificial', '#Automatizacion', '#BotsIA'],
  sistemas_medida: ['#SistemasAMedida', '#SoftwareArgentina', '#GestionComercial'],
  educativo: ['#EducacionDigital', '#DocentesArgentina', '#ProyectosEducativos'],
};

export function buildHashtags(serviceId) {
  const niche = HASHTAG_CLUSTERS[serviceId] || HASHTAG_CLUSTERS.web_negocio;
  return [...new Set([...HASHTAG_CLUSTERS.base.slice(0, 8), ...niche])].slice(0, 11);
}

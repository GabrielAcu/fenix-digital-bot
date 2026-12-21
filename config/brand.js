// ==============================================================
// CEREBRO COMERCIAL — FÉNIX DIGITAL (@somosfenixdigital)
// ==============================================================

export const BRAND = {
  name: 'Fénix Digital',
  shortName: 'FD',
  tagline: 'Web · Sistemas · IA',
  subTagline: 'Desarrollo y Automatización',
  instagramHandle: '@somos_fenix_digital',
  instagramUrl: 'https://www.instagram.com/somos_fenix_digital/',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61597958212040',
  fbPageId: '1535194336345640',
  websiteUrl: 'https://somosfenixdigital.vercel.app',
  whatsappDisplay: '+54 9 11 6977-3348',
  whatsappNumber: '5491169773348',
  email: 'cabebedlam.10gb@gmail.com',
  location: 'Argentina · Atención a todo el país',
  colors: {
    bg: '#03050e',
    surface: '#0a122e',
    fire: '#ff5a1f',
    amber: '#f59e0b',
    gold: '#facc15',
    cyan: '#00d4ff',
    mint: '#2ee8b7',
    white: '#ffffff',
  },
  truthRules: [
    'Usá voseo argentino natural (vos, tu negocio, escribinos, consultanos).',
    'Hablá como un desarrollador/consultor directo, claro y creíble — CERO humo ni promesas mágicas.',
    'Precios transparentes: planes desde $150.000 ARS, entrega ágil (5 a 10 días) y pago en 2 etapas (50% al aprobar diseño, 50% al publicar).',
    'Mostrá casos reales que el cliente puede probar hoy mismo en somosfenixdigital.vercel.app.',
    'Cada publicación debe terminar con UN SOLO llamado a la acción claro (palabra clave o WhatsApp).',
  ],
};

// Servicios estrella de Fénix Digital + casos reales comprobables
export const SERVICES = [
  {
    id: 'catalogo_whatsapp',
    name: 'Catálogos Web con Pedidos por WhatsApp',
    shortName: 'Catálogo WhatsApp',
    priority: 10,
    keyword: 'CATALOGO',
    tags: ['catalogo', 'comercio', 'comida', 'whatsapp'],
    demoName: 'Lo de Clau / Tienda Online',
    promise: 'Dejá de contestar "precio?" 30 veces por día: el cliente elige en tu catálogo y el pedido llega armado a tu WhatsApp.',
    pains: [
      'pasás horas respondiendo precios y fotos sueltas por WhatsApp',
      'tus clientes se cansan de esperar respuesta y compran en otro lado',
      'tenés un menú o lista de precios en PDF que nadie puede leer desde el celular',
    ],
    proof: [
      'Catálogo rápido que abre perfecto desde cualquier celular',
      'Carrito directo a tu WhatsApp sin comisiones por venta',
      'Actualizable y listo en 5 a 10 días con pago en 2 etapas',
    ],
  },
  {
    id: 'web_negocio',
    name: 'Páginas Web Profesionales que Venden',
    shortName: 'Web que Vende',
    priority: 10,
    keyword: 'WEB',
    tags: ['web', 'barberia', 'oficios', 'hostel', 'fenix'],
    demoName: 'Barbería Gastón / Cool Raul / Gabriel Construcciones',
    promise: 'Una web moderna pensada para que te encuentren en Google y te escriban directo por WhatsApp.',
    pains: [
      'tu negocio depende solo del boca a boca y si te buscan en Google no aparecés',
      'tenés redes activas pero nadie entiende claro qué hacés ni cuánto sale',
      'tu competencia ya tiene página profesional y se queda con tus clientes',
    ],
    proof: [
      'Diseño 3D moderno adaptado a celular y computadora',
      'Botón directo a WhatsApp y formularios de presupuesto rápido',
      'Planes claros desde $150.000 · Pago 50% y 50%',
    ],
  },
  {
    id: 'bots_ia',
    name: 'Bots y Automatización con IA',
    shortName: 'Bots & IA',
    priority: 9,
    keyword: 'ROBOT',
    tags: ['ia', 'robot', 'fenix', 'sistema'],
    demoName: 'Automatización de Redes y Consultas con IA',
    promise: 'Automatizamos tus publicaciones, historias y respuestas para que tu negocio trabaje todos los días aunque estés ocupado.',
    pains: [
      'sabés que tenés que publicar todos los días pero nunca te da el tiempo',
      'tu Instagram pasa semanas sin actividad y deja de mostrar tu negocio',
      'perdías horas haciendo tareas repetitivas que un robot hace solo',
    ],
    proof: [
      'Robots que publican Reels e Historias automáticamente todos los días',
      'Integración oficial con Meta (Instagram + Facebook) y Gemini AI',
      'Hecho a medida de tu negocio, sin mensualidades infladas',
    ],
  },
  {
    id: 'sistemas_medida',
    name: 'Sistemas y Paneles de Gestión a Medida',
    shortName: 'Sistemas',
    priority: 8,
    keyword: 'SISTEMA',
    tags: ['sistema', 'dashboard', 'cfl', 'paneles'],
    demoName: 'Sistema de Gestión CFL 402 / Paneles1313',
    promise: 'Reemplazá planillas de Excel rotas y cuadernos por un sistema privado online con usuarios, reportes y control real.',
    pains: [
      'llevás clientes, pedidos o turnos en cuadernos o Excel que se pierden',
      'no sabés cuánto vendiste ni qué tenés pendiente hoy en un solo vistazo',
      'los sistemas enlatados te cobran en dólares por funciones que ni usás',
    ],
    proof: [
      'Panel privado con usuario y contraseña, accesible desde celular o PC',
      'Presupuestos en PDF, control de clientes, stock o alumnos a medida',
      'Desarrollo 100% adaptado a cómo trabaja tu equipo',
    ],
  },
  {
    id: 'educativo',
    name: 'Proyectos Educativos Interactivos',
    shortName: 'Educativo',
    priority: 7,
    keyword: 'AULA',
    tags: ['educativo', 'planisferio'],
    demoName: 'Planisferio Interactivo',
    promise: 'Transformamos contenidos escolares en mapas, trivias y recursos digitales interactivos para usar en clase.',
    pains: [
      'querés que tus alumnos se enganchen de verdad con un tema difícil',
      'tenés una gran idea para el aula pero no sabés programar',
      'los recursos genéricos de internet no se adaptan a tu programa',
    ],
    proof: [
      'Experiencias interactivas que corren en celular, compu o proyector',
      'Trato directo para transformar tu idea docente en herramienta real',
      'Demo real en vivo: Planisferio Interactivo en somosfenixdigital.vercel.app',
    ],
  },
];

// Rubros de clientes ideales para el Radar Diario de Prospectos
export const PROSPECT_NICHES = [
  {
    rubro: 'Barberías y Peluquerías',
    queries: ['barberia wilde', 'barberia quilmes', 'barberia avellaneda', 'barberia lanus'],
    demoRef: 'Barbería Gastón (web con turnos directos por WhatsApp)',
    pitchAngle: 'reservas de turnos directo por WhatsApp sin perder tiempo entre cortes',
  },
  {
    rubro: 'Hamburgueserías y Comida',
    queries: ['hamburgueseria quilmes', 'pizzeria avellaneda', 'rotiseria wilde', 'hamburgueseria lanus'],
    demoRef: 'catálogo interactivo con pedidos armados directo a WhatsApp',
    pitchAngle: 'recibir pedidos armados por WhatsApp sin pagar comisiones de apps',
  },
  {
    rubro: 'Construcción, Reformas y Oficios',
    queries: ['construcciones zona sur', 'electricista quilmes', 'aire acondicionado avellaneda', 'techista lanus'],
    demoRef: 'Gabriel Construcciones y Piscinas Wilde (web + presupuestador PDF + bot)',
    pitchAngle: 'mostrar obras reales, recibir consultas con fotos y diferenciarse de la competencia',
  },
  {
    rubro: 'Comercios y Tiendas Locales',
    queries: ['indumentaria quilmes', 'vivero berazategui', 'ferreteria avellaneda', 'muebleria lanus'],
    demoRef: 'Lo de Clau y Paneles1313 (catálogo web profesional)',
    pitchAngle: 'mostrar catálogo actualizado las 24 hs y dejar de mandar precios uno por uno',
  },
  {
    rubro: 'Estéticas, Gimnasios y Consultorios',
    queries: ['estetica quilmes', 'gimnasio avellaneda', 'centro estetica lanus', 'odontologia wilde'],
    demoRef: 'web profesional con servicios claros y turnos por WhatsApp',
    pitchAngle: 'generar confianza inmediata y llenar agenda de turnos desde el celular',
  },
  {
    rubro: 'Hostels, Cabañas y Turismo',
    queries: ['cabanas buenos aires', 'hostel costa atlantica', 'alquiler temporario buenos aires'],
    demoRef: 'Cool Raul Rock\'n Hostel (web moderna con reservas directas)',
    pitchAngle: 'recibir reservas directas por WhatsApp sin regalar comisiones a plataformas',
  },
];

export function getWhatsAppLink(message) {
  return `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

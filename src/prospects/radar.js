import fs from 'node:fs/promises';
import path from 'node:path';
import { BRAND } from '../../config/brand.js';
import { PATHS, getLocalDateParts, readJson, writeJson } from '../utils/storage.js';
import { generateJsonWithGemini } from '../utils/gemini.js';

// ==============================================================
// RADAR INTELIGENTE DE PROSPECTOS REALES — FÉNIX DIGITAL
// 1) Consulta negocios reales de Zona Sur / GBA en OpenStreetMap (Overpass API)
// 2) Filtra cadenas/franquicias grandes (Ender, Grido, Mostaza, etc.)
// 3) Prioriza comercios reales SIN SITIO WEB (!website) que sí tienen
//    teléfono/WhatsApp o Instagram y dirección real en el barrio.
// 4) Analiza cada negocio y arma diagnóstico + mensaje personalizado.
// ==============================================================

const PROSPECTS_HISTORY_PATH = path.join(path.dirname(PATHS.prospectsMd), 'prospects-seen.json');

// Zonas reales con bounding box [south, west, north, east]
const ZONES = [
  { name: 'Wilde y Avellaneda', bbox: '-34.725,-58.385,-34.650,-58.305' },
  { name: 'Quilmes y Bernal', bbox: '-34.765,-58.315,-34.695,-58.230' },
  { name: 'Lanús', bbox: '-34.735,-58.435,-34.675,-58.360' },
  { name: 'Berazategui', bbox: '-34.795,-58.245,-34.735,-58.170' },
];

// Cadenas/franquicias grandes a DESCARTAR automáticamente (ya tienen agencia y no leen DMs)
const BIG_CHAINS = [
  'mcdonald', 'burger king', 'mostaza', 'wendy', 'kfc', 'subway', 'starbucks', 'havanna',
  'grido', 'freddo', 'lucciano', 'faricci', 'kentucky', 'guerrin', 'fabrica de pizzas',
  'carrefour', 'coto', 'dia%', 'supermercado dia', 'jumbo', 'vea', 'disco', 'changomas',
  'farmacity', 'ypf', 'shell', 'axion', 'puma', 'banco', 'santander', 'galicia', 'bbva',
  'nacion', 'provincia', 'macro', 'western union', 'rapipago', 'pago facil', 'correo',
  'oca', 'andreani', 'movistar', 'personal', 'claro', 'megatlon', 'sportclub', 'ender',
  'la continental', 'el club de la milanesa', 'pertutti', 'cafe martinez', 'bonafide',
  'tiendas', 'fravega', 'musimundo', 'cetrogar', 'megatone', 'naldo', 'coppel', 'easy',
  'sodimac', 'pinturerias rex', 'prestigio', 'sagitario',
];

// Rubros objetivo con alto potencial de compra de Web / Catálogo WhatsApp / Turnos
const TARGET_CATEGORIES = [
  { key: 'hairdresser', label: 'Barbería / Peluquería', osm: '["shop"~"hairdresser|beauty"]', demo: 'Barbería Gastón (web con turnos directos por WhatsApp)', angle: 'turnos online por WhatsApp sin perder tiempo entre clientes' },
  { key: 'food', label: 'Gastronomía / Comida', osm: '["amenity"~"fast_food|restaurant|cafe|ice_cream"]', demo: 'Lo de Clau (catálogo interactivo con pedidos armados a WhatsApp)', angle: 'recibir pedidos armados por WhatsApp sin pagar comisiones a apps' },
  { key: 'hardware', label: 'Ferretería / Corralón / Oficios', osm: '["shop"~"hardware|doityourself|paint|furniture|garden_centre"]', demo: 'Paneles1313 y Gabriel Construcciones (catálogo y presupuestos por WhatsApp)', angle: 'mostrar productos/obras reales y recibir consultas calificadas' },
  { key: 'retail', label: 'Comercio / Tienda de Barrio', osm: '["shop"~"clothes|shoes|bakery|butcher|pet|electronics|mobile_phone|optician|florist"]', demo: 'catálogo web móvil con carrito directo a WhatsApp', angle: 'dejar de pasar precios uno por uno y vender las 24 hs' },
  { key: 'health', label: 'Estética / Gimnasio / Salud', osm: '["amenity"~"dentist|veterinary|clinic"]', demo: 'web profesional con servicios claros y turnos por WhatsApp', angle: 'generar confianza al buscarlos en Google y ordenar turnos' },
];

// Nombres genéricos sin marca propia a descartar
const GENERIC_NAMES = new Set([
  'peluqueria', 'peluquería', 'barberia', 'barbería', 'ferreteria', 'ferretería',
  'pizzeria', 'pizzería', 'hamburgueseria', 'hamburguesería', 'panaderia', 'panadería',
  'rotiseria', 'rotisería', 'veterinaria', 'gimnasio', 'kiosco', 'almacen', 'almacén',
  'carniceria', 'carnicería', 'verduleria', 'verdulería', 'vivero', 'restaurante', 'cafe', 'café',
  'muebleria', 'mueblería', 'cerrajeria', 'cerrajería', 'optica', 'óptica',
]);

const SEARCH_CITIES = ['Quilmes', 'Avellaneda', 'Lanús', 'Wilde', 'Berazategui', 'Bernal'];

const RUBRO_QUERIES = [
  { term: 'peluqueria', label: 'Peluquería / Barbería', demo: 'Barbería Gastón (web con turnos directos por WhatsApp)', angle: 'mostrar servicios y tomar turnos directo por WhatsApp' },
  { term: 'ferreteria', label: 'Ferretería / Corralón', demo: 'Paneles1313 y Gabriel Construcciones (catálogo y presupuestos por WhatsApp)', angle: 'mostrar catálogo de productos y recibir consultas calificadas' },
  { term: 'pizzeria', label: 'Pizzería / Comida', demo: 'Lo de Clau (catálogo interactivo con pedidos armados a WhatsApp)', angle: 'recibir pedidos armados por WhatsApp sin pagar comisiones de apps' },
  { term: 'veterinaria', label: 'Veterinaria / Pet Shop', demo: 'web profesional con servicios claros y turnos por WhatsApp', angle: 'aparecer primero en Google del barrio y ordenar turnos' },
  { term: 'gimnasio', label: 'Gimnasio / Fitness', demo: 'web moderna con horarios, planes e inscripción por WhatsApp', angle: 'atraer socios nuevos del barrio y mostrar horarios sin repetir info' },
  { term: 'panaderia', label: 'Panadería / Confitería', demo: 'catálogo web móvil con pedidos de tortas/catering a WhatsApp', angle: 'recibir encargos de tortas y mesas dulces directo por WhatsApp' },
  { term: 'optica', label: 'Óptica / Salud', demo: 'web profesional con catálogo de armazones y turnos por WhatsApp', angle: 'generar confianza al buscarlos en Google y agendar consultas' },
  { term: 'muebleria', label: 'Mueblería / Hogar', demo: 'Paneles1313 (catálogo web profesional con consultas a WhatsApp)', angle: 'mostrar modelos y medidas reales para cerrar ventas por WhatsApp' },
  { term: 'vivero', label: 'Vivero / Jardinería', demo: 'catálogo web móvil con carrito directo a WhatsApp', angle: 'mostrar plantas y precios actualizados las 24 hs' },
  { term: 'barberia', label: 'Barbería', demo: 'Barbería Gastón (web con turnos directos por WhatsApp)', angle: 'sacar turnos directo por WhatsApp sin perder tiempo entre cortes' },
];

function isGenericOrChain(name = '') {
  const norm = name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (norm.length < 4) return true;
  if (norm.includes('municipal')) return true;
  if (GENERIC_NAMES.has(norm) || GENERIC_NAMES.has(name.trim().toLowerCase())) return true;
  return BIG_CHAINS.some((c) => norm.includes(c));
}

async function queryNominatim(term, city) {
  const q = `${term} ${city}`;
  // Acotamos estrictamente al polígono de Zona Sur GBA (Avellaneda, Wilde, Lanús, Quilmes, Bernal, Berazategui)
  const viewbox = '-58.48,-34.63,-58.14,-34.82';
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&extratags=1&addressdetails=1&viewbox=${viewbox}&bounded=1&limit=15`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': `fenix-digital-bot/1.0 (${BRAND.email})`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function scoreNominatimPlace(item, rubroInfo, fallbackCity, seenSet) {
  const name = (item.name || '').trim();
  if (!name || isGenericOrChain(name)) return null;

  const extra = item.extratags || {};
  const addr = item.address || {};
  const website = extra.website || extra['contact:website'] || extra.url || '';
  const hasRealWeb = Boolean(website && !/instagram\.com|facebook\.com|wa\.me|linktr\.ee/i.test(website));
  if (hasRealWeb) return null;

  const phone = extra.phone || extra['contact:phone'] || extra['contact:whatsapp'] || '';
  const ig = extra['contact:instagram'] || (/instagram\.com/i.test(website) ? website : '');
  const fb = extra['contact:facebook'] || (/facebook\.com/i.test(website) ? website : '');
  const street = [addr.road, addr.house_number].filter(Boolean).join(' ');
  const city = addr.suburb || addr.city || addr.town || fallbackCity;
  const waNumber = normalizePhoneToArWhatsApp(phone);

  let score = 50; // negocio real de barrio, sin web propia y no es cadena
  if (waNumber) score += 26;
  else if (phone) score += 14;
  if (ig) score += 16;
  if (street) score += 8;
  if (seenSet.has(name.toLowerCase())) score -= 45;

  const reasons = ['Sin sitio web propio', 'Comercio local real (no cadena)'];
  if (waNumber) reasons.push('Tiene WhatsApp directo');
  else if (phone) reasons.push('Tiene teléfono publicado');
  if (ig) reasons.push('Solo tiene Instagram');

  return {
    name,
    category: rubroInfo.label,
    demo: rubroInfo.demo,
    angle: rubroInfo.angle,
    zone: city,
    address: street || city,
    phone: phone || null,
    waNumber,
    instagram: ig || null,
    score,
    diagnosis: reasons.join(' · '),
    igLookupUrl: ig && ig.startsWith('http')
      ? ig
      : ig
        ? `https://www.instagram.com/${ig.replace(/^@/, '')}/`
        : `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com "${name}" "${city}"`)}`,
    mapsUrl: item.lat && item.lon
      ? `https://www.google.com/maps/search/?api=1&query=${item.lat},${item.lon}`
      : `https://www.google.com/maps/search/${encodeURIComponent(`${name} ${city}`)}`,
  };
}

async function buildPersonalizedMessages(prospects) {
  const prompt = `
Sos un vendedor consultivo B2B en Argentina para **${BRAND.name}** (${BRAND.websiteUrl}).
NO vendemos con spam: mandamos mensajes cortos, humanos y personalizados a negocios chicos de barrio que **NO tienen página web**.

Para cada negocio de esta lista, redactá un mensaje corto (2 a 3 líneas máximo, voseo argentino natural, mencionando el NOMBRE del negocio y su BARRIO, explicando brevemente qué podríamos armarle según su rubro y ofreciendo pasarle el link de demo sin compromiso):

${JSON.stringify(prospects.map((p, i) => ({ idx: i, name: p.name, category: p.category, zone: p.zone, diagnosis: p.diagnosis, demo: p.demo })))}

Devolvé ÚNICAMENTE JSON válido:
{ "messages": [ { "idx": 0, "message": "..." } ] }
`.trim();

  const ai = await generateJsonWithGemini(prompt);
  const byIdx = new Map((ai?.messages || []).map((m) => [m.idx, m.message]));

  return prospects.map((p, idx) => {
    const fallback = `¡Hola gente de ${p.name}! Vi su local en ${p.zone} y noté que todavía no tienen página web propia. Hace poco armé ${p.demo} pensado para ${p.angle}. Si les sirve les paso el ejemplo (${BRAND.websiteUrl}) sin compromiso para que lo chusmeen.`;
    const message = byIdx.get(idx) || fallback;
    const waDirectUrl = p.waNumber
      ? `https://wa.me/${p.waNumber}?text=${encodeURIComponent(message)}`
      : null;
    return { ...p, message, waDirectUrl };
  });
}

function normalizePhoneToArWhatsApp(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (digits.startsWith('54911') && digits.length >= 13) return digits.slice(0, 13);
  if (digits.startsWith('5411') && digits.length >= 12) return `549${digits.slice(2, 12)}`;
  if (digits.startsWith('11') && digits.length === 10) return `549${digits}`;
  if (digits.startsWith('15') && digits.length === 10) return `54911${digits.slice(2)}`;
  if (digits.startsWith('011') && digits.length === 11) return `549${digits.slice(1)}`;
  return null;
}

export async function generateDailyProspects() {
  const timeZone = process.env.TIMEZONE || 'America/Argentina/Buenos_Aires';
  const dateParts = getLocalDateParts(timeZone);

  const seenData = await readJson(PROSPECTS_HISTORY_PATH, { seen: [] });
  const seenSet = new Set((seenData.seen || []).map((s) => s.toLowerCase()));

  // Rotamos 3 ciudades y 6 rubros cada día (respetando 1.1s entre llamadas a Nominatim)
  const city1 = SEARCH_CITIES[dateParts.day % SEARCH_CITIES.length];
  const city2 = SEARCH_CITIES[(dateParts.day + 1) % SEARCH_CITIES.length];
  const city3 = SEARCH_CITIES[(dateParts.day + 2) % SEARCH_CITIES.length];
  const citiesToday = [city1, city2, city3];
  const rubrosToday = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => RUBRO_QUERIES[(dateParts.day + k) % RUBRO_QUERIES.length]);

  console.log(`[prospects] Escaneando comercios reales SIN WEB en ${citiesToday.join(', ')}...`);
  const uniqueByName = new Map();
  let totalScanned = 0;

  for (const [idx, rubro] of rubrosToday.entries()) {
    if (uniqueByName.size >= 16) break;
    const city = citiesToday[idx % citiesToday.length];
    const items = await queryNominatim(rubro.term, city);
    totalScanned += items.length;
    for (const item of items) {
      const p = scoreNominatimPlace(item, rubro, city, seenSet);
      if (!p) continue;
      const key = p.name.toLowerCase();
      if (!uniqueByName.has(key) || uniqueByName.get(key).score < p.score) {
        uniqueByName.set(key, p);
      }
    }
    await new Promise((r) => setTimeout(r, 1100));
  }

  const ranked = [...uniqueByName.values()].sort((a, b) => b.score - a.score);
  const top10 = await buildPersonalizedMessages(ranked.slice(0, 10));

  const updatedSeen = [...new Set([...(seenData.seen || []), ...top10.map((p) => p.name)])].slice(-200);
  await writeJson(PROSPECTS_HISTORY_PATH, { updatedAt: new Date().toISOString(), seen: updatedSeen });

  const lines = [
    `# Radar Inteligente de Prospectos — Fénix Digital (${dateParts.weekdayName} ${dateParts.isoDate})`,
    '',
    `> **Filtro aplicado hoy:** negocios chicos/medianos reales en **${city1}** y **${city2}** que **NO tienen página web propia** (se descartaron automáticamente cadenas grandes como Ender/Mostaza/Grido, nombres genéricos y locales que ya tienen web).`,
    `> **Total escaneados:** ${totalScanned} locales · **Calificados sin web:** ${ranked.length} · **Top ${top10.length} seleccionados hoy**`,
    '',
    '## Top 10 negocios reales para contactar HOY',
    '',
    '| # | Negocio | Rubro | Zona / Dirección | Score | Por qué es oportunidad | Contacto directo |',
    '|---|---|---|---|---|---|---|',
    ...top10.map((p, i) => {
      const contactLinks = [
        p.waDirectUrl ? `[📲 Enviar WhatsApp](${p.waDirectUrl})` : null,
        `[📸 Buscar IG](${p.igLookupUrl})`,
        `[📍 Maps](${p.mapsUrl})`,
      ].filter(Boolean).join(' · ');
      return `| ${i + 1} | **${p.name}** | ${p.category} | ${p.address} (${p.zone}) | **${p.score}/100** | ${p.diagnosis} | ${contactLinks} |`;
    }),
    '',
    '---',
    '',
    '## Mensajes personalizados listos (1 por negocio)',
    '',
    ...top10.flatMap((p, i) => [
      `### ${i + 1}. ${p.name} — ${p.category} (${p.zone})`,
      `- **Diagnóstico:** ${p.diagnosis}`,
      `- **Acción rápida:** ${p.waDirectUrl ? `[Abrir WhatsApp ya redactado](${p.waDirectUrl}) · ` : ''}[Ver en IG](${p.igLookupUrl}) · [Ver en Maps](${p.mapsUrl})`,
      '```text',
      p.message,
      '```',
      '',
    ]),
    `_Generado por fenix-digital-bot el ${new Date().toLocaleString('es-AR', { timeZone })}._`,
  ];

  await fs.mkdir(path.dirname(PATHS.prospectsMd), { recursive: true });
  await fs.writeFile(PATHS.prospectsMd, `${lines.join('\n')}\n`, 'utf8');
  console.log(`[prospects] Top ${top10.length} negocios reales SIN WEB guardados en ${PATHS.prospectsMd}`);
  return PATHS.prospectsMd;
}

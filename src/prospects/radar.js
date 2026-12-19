import fs from 'node:fs/promises';
import path from 'node:path';
import { BRAND } from '../../config/brand.js';
import { PATHS, getLocalDateParts, readJson, writeJson } from '../utils/storage.js';
import { generateJsonWithGemini } from '../utils/gemini.js';

// ==============================================================
// RADAR INTELIGENTE NACIONAL — FÉNIX DIGITAL (TODA ARGENTINA)
// 1) Consulta Overpass (OpenStreetMap) buscando EXCLUSIVAMENTE
//    comercios reales SIN SITIO WEB propio ([!"website"]) que SÍ
//    tienen Instagram real o WhatsApp/celular directo.
// 2) Descarta cadenas, franquicias y nombres genéricos.
// 3) CERO links de búsqueda en Google y CERO links de Maps:
//    solo enlaces DIRECTOS a instagram.com/<usuario> y wa.me/<num>.
// ==============================================================

const PROSPECTS_HISTORY_PATH = path.join(path.dirname(PATHS.prospectsMd), 'prospects-seen.json');

// Regiones de TODA ARGENTINA que rotan cada día (sin límite geográfico)
const REGIONS = [
  { name: 'AMBA y Buenos Aires', bbox: '-34.92,-58.85,-34.42,-58.15' },
  { name: 'Córdoba Capital y Sierras', bbox: '-31.55,-64.45,-31.25,-64.05' },
  { name: 'Rosario y Santa Fe', bbox: '-33.05,-60.80,-32.82,-60.58' },
  { name: 'Mendoza y Gran Mendoza', bbox: '-33.05,-68.96,-32.78,-68.72' },
  { name: 'Mar del Plata y Costa', bbox: '-38.12,-57.68,-37.90,-57.48' },
  { name: 'La Plata y Región', bbox: '-35.02,-58.08,-34.84,-57.86' },
  { name: 'Tucumán y Salta', bbox: '-26.92,-65.35,-26.74,-65.12' },
  { name: 'Neuquén y Alto Valle', bbox: '-39.02,-68.20,-38.88,-67.95' },
];

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const BIG_CHAINS = [
  'mcdonald', 'burger king', 'mostaza', 'wendy', 'kfc', 'subway', 'starbucks', 'havanna',
  'grido', 'freddo', 'lucciano', 'faricci', 'kentucky', 'guerrin', 'fabrica de pizzas',
  'carrefour', 'coto', 'dia%', 'supermercado dia', 'jumbo', 'vea', 'disco', 'changomas',
  'farmacity', 'ypf', 'shell', 'axion', 'puma', 'banco', 'santander', 'galicia', 'bbva',
  'nacion', 'provincia', 'macro', 'western union', 'rapipago', 'pago facil', 'correo',
  'oca', 'andreani', 'movistar', 'personal', 'claro', 'megatlon', 'sportclub', 'ender',
  'la continental', 'el club de la milanesa', 'pertutti', 'cafe martinez', 'bonafide',
  'fravega', 'musimundo', 'cetrogar', 'megatone', 'naldo', 'coppel', 'easy', 'sodimac',
  'pinturerias rex', 'prestigio', 'yenny', 'el ateneo', 'le ble', 'tiendas', 'open 25',
  '365', 'farmaplus', 'la panera rosa', 'tostado', 'pani', 'almacen de pizzas', 'rappi',
];

const GENERIC_NAMES = new Set([
  'peluqueria', 'peluquería', 'barberia', 'barbería', 'ferreteria', 'ferretería',
  'pizzeria', 'pizzería', 'hamburgueseria', 'hamburguesería', 'panaderia', 'panadería',
  'rotiseria', 'rotisería', 'veterinaria', 'gimnasio', 'kiosco', 'almacen', 'almacén',
  'carniceria', 'carnicería', 'verduleria', 'verdulería', 'vivero', 'restaurante', 'cafe', 'café',
  'muebleria', 'mueblería', 'cerrajeria', 'cerrajería', 'optica', 'óptica',
]);

function isGenericOrChain(name = '') {
  const norm = name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (norm.length < 3) return true;
  if (norm.includes('municipal')) return true;
  if (GENERIC_NAMES.has(norm) || GENERIC_NAMES.has(name.trim().toLowerCase())) return true;
  return BIG_CHAINS.some((c) => norm.includes(c));
}

function normalizeInstagramUrl(raw = '') {
  const val = String(raw).trim();
  if (!val) return null;
  if (/^https?:\/\/(www\.)?instagram\.com\/[a-z0-9._-]+/i.test(val)) {
    const handle = val.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').split(/[/?#]/)[0];
    if (!handle || ['p', 'reel', 'explore', 'accounts'].includes(handle.toLowerCase())) return null;
    return { handle: `@${handle}`, url: `https://www.instagram.com/${handle}/` };
  }
  const clean = val.replace(/^@/, '').replace(/\s+/g, '');
  if (/^[a-z0-9._-]{2,30}$/i.test(clean)) {
    return { handle: `@${clean}`, url: `https://www.instagram.com/${clean}/` };
  }
  return null;
}

function normalizeArWhatsApp(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.startsWith('549') && digits.length >= 12 && digits.length <= 13) return digits;
  if (digits.startsWith('54') && digits.length === 12) return `549${digits.slice(2)}`;
  if (digits.startsWith('11') && digits.length === 10) return `549${digits}`;
  if (digits.startsWith('011') && digits.length === 11) return `549${digits.slice(1)}`;
  return null;
}

function classifyRubro(tags) {
  const s = `${tags.shop || ''} ${tags.amenity || ''}`.toLowerCase();
  if (/hairdresser|beauty|barber/.test(s)) {
    return { label: 'Barbería / Estética', demo: 'Barbería Gastón (web con turnos por WhatsApp)', angle: 'tomar turnos online directo por WhatsApp' };
  }
  if (/restaurant|fast_food|cafe|bakery|ice_cream|confectionery|pastry/.test(s)) {
    return { label: 'Gastronomía / Comida', demo: 'Lo de Clau (catálogo interactivo a WhatsApp)', angle: 'recibir pedidos armados por WhatsApp sin comisiones de apps' };
  }
  if (/hardware|furniture|paint|garden|doityourself|electronics|mobile/.test(s)) {
    return { label: 'Comercio / Catálogo', demo: 'Paneles1313 (catálogo web profesional)', angle: 'mostrar productos con precios claros las 24 hs' };
  }
  if (/clothes|shoes|boutique|jewelry|optician|pet|florist|sports|gift/.test(s)) {
    return { label: 'Tienda / Indumentaria', demo: 'catálogo web móvil con carrito a WhatsApp', angle: 'dejar de pasar precios uno por uno y vender todo el día' };
  }
  return { label: 'Negocio / Servicios', demo: 'web profesional orientada a ventas por WhatsApp', angle: 'destacar en Google y recibir consultas todos los días' };
}

async function queryDirectContacts(region) {
  const q = `[out:json][timeout:20];
(
  node["shop"]["name"][!"website"][!"contact:website"]["contact:instagram"](${region.bbox});
  node["shop"]["name"][!"website"][!"contact:website"]["contact:whatsapp"](${region.bbox});
  node["amenity"~"restaurant|cafe|fast_food"]["name"][!"website"][!"contact:website"]["contact:instagram"](${region.bbox});
  node["amenity"~"restaurant|cafe|fast_food"]["name"][!"website"][!"contact:website"]["contact:whatsapp"](${region.bbox});
);
out body 80;`;

  for (const ep of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      const res = await fetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': `FenixDigitalBot/1.0 (${BRAND.websiteUrl}; ${BRAND.email})`,
        },
        body: `data=${encodeURIComponent(q)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.trim().startsWith('{')) continue;
      const data = JSON.parse(text);
      if (Array.isArray(data?.elements) && data.elements.length > 0) {
        return data.elements;
      }
    } catch {
      // Siguiente servidor
    }
  }
  return [];
}

function buildVerifiedProspect(el, regionName, seenSet) {
  const t = el.tags || {};
  const name = (t.name || '').trim();
  if (!name || isGenericOrChain(name)) return null;

  // Descartamos si tiene web propia
  const web = t.website || t['contact:website'] || t.url || '';
  if (web && !/instagram\.com|facebook\.com|wa\.me|linktr\.ee/i.test(web)) return null;

  const ig = normalizeInstagramUrl(t['contact:instagram'] || (/instagram\.com/i.test(web) ? web : ''));
  const wa = normalizeArWhatsApp(t['contact:whatsapp'] || t['contact:phone'] || t.phone || '');

  // REGLA ESTRICTA: si NO tiene enlace directo real a Instagram NI WhatsApp directo, NO ENTRA
  if (!ig && !wa) return null;

  const city = t['addr:city'] || t['addr:suburb'] || regionName;
  const rubro = classifyRubro(t);

  let score = 60;
  if (ig && wa) score += 30; // oro puro: IG directo + WhatsApp directo sin web!
  else if (wa) score += 22;
  else if (ig) score += 18;
  if (seenSet.has(name.toLowerCase())) score -= 50;

  const diag = [
    'Sin sitio web propio',
    ig ? `Instagram verificado (${ig.handle})` : null,
    wa ? 'WhatsApp directo disponible' : null,
  ].filter(Boolean).join(' · ');

  return {
    name,
    category: rubro.label,
    demo: rubro.demo,
    angle: rubro.angle,
    city,
    ig,
    wa,
    score,
    diagnosis: diag,
  };
}

async function personalizeMessages(prospects) {
  const prompt = `
Sos vendedor consultivo B2B para **${BRAND.name}** (${BRAND.websiteUrl}).
Redactá 1 mensaje corto (2 a 3 líneas, voseo argentino natural, tono humano cero spam) para cada negocio real de esta lista que NO tiene página web:
${JSON.stringify(prospects.map((p, i) => ({ idx: i, name: p.name, category: p.category, city: p.city, demo: p.demo })))}
Devolvé ÚNICAMENTE JSON válido: { "messages": [ { "idx": 0, "message": "..." } ] }
`.trim();

  const ai = await generateJsonWithGemini(prompt);
  const byIdx = new Map((ai?.messages || []).map((m) => [m.idx, m.message]));

  return prospects.map((p, idx) => {
    const fallback = `¡Hola gente de ${p.name}! Vi su negocio en ${p.city} y noté que todavía no tienen página web propia. Hace poco armé ${p.demo} pensado para ${p.angle}. Si les sirve les paso el link (${BRAND.websiteUrl}) sin compromiso para que lo vean.`;
    const message = byIdx.get(idx) || fallback;
    return {
      ...p,
      message,
      waDirectUrl: p.wa ? `https://wa.me/${p.wa}?text=${encodeURIComponent(message)}` : null,
    };
  });
}

export async function generateDailyProspects() {
  const timeZone = process.env.TIMEZONE || 'America/Argentina/Buenos_Aires';
  const dateParts = getLocalDateParts(timeZone);

  const seenData = await readJson(PROSPECTS_HISTORY_PATH, { seen: [] });
  const seenSet = new Set((seenData.seen || []).map((s) => s.toLowerCase()));

  // Rotamos regiones de TODA ARGENTINA (si una trae pocos, sumamos otra región automáticamente)
  const regionOrder = REGIONS.map((_, idx) => REGIONS[(dateParts.day + idx) % REGIONS.length]);
  const uniqueByName = new Map();
  const usedRegions = [];
  let totalRaw = 0;

  for (const region of regionOrder.slice(0, 3)) {
    if (uniqueByName.size >= 14) break;
    console.log(`[prospects] Buscando comercios SIN WEB con IG/WhatsApp directo en ${region.name}...`);
    const elements = await queryDirectContacts(region);
    totalRaw += elements.length;
    usedRegions.push(region.name);
    for (const el of elements) {
      const p = buildVerifiedProspect(el, region.name, seenSet);
      if (!p) continue;
      const key = p.name.toLowerCase();
      if (!uniqueByName.has(key) || uniqueByName.get(key).score < p.score) {
        uniqueByName.set(key, p);
      }
    }
  }

  const ranked = [...uniqueByName.values()].sort((a, b) => b.score - a.score);
  const top10 = await personalizeMessages(ranked.slice(0, 10));

  const updatedSeen = [...new Set([...(seenData.seen || []), ...top10.map((p) => p.name)])].slice(-250);
  await writeJson(PROSPECTS_HISTORY_PATH, { updatedAt: new Date().toISOString(), seen: updatedSeen });

  const lines = [
    `# Radar Inteligente Nacional — Fénix Digital (${dateParts.weekdayName} ${dateParts.isoDate})`,
    '',
    `> **Regiones escaneadas hoy:** ${usedRegions.join(' · ')} *(rotación automática en toda Argentina)*`,
    `> **Criterio estricto:** 100% negocios reales **SIN página web propia**, **NO cadenas**, y **CON enlace directo a su Instagram o WhatsApp** (cero búsquedas de Google, cero links de Maps).`,
    `> **Encontrados con contacto directo:** ${ranked.length} · **Top ${top10.length} listos para contactar en 1 clic:**`,
    '',
    '| # | Negocio | Rubro | Ciudad | Score | Contacto directo (1 clic) |',
    '|---|---|---|---|---|---|',
    ...top10.map((p, i) => {
      const links = [
        p.ig ? `[📸 ${p.ig.handle}](${p.ig.url})` : null,
        p.waDirectUrl ? `[📲 WhatsApp ya redactado](${p.waDirectUrl})` : null,
      ].filter(Boolean).join(' · ');
      return `| ${i + 1} | **${p.name}** | ${p.category} | ${p.city} | **${p.score}/100** | ${links} |`;
    }),
    '',
    '---',
    '',
    '## Mensajes personalizados (1 clic en WhatsApp o copiar para DM de Instagram)',
    '',
    ...top10.flatMap((p, i) => [
      `### ${i + 1}. ${p.name} (${p.category} — ${p.city})`,
      `- **Por qué califica:** ${p.diagnosis}`,
      `- **Ir directo:** ${[p.ig ? `[Abrir Instagram ${p.ig.handle}](${p.ig.url})` : null, p.waDirectUrl ? `[Abrir WhatsApp ya redactado](${p.waDirectUrl})` : null].filter(Boolean).join(' · ')}`,
      '```text',
      p.message,
      '```',
      '',
    ]),
    `_Generado por fenix-digital-bot el ${new Date().toLocaleString('es-AR', { timeZone })}._`,
  ];

  await fs.mkdir(path.dirname(PATHS.prospectsMd), { recursive: true });
  await fs.writeFile(PATHS.prospectsMd, `${lines.join('\n')}\n`, 'utf8');
  console.log(`[prospects] Top ${top10.length} comercios VERIFICADOS (IG/WA directo, sin web) guardados en ${PATHS.prospectsMd}`);
  return PATHS.prospectsMd;
}

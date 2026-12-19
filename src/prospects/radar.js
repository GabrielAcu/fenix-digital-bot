import fs from 'node:fs/promises';
import path from 'node:path';
import { BRAND, PROSPECT_NICHES } from '../../config/brand.js';
import { PATHS, getLocalDateParts } from '../utils/storage.js';
import { generateJsonWithGemini } from '../utils/gemini.js';

// ==============================================================
// RADAR DIARIO DE PROSPECTOS (100% SEGURO, CERO RIESGO DE BANEO)
// Busca negocios reales por rubro/zona usando búsquedas públicas
// y arma cada día tu lista de 10 cuentas para seguir + DM listo.
// ==============================================================

async function fetchGoogleSuggestions(query) {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=ar&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.[1]) ? data[1].slice(0, 4) : [];
  } catch {
    return [];
  }
}

export async function generateDailyProspects() {
  const timeZone = process.env.TIMEZONE || 'America/Argentina/Buenos_Aires';
  const dateParts = getLocalDateParts(timeZone);

  // Rotamos 2 rubros por día según el día del mes para variar todos los días
  const idx1 = dateParts.day % PROSPECT_NICHES.length;
  const idx2 = (dateParts.day + 2) % PROSPECT_NICHES.length;
  const nichesToday = [PROSPECT_NICHES[idx1], PROSPECT_NICHES[idx2]];

  const targets = [];
  for (const niche of nichesToday) {
    for (const q of niche.queries.slice(0, 3)) {
      const suggestions = await fetchGoogleSuggestions(q);
      const searchLabel = suggestions[0] || q;
      const igSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com "${q}"`)}`;
      const mapsSearchUrl = `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
      targets.push({
        rubro: niche.rubro,
        query: q,
        trendHint: searchLabel,
        demoRef: niche.demoRef,
        pitchAngle: niche.pitchAngle,
        igSearchUrl,
        mapsSearchUrl,
      });
    }
  }

  // Opcional: Gemini redacta 3 guiones frescos del día para copiar y pegar por DM
  let scripts = null;
  const ai = await generateJsonWithGemini(`
Sos experto en ventas B2B por Instagram DM para **${BRAND.name}** (${BRAND.websiteUrl}).
Hoy vamos a contactar negocios reales de estos 2 rubros en Argentina:
1. ${nichesToday[0].rubro} (demo real: ${nichesToday[0].demoRef})
2. ${nichesToday[1].rubro} (demo real: ${nichesToday[1].demoRef})

Redactá 2 mensajes de DM súper cortos (máximo 3 líneas, voseo argentino, cero spam, tono humano y cercano) que NO parezcan robot y abran conversación ofreciendo mostrarles la demo sin compromiso.
Devolvé JSON válido: { "dm1": "...", "dm2": "..." }
  `.trim());

  if (ai?.dm1 && ai?.dm2) {
    scripts = [ai.dm1, ai.dm2];
  } else {
    scripts = nichesToday.map(
      (n) =>
        `¡Hola! Vi tu cuenta y está muy bueno el laburo que hacen. Te escribo cortito porque hace poco armé ${n.demoRef} pensado para ${n.pitchAngle}. Si te sirve te paso el link (${BRAND.websiteUrl}) para que lo chusmees sin compromiso.`
    );
  }

  const lines = [
    `# Radar Diario de Prospectos — Fénix Digital (${dateParts.weekdayName} ${dateParts.isoDate})`,
    '',
    '> **Rutina de 10 minutos (100% segura, sin riesgo de bloqueo en Instagram):**',
    '> 1. Abrí 2 o 3 links de búsqueda de abajo y elegí **10 negocios reales** que NO tengan web (o tengan link roto).',
    '> 2. Seguilos desde `@somosfenixdigital`, dejá **1 comentario buena onda** en su último post y mandales el DM corto de abajo.',
    '',
    '## Rubros foco de hoy',
    `- **Rubro 1:** ${nichesToday[0].rubro} *(tu caso real: ${nichesToday[0].demoRef})*`,
    `- **Rubro 2:** ${nichesToday[1].rubro} *(tu caso real: ${nichesToday[1].demoRef})*`,
    '',
    '## Guiones de DM listos para copiar y pegar',
    '',
    `### Para ${nichesToday[0].rubro}:`,
    '```text',
    scripts[0],
    '```',
    '',
    `### Para ${nichesToday[1].rubro}:`,
    '```text',
    scripts[1],
    '```',
    '',
    '## Buscadores directos de cuentas reales para hoy',
    '',
    '| Rubro | Búsqueda | Cuentas de Instagram | Google Maps (sin web) |',
    '|---|---|---|---|',
    ...targets.map(
      (t) => `| ${t.rubro} | \`${t.query}\` | [Buscar en IG](${t.igSearchUrl}) | [Ver en Maps](${t.mapsSearchUrl}) |`
    ),
    '',
    `_Generado automáticamente por fenix-digital-bot el ${new Date().toLocaleString('es-AR', { timeZone })}._`,
  ];

  await fs.mkdir(path.dirname(PATHS.prospectsMd), { recursive: true });
  await fs.writeFile(PATHS.prospectsMd, `${lines.join('\n')}\n`, 'utf8');
  console.log(`[prospects] Radar diario guardado en: ${PATHS.prospectsMd}`);
  return PATHS.prospectsMd;
}

import { BRAND, SERVICES, getWhatsAppLink } from '../../config/brand.js';
import { PILLARS, WEEKLY_FUNNEL, buildHashtags } from './playbook.js';
import { selectMediaForBrief } from '../media/library.js';
import { generateJsonWithGemini } from '../utils/gemini.js';

function pickService({ pillarKey, history, insights }) {
  const recent = (history?.posts || []).slice(-4).map((p) => p.serviceId);
  const scores = insights?.serviceScores || {};
  const affinity = {
    DOLOR: ['catalogo_whatsapp', 'web_negocio', 'sistemas_medida'],
    DEMO: ['web_negocio', 'catalogo_whatsapp', 'sistemas_medida', 'educativo'],
    AUTORIDAD: ['web_negocio', 'catalogo_whatsapp', 'bots_ia'],
    IA_BOTS: ['bots_ia', 'sistemas_medida'],
    OBJECION: ['web_negocio', 'catalogo_whatsapp'],
    CIERRE: ['web_negocio', 'catalogo_whatsapp', 'bots_ia'],
  };
  const preferred = new Set(affinity[pillarKey] || []);

  const ranked = SERVICES.map((svc) => {
    const score = svc.priority
      + (preferred.has(svc.id) ? 7 : 0)
      + Number(scores[svc.id] || 0) * 0.4
      - recent.filter((r) => r === svc.id).length * 8
      + Math.random() * 1.5;
    return { svc, score };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked[0].svc;
}

function chooseFormat({ forcedFormat }) {
  if (forcedFormat && ['POST', 'CAROUSEL', 'REEL'].includes(forcedFormat)) return forcedFormat;
  // En cuentas nuevas (<500 seguidores), 100% Reels para llegar a NO seguidores
  if (process.env.GROWTH_MODE_REELS_ONLY !== 'false') return 'REEL';
  return 'REEL';
}

function buildLocalCreative({ pillar, service, assets, campaignCode, dateParts }) {
  const pain = service.pains[dateParts.day % service.pains.length];
  const primary = assets[0];

  const hooks = {
    DOLOR: service.id === 'catalogo_whatsapp'
      ? '¿Respondés "precio?" 30 veces por día?'
      : 'Si no estás en Google, vendés la mitad',
    DEMO: `Proyecto real en vivo: ${service.shortName}`,
    AUTORIDAD: '3 cosas que hacen que una web venda',
    IA_BOTS: 'Un robot que publica por vos todos los días',
    OBJECION: 'Web profesional desde $150.000 · Pago en 2 etapas',
    CIERRE: 'Hacé renacer tu negocio en digital hoy',
  };

  const headline = hooks[pillar.key] || hooks.CIERRE;
  const subheadline = service.promise;
  const keyword = service.keyword;
  const hashtags = buildHashtags(service.id);
  const waMsg = `¡Hola Gabriel! Vi la publicación (${campaignCode}) de Fénix Digital sobre ${service.shortName} y quiero pedir presupuesto sin cargo.`;

  const igCaption = [
    headline,
    '',
    pillar.key === 'DOLOR'
      ? `Si ${pain}, estás regalando ventas todos los días.`
      : service.promise,
    '',
    'En Fénix Digital creamos soluciones reales:',
    ...service.proof.map((p) => `⚡ ${p}`),
    '',
    `Probá nuestros proyectos reales funcionando hoy mismo en 👉 ${BRAND.websiteUrl.replace(/^https?:\/\//, '')}`,
    '',
    `💬 Comentá "${keyword}" y te mandamos una propuesta para tu rubro, o escribinos directo por WhatsApp al ${BRAND.whatsappDisplay} (presupuesto sin cargo).`,
    `Ref: ${campaignCode}`,
    '',
    hashtags.join(' '),
  ].join('\n');

  // En Facebook los links SON clicables, así que los ponemos completos con https://
  const fbCaption = [
    `🔥 ${headline}`,
    '',
    service.promise,
    '',
    ...service.proof.map((p) => `✅ ${p}`),
    '',
    `🌐 Probá demos reales acá: ${BRAND.websiteUrl}`,
    `📲 Pedí tu presupuesto sin cargo por WhatsApp: ${getWhatsAppLink(waMsg)}`,
    '',
    hashtags.slice(0, 7).join(' '),
  ].join('\n');

  const reelScenes = [
    { durationSec: 3.4, badge: pillar.badge, headline, subheadline: 'Fénix Digital · Web · Sistemas · IA' },
    { durationSec: 3.6, badge: 'CASO REAL', headline: primary?.title || service.demoName, subheadline: service.proof[0] },
    { durationSec: 3.6, badge: 'RESULTADO', headline: service.proof[1], subheadline: service.proof[2] },
    { durationSec: 3.8, badge: 'PRESUPUESTO SIN CARGO', headline: `Comentá "${keyword}"`, subheadline: `WhatsApp ${BRAND.whatsappDisplay}` },
  ];

  return {
    sourceEngine: 'local-playbook',
    headline,
    subheadline,
    caption: igCaption,
    fbCaption,
    hashtags,
    ctaKeyword: keyword,
    ctaWhatsAppUrl: getWhatsAppLink(waMsg),
    reelScenes,
  };
}

async function buildAiCreative({ pillar, service, assets, history, campaignCode, dateParts }) {
  const recentHooks = (history?.posts || []).slice(-8).map((p) => p.headline).filter(Boolean);
  const prompt = `
Sos el Director de Marketing Directo de **${BRAND.name}** (${BRAND.instagramHandle} · ${BRAND.websiteUrl}).
Vendemos: páginas web que venden, catálogos con pedidos por WhatsApp, sistemas a medida y bots con IA en Argentina.

OBJETIVO ÚNICO: conseguir CONSULTAS REALES y VENTAS (comentarios con "${service.keyword}" o WhatsApp ${BRAND.whatsappDisplay}).

CONTEXTO:
- Fecha: ${dateParts.weekdayName} ${dateParts.isoDate}
- Pilar: ${pillar.key} (${pillar.framework}) — ${pillar.goal}
- Servicio foco: ${service.name} (${service.promise})
- Caso real comprobable: ${service.demoName}
- Dolores del cliente: ${JSON.stringify(service.pains)}
- Pruebas reales: ${JSON.stringify(service.proof)}
- Material visual elegido: ${assets.map((a) => a.title).join(' | ')}
- NO repetir estos ganchos recientes: ${JSON.stringify(recentHooks)}

REGLAS:
${BRAND.truthRules.map((r) => `- ${r}`).join('\n')}
- Gancho visual (headline) ultra corto (máximo 8 palabras) que frene el scroll.
- Incluí 10 a 12 hashtags locales + nicho (#FenixDigital #SomosFenixDigital #DisenoWebArgentina ...).
- Incluí "Ref: ${campaignCode}" al final del caption de Instagram.

Devolvé ÚNICAMENTE JSON válido:
{
  "headline": "máximo 8 palabras",
  "subheadline": "máximo 13 palabras",
  "caption": "texto completo para Instagram sin hashtags",
  "hashtags": ["#FenixDigital", "..."],
  "reelScenes": [
    { "durationSec": 3.4, "badge": "...", "headline": "...", "subheadline": "..." },
    { "durationSec": 3.6, "badge": "...", "headline": "...", "subheadline": "..." },
    { "durationSec": 3.6, "badge": "...", "headline": "...", "subheadline": "..." },
    { "durationSec": 3.8, "badge": "PRESUPUESTO SIN CARGO", "headline": "Comentá ${service.keyword}", "subheadline": "WhatsApp ${BRAND.whatsappDisplay}" }
  ]
}`.trim();

  const ai = await generateJsonWithGemini(prompt);
  if (!ai?.headline || !ai?.caption) return null;

  const hashtags = Array.isArray(ai.hashtags) && ai.hashtags.length
    ? [...new Set([...ai.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)), ...buildHashtags(service.id)])].slice(0, 12)
    : buildHashtags(service.id);

  const waMsg = `¡Hola Gabriel! Vi la publicación (${campaignCode}) de Fénix Digital sobre ${service.shortName} y quiero pedir presupuesto sin cargo.`;

  return {
    sourceEngine: 'gemini-ai',
    headline: ai.headline,
    subheadline: ai.subheadline || service.promise,
    caption: `${ai.caption.trim()}\n\n${hashtags.join(' ')}`,
    fbCaption: `${ai.caption.trim()}\n\n🌐 Probá demos reales: ${BRAND.websiteUrl}\n📲 WhatsApp directo: ${getWhatsAppLink(waMsg)}\n\n${hashtags.slice(0, 7).join(' ')}`,
    hashtags,
    ctaKeyword: service.keyword,
    ctaWhatsAppUrl: getWhatsAppLink(waMsg),
    reelScenes: Array.isArray(ai.reelScenes) && ai.reelScenes.length >= 3
      ? ai.reelScenes
      : [
          { durationSec: 3.4, badge: pillar.badge, headline: ai.headline, subheadline: ai.subheadline || '' },
          { durationSec: 3.6, badge: 'CASO REAL', headline: service.demoName, subheadline: service.proof[0] },
          { durationSec: 3.8, badge: 'PRESUPUESTO SIN CARGO', headline: `Comentá "${service.keyword}"`, subheadline: `WhatsApp ${BRAND.whatsappDisplay}` },
        ],
  };
}

export async function createDailyBrief({ dateParts, library, history, insights, forcedFormat, forcedPillar, allowAi = true }) {
  const pillarKey = forcedPillar && PILLARS[forcedPillar]
    ? forcedPillar
    : WEEKLY_FUNNEL[dateParts.weekdayIndex] || 'CIERRE';
  const pillar = PILLARS[pillarKey];
  const service = pickService({ pillarKey, history, insights });
  const format = chooseFormat({ forcedFormat });
  const assets = selectMediaForBrief({ library, service, format, history, count: format === 'REEL' ? 4 : 1 });

  if (!assets.length) throw new Error('No hay fotos ni videos en assets/.');

  const shortDate = dateParts.isoDate.slice(2).replace(/-/g, '');
  const campaignCode = `FD-${shortDate}-${pillarKey.slice(0, 3)}-${service.keyword.slice(0, 4)}`;

  const creative = (allowAi
    ? await buildAiCreative({ pillar, service, assets, history, campaignCode, dateParts })
    : null)
    || buildLocalCreative({ pillar, service, assets, campaignCode, dateParts });

  return {
    date: dateParts.isoDate,
    weekday: dateParts.weekdayName,
    campaignCode,
    pillar: pillar.key,
    pillarLabel: pillar.label,
    accent: pillar.accent,
    format,
    serviceId: service.id,
    serviceName: service.name,
    assetsUsed: assets.map((a) => a.file),
    assets,
    ...creative,
  };
}

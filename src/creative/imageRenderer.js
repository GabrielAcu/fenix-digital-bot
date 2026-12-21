import path from 'node:path';
import sharp from 'sharp';
import { BRAND } from '../../config/brand.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapText(text = '', maxChars = 19, maxLines = 4) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const cand = current ? `${current} ${word}` : word;
    if (cand.length <= maxChars || !current) {
      current = cand;
    } else if (lines.length < maxLines - 1) {
      lines.push(current);
      current = word;
    } else {
      current = cand;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function renderLinesSvg(lines, { x, yStart, lineHeight, fontSize, fill, weight = 900, anchor = 'start' }) {
  return lines
    .map(
      (l, i) =>
        `<text x="${x}" y="${yStart + i * lineHeight}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(l)}</text>`
    )
    .join('\n');
}

// Historia vertical 9:16 (1080x1920) con identidad Fénix Neón (fuego + cian)
// Si la foto es horizontal (captura de web), la muestra ENTERA dentro de un marco de navegador 3D futurista
// para que nunca se recorte mal; si ya es vertical, luce a pantalla completa.
export async function renderStoryImage({ brief, slotInfo, outputDir }) {
  const W = 1080;
  const H = 1920;
  const accent = slotInfo?.accent || BRAND.colors.fire;
  const asset = brief.assets[0];

  const meta = await sharp(asset.filePath).metadata();
  const isHorizontalCapture = (meta.width || 0) > (meta.height || 0) * 1.15;

  const headlineLines = wrapText(brief.headline, 18, 3);
  const subLines = wrapText(brief.subheadline, 36, 3);
  const badge = (slotInfo?.badge || 'FÉNIX DIGITAL · WEB · SISTEMAS · IA').slice(0, 38);
  const badgeW = Math.min(W - 128, Math.max(320, badge.length * 16 + 70));

  const ctaBoxY = 1435;
  const subY = ctaBoxY - 72 - (subLines.length - 1) * 44;
  const titleY = subY - 64 - (headlineLines.length - 1) * 86;
  const badgeY = titleY - 118;

  const outPath = path.join(outputDir, 'story.png');

  if (isHorizontalCapture) {
    // MODO SHOWCASE 3D: fondo oscuro Fénix + captura entera en ventana de navegador neón en la mitad superior
    const frameW = 952;
    const frameH = 540;
    const frameX = 64;
    const frameY = 325;
    const imgTop = frameY + 54;
    const imgH = frameH - 54;

    const previewBuf = await sharp(asset.filePath)
      .resize(frameW - 8, imgH - 4, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer();

    const bgSvg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="glowFire" cx="15%" cy="30%" r="60%">
      <stop offset="0%" stop-color="#ff5a1f" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#03050e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowCyan" cx="85%" cy="35%" r="60%">
      <stop offset="0%" stop-color="#00d4ff" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#03050e" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fenixGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="55%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#03050e"/>
  <rect width="${W}" height="${H}" fill="url(#glowFire)"/>
  <rect width="${W}" height="${H}" fill="url(#glowCyan)"/>

  <!-- Header seguro -->
  <rect x="64" y="205" width="10" height="54" rx="5" fill="url(#fenixGrad)"/>
  <text x="92" y="237" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="30" font-weight="900" fill="#ffffff">FÉNIX DIGITAL</text>
  <text x="92" y="266" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="19" font-weight="700" fill="#00d4ff" letter-spacing="2">WEB · SISTEMAS · IA</text>

  <!-- Marco de ventana 3D futurista -->
  <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" rx="26" fill="#0b132e" stroke="url(#fenixGrad)" stroke-width="4"/>
  <circle cx="${frameX + 34}" cy="${frameY + 27}" r="8" fill="#ff5a1f"/>
  <circle cx="${frameX + 60}" cy="${frameY + 27}" r="8" fill="#facc15"/>
  <circle cx="${frameX + 86}" cy="${frameY + 27}" r="8" fill="#00d4ff"/>
  <rect x="${frameX + 126}" y="${frameY + 12}" width="700" height="30" rx="15" fill="#03050e"/>
  <text x="${frameX + 476}" y="${frameY + 33}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="17" font-weight="700" fill="#94a3b8" text-anchor="middle">somosfenixdigital.vercel.app</text>
</svg>`.trim();

    const textSvg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fenixGrad2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="55%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>
  <rect x="64" y="${badgeY}" width="${badgeW}" height="50" rx="25" fill="${accent}"/>
  <text x="${64 + badgeW / 2}" y="${badgeY + 33}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="21" font-weight="900" fill="#03050e" text-anchor="middle">${esc(badge.toUpperCase())}</text>

  ${renderLinesSvg(headlineLines, {
    x: 64,
    yStart: titleY,
    lineHeight: 86,
    fontSize: 70,
    fill: '#ffffff',
    weight: 900,
  })}

  ${renderLinesSvg(subLines, {
    x: 64,
    yStart: subY,
    lineHeight: 44,
    fontSize: 31,
    fill: '#cbd5e1',
    weight: 600,
  })}

  <rect x="64" y="${ctaBoxY}" width="${W - 128}" height="218" rx="30" fill="#0a122e" fill-opacity="0.96" stroke="url(#fenixGrad2)" stroke-width="3.5"/>
  <text x="${W / 2}" y="${ctaBoxY + 56}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="800" fill="#bae6fd" text-anchor="middle">RESPONDÉ ESTA HISTORIA CON "${esc((brief.ctaKeyword || 'WEB').toUpperCase())}"</text>
  <rect x="120" y="${ctaBoxY + 80}" width="${W - 240}" height="74" rx="37" fill="url(#fenixGrad2)"/>
  <text x="${W / 2}" y="${ctaBoxY + 128}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="31" font-weight="900" fill="#03050e" text-anchor="middle">WHATSAPP ${esc(BRAND.whatsappDisplay)}</text>
  <text x="${W / 2}" y="${ctaBoxY + 194}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#00d4ff" text-anchor="middle">Planes desde $150.000 · Pago en 2 etapas</text>
</svg>`.trim();

    await sharp(Buffer.from(bgSvg))
      .composite([
        { input: previewBuf, left: frameX + 4, top: imgTop },
        { input: Buffer.from(textSvg), left: 0, top: 0 },
      ])
      .png({ quality: 92 })
      .toFile(outPath);

    return outPath;
  }

  // MODO FULLSCREEN (para arte vertical 9:16 como Fénix Nacimiento / Ecosistema)
  const svg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="stTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#03050e" stop-opacity="0.78"/>
      <stop offset="22%" stop-color="#03050e" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="stBot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#03050e" stop-opacity="0"/>
      <stop offset="36%" stop-color="#03050e" stop-opacity="0.65"/>
      <stop offset="66%" stop-color="#03050e" stop-opacity="0.93"/>
      <stop offset="100%" stop-color="#03050e" stop-opacity="0.99"/>
    </linearGradient>
    <linearGradient id="fenixGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="55%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#stTop)"/>
  <rect width="${W}" height="${H}" fill="url(#stBot)"/>

  <rect x="64" y="210" width="10" height="54" rx="5" fill="url(#fenixGrad)"/>
  <text x="92" y="242" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="30" font-weight="900" fill="#ffffff">FÉNIX DIGITAL</text>
  <text x="92" y="270" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="19" font-weight="700" fill="#00d4ff" letter-spacing="2">WEB · SISTEMAS · IA</text>

  <rect x="64" y="${badgeY}" width="${badgeW}" height="52" rx="26" fill="${accent}"/>
  <text x="${64 + badgeW / 2}" y="${badgeY + 34}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="21" font-weight="900" fill="#03050e" text-anchor="middle">${esc(badge.toUpperCase())}</text>

  ${renderLinesSvg(headlineLines, {
    x: 64,
    yStart: titleY,
    lineHeight: 86,
    fontSize: 70,
    fill: '#ffffff',
    weight: 900,
  })}

  ${renderLinesSvg(subLines, {
    x: 64,
    yStart: subY,
    lineHeight: 44,
    fontSize: 31,
    fill: '#cbd5e1',
    weight: 600,
  })}

  <rect x="64" y="${ctaBoxY}" width="${W - 128}" height="218" rx="30" fill="#0a122e" fill-opacity="0.94" stroke="url(#fenixGrad)" stroke-width="3.5"/>
  <text x="${W / 2}" y="${ctaBoxY + 56}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="800" fill="#bae6fd" text-anchor="middle">RESPONDÉ ESTA HISTORIA CON "${esc((brief.ctaKeyword || 'WEB').toUpperCase())}"</text>
  <rect x="120" y="${ctaBoxY + 80}" width="${W - 240}" height="74" rx="37" fill="url(#fenixGrad)"/>
  <text x="${W / 2}" y="${ctaBoxY + 128}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="31" font-weight="900" fill="#03050e" text-anchor="middle">WHATSAPP ${esc(BRAND.whatsappDisplay)}</text>
  <text x="${W / 2}" y="${ctaBoxY + 194}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#00d4ff" text-anchor="middle">somosfenixdigital.vercel.app</text>
</svg>`.trim();

  await sharp(asset.filePath)
    .resize(W, H, { fit: 'cover', position: 'center' })
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png({ quality: 92 })
    .toFile(outPath);

  return outPath;
}

// Overlay PNG transparente 1080x1920 para Reels
export async function renderReelOverlayPng({ scene, accent, index, total, outPath }) {
  const W = 1080;
  const H = 1920;
  const headlineLines = wrapText(scene.headline || '', 18, 4);
  const subLines = wrapText(scene.subheadline || '', 36, 3);
  const footerY = H - 220;
  const subY = footerY - 64 - (subLines.length - 1) * 42;
  const titleY = subY - 60 - (headlineLines.length - 1) * 86;
  const badge = (scene.badge || 'FÉNIX DIGITAL').slice(0, 34);
  const badgeW = Math.min(W - 140, Math.max(260, badge.length * 16 + 64));
  const badgeY = titleY - 120;

  const svg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="rBot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#03050e" stop-opacity="0"/>
      <stop offset="56%" stop-color="#03050e" stop-opacity="0"/>
      <stop offset="72%" stop-color="#03050e" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#03050e" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="fg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="55%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#rBot)"/>

  <!-- Cabecera con píldora oscura para que siempre se lea perfecto sobre cualquier fondo -->
  <rect x="48" y="114" width="330" height="72" rx="36" fill="#03050e" fill-opacity="0.78" stroke="url(#fg)" stroke-width="2.5"/>
  <rect x="74" y="128" width="8" height="44" rx="4" fill="url(#fg)"/>
  <text x="98" y="161" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="28" font-weight="900" fill="#ffffff">FÉNIX DIGITAL</text>

  <rect x="${W - 156}" y="118" width="108" height="60" rx="30" fill="#03050e" fill-opacity="0.78" stroke="#00d4ff" stroke-width="2"/>
  <text x="${W - 102}" y="157" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="25" font-weight="900" fill="#00d4ff" text-anchor="middle">${index + 1}/${total}</text>

  <rect x="64" y="${badgeY}" width="${badgeW}" height="52" rx="26" fill="${accent || '#ff5a1f'}"/>
  <text x="${64 + badgeW / 2}" y="${badgeY + 35}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="22" font-weight="900" fill="#03050e" text-anchor="middle">${esc(badge.toUpperCase())}</text>

  ${renderLinesSvg(headlineLines, { x: 64, yStart: titleY, lineHeight: 86, fontSize: 72, fill: '#ffffff', weight: 900 })}
  ${renderLinesSvg(subLines, { x: 64, yStart: subY, lineHeight: 42, fontSize: 32, fill: '#f1f5f9', weight: 700 })}

  <line x1="64" y1="${footerY - 14}" x2="${W - 64}" y2="${footerY - 14}" stroke="url(#fg)" stroke-width="3"/>
  <text x="64" y="${footerY + 32}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="26" font-weight="800" fill="#facc15">WhatsApp ${esc(BRAND.whatsappDisplay)}</text>
  <text x="${W - 64}" y="${footerY + 32}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#00d4ff" text-anchor="end">${esc(BRAND.instagramHandle)}</text>
</svg>`.trim();

  await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png()
    .toFile(outPath);

  return outPath;
}

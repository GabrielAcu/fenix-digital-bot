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
export async function renderStoryImage({ brief, slotInfo, outputDir }) {
  const W = 1080;
  const H = 1920;
  const accent = slotInfo?.accent || BRAND.colors.fire;
  const asset = brief.assets[0];

  const headlineLines = wrapText(brief.headline, 17, 4);
  const subLines = wrapText(brief.subheadline, 34, 3);
  const badge = (slotInfo?.badge || 'FÉNIX DIGITAL · WEB · SISTEMAS · IA').slice(0, 38);
  const badgeW = Math.min(W - 128, Math.max(320, badge.length * 16 + 70));

  const ctaBoxY = 1405;
  const subY = ctaBoxY - 80 - (subLines.length - 1) * 46;
  const titleY = subY - 68 - (headlineLines.length - 1) * 90;
  const badgeY = titleY - 126;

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

  <!-- Zona segura superior (debajo del header de IG Stories) -->
  <rect x="64" y="210" width="10" height="54" rx="5" fill="url(#fenixGrad)"/>
  <text x="92" y="242" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="30" font-weight="900" fill="#ffffff">FÉNIX DIGITAL</text>
  <text x="92" y="270" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="19" font-weight="700" fill="#00d4ff" letter-spacing="2">WEB · SISTEMAS · IA</text>

  <!-- Badge -->
  <rect x="64" y="${badgeY}" width="${badgeW}" height="52" rx="26" fill="${accent}"/>
  <text x="${64 + badgeW / 2}" y="${badgeY + 34}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="21" font-weight="900" fill="#03050e" text-anchor="middle">${esc(badge.toUpperCase())}</text>

  <!-- Titular -->
  ${renderLinesSvg(headlineLines, {
    x: 64,
    yStart: titleY,
    lineHeight: 90,
    fontSize: 76,
    fill: '#ffffff',
    weight: 900,
  })}

  <!-- Subtítulo -->
  ${renderLinesSvg(subLines, {
    x: 64,
    yStart: subY,
    lineHeight: 46,
    fontSize: 33,
    fill: '#cbd5e1',
    weight: 600,
  })}

  <!-- Caja CTA neón -->
  <rect x="64" y="${ctaBoxY}" width="${W - 128}" height="222" rx="30" fill="#0a122e" fill-opacity="0.94" stroke="url(#fenixGrad)" stroke-width="3.5"/>
  <text x="${W / 2}" y="${ctaBoxY + 58}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="25" font-weight="800" fill="#bae6fd" text-anchor="middle">RESPONDÉ ESTA HISTORIA CON "${esc((brief.ctaKeyword || 'WEB').toUpperCase())}"</text>
  <rect x="120" y="${ctaBoxY + 84}" width="${W - 240}" height="74" rx="37" fill="url(#fenixGrad)"/>
  <text x="${W / 2}" y="${ctaBoxY + 132}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="31" font-weight="900" fill="#03050e" text-anchor="middle">WHATSAPP ${esc(BRAND.whatsappDisplay)}</text>
  <text x="${W / 2}" y="${ctaBoxY + 198}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#00d4ff" text-anchor="middle">somosfenixdigital.vercel.app</text>
</svg>`.trim();

  const outPath = path.join(outputDir, 'story.png');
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
      <stop offset="44%" stop-color="#03050e" stop-opacity="0.62"/>
      <stop offset="76%" stop-color="#03050e" stop-opacity="0.94"/>
      <stop offset="100%" stop-color="#03050e" stop-opacity="0.99"/>
    </linearGradient>
    <linearGradient id="fg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="55%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#rBot)"/>
  <rect x="64" y="130" width="8" height="46" rx="4" fill="url(#fg)"/>
  <text x="88" y="164" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="28" font-weight="900" fill="#ffffff">FÉNIX DIGITAL</text>
  <text x="${W - 64}" y="164" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#00d4ff" text-anchor="end">${index + 1}/${total}</text>

  <rect x="64" y="${badgeY}" width="${badgeW}" height="48" rx="24" fill="${accent || '#ff5a1f'}"/>
  <text x="${64 + badgeW / 2}" y="${badgeY + 32}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="21" font-weight="900" fill="#03050e" text-anchor="middle">${esc(badge.toUpperCase())}</text>

  ${renderLinesSvg(headlineLines, { x: 64, yStart: titleY, lineHeight: 86, fontSize: 72, fill: '#ffffff', weight: 900 })}
  ${renderLinesSvg(subLines, { x: 64, yStart: subY, lineHeight: 42, fontSize: 32, fill: '#e2e8f0', weight: 600 })}

  <line x1="64" y1="${footerY - 14}" x2="${W - 64}" y2="${footerY - 14}" stroke="url(#fg)" stroke-width="3"/>
  <text x="64" y="${footerY + 32}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="25" font-weight="800" fill="#facc15">WhatsApp ${esc(BRAND.whatsappDisplay)}</text>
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

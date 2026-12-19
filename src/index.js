import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BRAND } from '../config/brand.js';
import { PATHS, ensureCleanDir, getLocalDateParts, readJson, writeJson } from './utils/storage.js';
import { isGeminiEnabled } from './utils/gemini.js';
import { loadMediaLibrary } from './media/library.js';
import { inferStorySlot } from './marketing/playbook.js';
import { createDailyBrief } from './marketing/strategist.js';
import { renderStoryImage } from './creative/imageRenderer.js';
import { renderReelVideo, resolveFfmpegPath } from './creative/videoRenderer.js';
import { isCloudinaryConfigured } from './social/cloudinary.js';
import { isMetaConfigured, publishReelEverywhere, publishStoryEverywhere } from './social/metaPublisher.js';
import { generateDailyProspects } from './prospects/radar.js';

function getArg(name, fallback = null) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

async function runCheck() {
  const library = await loadMediaLibrary();
  const ffmpeg = await resolveFfmpegPath();
  console.log(`\n=== ESTADO DE FENIX-DIGITAL-BOT (${BRAND.instagramHandle}) ===`);
  console.log(`Web:                ${BRAND.websiteUrl}`);
  console.log(`Facebook Page ID:   ${process.env.FB_PAGE_ID || BRAND.fbPageId}`);
  console.log(`Fotos disponibles:  ${library.photos.length}`);
  console.log(`Videos disponibles: ${library.videos.length}`);
  console.log(`FFmpeg (Reels):     ${ffmpeg}`);
  console.log(`Gemini AI:          ${isGeminiEnabled() ? 'ACTIVO' : 'Opcional (usando motor local)'}`);
  console.log(`Cloudinary:         ${isCloudinaryConfigured() ? 'CONFIGURADO' : 'Pendiente'}`);
  console.log(`Meta / IG + FB API: ${isMetaConfigured() ? 'CONFIGURADO' : 'Pendiente'}`);
  console.log(`DRY_RUN:            ${process.env.DRY_RUN === 'false' ? 'false (publica real)' : 'true (seguro, preview)'}\n`);
}

async function runDaily({ publishMode }) {
  const timeZone = process.env.TIMEZONE || 'America/Argentina/Buenos_Aires';
  const dateParts = getLocalDateParts(timeZone);
  const dryRun = !publishMode || process.env.DRY_RUN === 'true';

  console.log(`\n=== ${BRAND.name.toUpperCase()} — REEL DIARIO (${dateParts.weekdayName} ${dateParts.isoDate}) ===`);
  const [library, history, insights] = await Promise.all([
    loadMediaLibrary(),
    readJson(PATHS.history, { posts: [] }),
    readJson(PATHS.insights, { sampleSize: 0 }),
  ]);

  const brief = await createDailyBrief({
    dateParts,
    library,
    history,
    insights,
    forcedFormat: getArg('format') || process.env.FORCE_FORMAT || 'REEL',
    forcedPillar: getArg('pillar') || process.env.FORCE_PILLAR || null,
    allowAi: true,
  });

  console.log(`Pilar: ${brief.pillar} · Servicio: ${brief.serviceName} · Motor: ${brief.sourceEngine}`);
  console.log(`Gancho: "${brief.headline}" · Palabra clave: "${brief.ctaKeyword}"`);

  await ensureCleanDir(PATHS.outputLatest);
  const tempDir = path.join(PATHS.outputLatest, '_tmp');
  await fs.mkdir(tempDir, { recursive: true });

  const mp4 = await renderReelVideo({ brief, outputDir: PATHS.outputLatest, tempDir });
  await fs.rm(tempDir, { recursive: true, force: true });
  await fs.writeFile(path.join(PATHS.outputLatest, 'caption-ig.txt'), brief.caption, 'utf8');
  await fs.writeFile(path.join(PATHS.outputLatest, 'caption-fb.txt'), brief.fbCaption, 'utf8');
  await writeJson(path.join(PATHS.outputLatest, 'strategy.json'), brief);
  console.log(`Reel generado en: ${mp4}`);

  if (dryRun) {
    console.log('DRY-RUN activo: revisá output/latest/ antes de publicar.\n');
    return;
  }

  const pub = await publishReelEverywhere({ brief, videoFile: mp4 });
  console.log(`PUBLICADO! IG=${pub.igMediaId}${pub.fbPostId ? ` · FB=${pub.fbPostId}` : ''}`);
  history.posts ||= [];
  history.posts.push({
    date: brief.date,
    campaignCode: brief.campaignCode,
    pillar: brief.pillar,
    format: 'REEL',
    serviceId: brief.serviceId,
    headline: brief.headline,
    assetsUsed: brief.assetsUsed,
    igMediaId: pub.igMediaId,
    fbPostId: pub.fbPostId,
    permalink: pub.permalink,
    publishedAt: pub.publishedAt,
  });
  await writeJson(PATHS.history, history);
}

async function runStory({ publishMode }) {
  const timeZone = process.env.TIMEZONE || 'America/Argentina/Buenos_Aires';
  const dateParts = getLocalDateParts(timeZone);
  const dryRun = !publishMode || process.env.DRY_RUN === 'true';
  const slotInfo = inferStorySlot(dateParts.hour);

  console.log(`\n=== ${BRAND.name.toUpperCase()} — HISTORIA (${slotInfo.slot} · ${dateParts.isoDate}) ===`);
  const [library, history, insights] = await Promise.all([
    loadMediaLibrary(),
    readJson(PATHS.history, { posts: [] }),
    readJson(PATHS.insights, { sampleSize: 0 }),
  ]);

  const brief = await createDailyBrief({
    dateParts,
    library,
    history,
    insights,
    forcedFormat: 'POST',
    forcedPillar: slotInfo.pillar,
    allowAi: true,
  });
  brief.storySlot = slotInfo.slot;

  await ensureCleanDir(PATHS.outputLatest);
  const storyPath = await renderStoryImage({ brief, slotInfo, outputDir: PATHS.outputLatest });
  await writeJson(path.join(PATHS.outputLatest, 'story-strategy.json'), brief);
  console.log(`Historia generada: ${storyPath} · Gancho: "${brief.headline}"`);

  if (dryRun) {
    console.log('DRY-RUN activo: revisá output/latest/story.png.\n');
    return;
  }

  const pub = await publishStoryEverywhere({ filePath: storyPath, brief });
  console.log(`HISTORIA PUBLICADA! IG=${pub.igMediaId}${pub.fbPhotoId ? ` · FB=${pub.fbPhotoId}` : ''}\n`);
}

async function main() {
  const mode = getArg('mode', 'preview');
  if (mode === 'check') return runCheck();
  if (mode === 'prospects') return generateDailyProspects();
  if (mode === 'story-preview') return runStory({ publishMode: false });
  if (mode === 'story-publish') return runStory({ publishMode: true });
  if (mode === 'publish') return runDaily({ publishMode: true });
  return runDaily({ publishMode: false });
}

main().catch((err) => {
  console.error('\n[ERROR]', err.message);
  process.exit(1);
});

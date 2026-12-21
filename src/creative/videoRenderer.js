import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { renderReelOverlayPng } from './imageRenderer.js';

const REEL_W = 1080;
const REEL_H = 1920;

export async function resolveFfmpegPath() {
  try {
    const mod = await import('@ffmpeg-installer/ffmpeg');
    if (mod?.default?.path) return mod.default.path;
    if (mod?.path) return mod.path;
  } catch {
    // Fallback a ffmpeg del sistema (GitHub Actions Ubuntu)
  }
  return 'ffmpeg';
}

function runFfmpeg(ffmpegPath, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', (c) => { stderr += c.toString(); });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg salió con código ${code}: ${stderr.slice(-500)}`));
    });
  });
}

export async function renderReelVideo({ brief, outputDir, tempDir }) {
  const ffmpegPath = await resolveFfmpegPath();
  await fs.mkdir(tempDir, { recursive: true });

  const accent = brief.accent || '#ff5a1f';
  const scenes = brief.reelScenes || [];
  const outMp4 = path.join(outputDir, 'reel.mp4');
  const segmentPaths = [];

  for (let i = 0; i < scenes.length; i += 1) {
    const asset = brief.assets[i % brief.assets.length];
    const baseImg = path.join(tempDir, `base-${i}.png`);
    const ovPath = path.join(tempDir, `ov-${i}.png`);
    const segMp4 = path.join(tempDir, `seg-${i}.mp4`);

    const meta = await sharp(asset.filePath).metadata();
    const isHorizontal = (meta.width || 0) > (meta.height || 0) * 1.15;

    if (isHorizontal) {
      // Mostrar captura web ENTERA y luminosa dentro de un marco de navegador neón en la mitad superior
      const frameW = 980;
      const frameH = 600;
      const frameX = Math.round((REEL_W - frameW) / 2);
      const frameY = 250;
      const barH = 52;
      const previewBuf = await sharp(asset.filePath)
        .resize(frameW - 12, frameH - barH - 8, { fit: 'cover', position: 'top' })
        .modulate({ brightness: 1.12, saturation: 1.08 })
        .png()
        .toBuffer();

      const backdropSvg = `
<svg width="${REEL_W}" height="${REEL_H}" viewBox="0 0 ${REEL_W} ${REEL_H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="gf" cx="15%" cy="22%" r="60%">
      <stop offset="0%" stop-color="#ff5a1f" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="#071026" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gc" cx="85%" cy="32%" r="60%">
      <stop offset="0%" stop-color="#00d4ff" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#071026" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="br" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff5a1f"/>
      <stop offset="50%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#00d4ff"/>
    </linearGradient>
  </defs>
  <rect width="${REEL_W}" height="${REEL_H}" fill="#071026"/>
  <rect width="${REEL_W}" height="${REEL_H}" fill="url(#gf)"/>
  <rect width="${REEL_W}" height="${REEL_H}" fill="url(#gc)"/>
  <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" rx="28" fill="#0f172a" stroke="url(#br)" stroke-width="5"/>
  <circle cx="${frameX + 34}" cy="${frameY + 26}" r="8" fill="#ff5a1f"/>
  <circle cx="${frameX + 60}" cy="${frameY + 26}" r="8" fill="#facc15"/>
  <circle cx="${frameX + 86}" cy="${frameY + 26}" r="8" fill="#00d4ff"/>
  <rect x="${frameX + 124}" y="${frameY + 12}" width="${frameW - 180}" height="28" rx="14" fill="#1e293b"/>
  <text x="${frameX + frameW / 2 + 24}" y="${frameY + 32}" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="16" font-weight="700" fill="#cbd5e1" text-anchor="middle">somosfenixdigital.vercel.app</text>
</svg>`.trim();

      await sharp(Buffer.from(backdropSvg))
        .composite([{ input: previewBuf, left: frameX + 6, top: frameY + barH }])
        .png()
        .toFile(baseImg);
    } else {
      await sharp(asset.filePath)
        .resize(1240, 2200, { fit: 'cover', position: 'center' })
        .modulate({ brightness: 1.1, saturation: 1.06 })
        .png()
        .toFile(baseImg);
    }

    await renderReelOverlayPng({ scene: scenes[i], accent, index: i, total: scenes.length, outPath: ovPath });

    const dur = Number(scenes[i].durationSec || 3.5);
    const frames = Math.max(30, Math.round(dur * 30));
    const zoomExpr = i % 2 === 0
      ? 'min(zoom+0.0010,1.08)'
      : 'if(lte(zoom,1.0),1.08,max(1.0,zoom-0.0010))';

    // Sin fade-in en la primera escena (i === 0) para que el frame 0 nunca salga negro en Instagram
    const fadeFilter = i === 0
      ? `fade=t=out:st=${(dur - 0.25).toFixed(2)}:d=0.25`
      : `fade=t=in:st=0:d=0.25,fade=t=out:st=${(dur - 0.25).toFixed(2)}:d=0.25`;

    await runFfmpeg(ffmpegPath, [
      '-y',
      '-loop', '1',
      '-i', baseImg,
      '-i', ovPath,
      '-filter_complex',
      `[0:v]zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${REEL_W}x${REEL_H}:fps=30[bg];` +
      `[bg][1:v]overlay=0:0,${fadeFilter},format=yuv420p[out]`,
      '-map', '[out]',
      '-t', dur.toFixed(2),
      '-r', '30',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-pix_fmt', 'yuv420p',
      segMp4,
    ]);
    segmentPaths.push(segMp4);
  }

  const concatPath = path.join(tempDir, 'concat.txt');
  await fs.writeFile(
    concatPath,
    segmentPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );

  await runFfmpeg(ffmpegPath, [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatPath,
    '-f', 'lavfi',
    '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-shortest',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '96k',
    '-movflags', '+faststart',
    outMp4,
  ]);

  return outMp4;
}

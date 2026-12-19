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

    await sharp(asset.filePath).resize(1240, 2200, { fit: 'cover', position: 'center' }).png().toFile(baseImg);
    await renderReelOverlayPng({ scene: scenes[i], accent, index: i, total: scenes.length, outPath: ovPath });

    const dur = Number(scenes[i].durationSec || 3.5);
    const frames = Math.max(30, Math.round(dur * 30));
    const zoomExpr = i % 2 === 0
      ? 'min(zoom+0.0012,1.12)'
      : 'if(lte(zoom,1.0),1.12,max(1.0,zoom-0.0012))';

    await runFfmpeg(ffmpegPath, [
      '-y',
      '-loop', '1',
      '-i', baseImg,
      '-i', ovPath,
      '-filter_complex',
      `[0:v]zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${REEL_W}x${REEL_H}:fps=30[bg];` +
      `[bg][1:v]overlay=0:0,fade=t=in:st=0:d=0.3,fade=t=out:st=${(dur - 0.3).toFixed(2)}:d=0.3,format=yuv420p[out]`,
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

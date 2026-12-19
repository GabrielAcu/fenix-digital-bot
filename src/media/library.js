import fs from 'node:fs/promises';
import path from 'node:path';
import { PATHS, readJson } from '../utils/storage.js';

const PHOTO_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.webm']);

async function listLocalFiles(dir, allowedExts, type) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && allowedExts.has(path.extname(e.name).toLowerCase()))
      .map((e) => ({ file: e.name, filePath: path.join(dir, e.name), source: 'local', type }));
  } catch {
    return [];
  }
}

export async function loadMediaLibrary() {
  const catalog = await readJson(PATHS.catalog, { assets: [] });
  const byFile = new Map((catalog.assets || []).map((a) => [a.file, a]));

  const [photos, videos] = await Promise.all([
    listLocalFiles(PATHS.assetsPhotos, PHOTO_EXTS, 'photo'),
    listLocalFiles(PATHS.assetsVideos, VIDEO_EXTS, 'video'),
  ]);

  const all = [...photos, ...videos].map((item) => {
    const meta = byFile.get(item.file) || {};
    return {
      ...item,
      title: meta.title || item.file.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      tags: meta.tags?.length ? meta.tags : ['web', 'fenix'],
      description: meta.description || 'Proyecto real de Fénix Digital.',
    };
  });

  return {
    all,
    photos: all.filter((a) => a.type === 'photo'),
    videos: all.filter((a) => a.type === 'video'),
  };
}

export function selectMediaForBrief({ library, service, format, history, count = 1 }) {
  const recentFiles = new Map();
  (history?.posts || []).slice(-12).forEach((p, idx) => {
    for (const f of p.assetsUsed || []) recentFiles.set(f, idx + 1);
  });

  const useRealVideo = format === 'REEL' && library.videos.length > 0;
  const pool = useRealVideo ? library.videos : library.photos;
  const targetCount = useRealVideo ? 1 : count;
  const targetTags = new Set(service?.tags || []);

  const scored = pool.map((asset) => {
    const tagScore = (asset.tags || []).reduce((acc, t) => acc + (targetTags.has(t) ? 3 : 0), 0);
    const penalty = (recentFiles.get(asset.file) || 0) * 2.5;
    return { asset, score: tagScore - penalty + Math.random() * 0.9 };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.min(targetCount, scored.length)).map((s) => s.asset);
}

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..', '..');

export const PATHS = {
  assetsPhotos: path.join(ROOT_DIR, 'assets', 'photos'),
  assetsVideos: path.join(ROOT_DIR, 'assets', 'videos'),
  catalog: path.join(ROOT_DIR, 'assets', 'catalog.json'),
  history: path.join(ROOT_DIR, 'data', 'history.json'),
  insights: path.join(ROOT_DIR, 'data', 'insights.json'),
  prospectsMd: path.join(ROOT_DIR, 'data', 'prospects-today.md'),
  outputLatest: path.join(ROOT_DIR, 'output', 'latest'),
  outputWeeklyPlan: path.join(ROOT_DIR, 'output', 'weekly-plan.md'),
};

export async function readJson(filePath, fallback = {}) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export async function writeJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

export async function ensureCleanDir(dirPath) {
  await fs.rm(dirPath, { recursive: true, force: true });
  await fs.mkdir(dirPath, { recursive: true });
}

export function getLocalDateParts(timeZone = 'America/Argentina/Buenos_Aires', date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const idx = weekdayMap[parts.weekday] ?? date.getDay();
  return {
    isoDate: `${parts.year}-${parts.month}-${parts.day}`,
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour || 12),
    weekdayIndex: idx,
    weekdayName: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][idx],
  };
}

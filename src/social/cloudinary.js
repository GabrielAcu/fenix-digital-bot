import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim()
    && process.env.CLOUDINARY_API_KEY?.trim()
    && process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export async function uploadFileToCloudinary(filePath, resourceType = 'image') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = process.env.CLOUDINARY_UPLOAD_FOLDER?.trim() || 'fenix-digital-bot';

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Faltan credenciales CLOUDINARY_* (CLOUD_NAME, API_KEY, API_SECRET).');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex');

  const buf = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = resourceType === 'video' ? 'video/mp4' : ext === '.png' ? 'image/png' : 'image/jpeg';

  const form = new FormData();
  form.append('file', new Blob([buf], { type: mime }), path.basename(filePath));
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok || !data.secure_url) {
    throw new Error(`Error Cloudinary: ${data?.error?.message || res.status}`);
  }
  return { url: data.secure_url, publicId: data.public_id };
}

import { isCloudinaryConfigured, uploadFileToCloudinary } from './cloudinary.js';

export function isMetaConfigured() {
  return Boolean(process.env.IG_USER_ID?.trim() && process.env.META_ACCESS_TOKEN?.trim());
}

function getGraphBase() {
  const version = process.env.META_GRAPH_VERSION?.trim() || 'v23.0';
  return `https://graph.facebook.com/${version}`;
}

async function graphPost(endpoint, params, tokenOverride = null) {
  const token = tokenOverride || process.env.META_ACCESS_TOKEN?.trim();
  const body = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${getGraphBase()}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(`Meta Graph API (${endpoint}): ${data?.error?.message || res.status}`);
  }
  return data;
}

async function graphGet(endpoint, params = {}, tokenOverride = null) {
  const token = tokenOverride || process.env.META_ACCESS_TOKEN?.trim();
  const qs = new URLSearchParams({ ...params, access_token: token }).toString();
  const res = await fetch(`${getGraphBase()}/${endpoint}?${qs}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(`Meta Graph API GET (${endpoint}): ${data?.error?.message || res.status}`);
  }
  return data;
}

async function waitForContainerReady(creationId, { maxAttempts = 40, intervalMs = 4000 } = {}) {
  for (let i = 0; i < maxAttempts; i += 1) {
    const status = await graphGet(creationId, { fields: 'status_code,status' });
    if (status.status_code === 'FINISHED') return status;
    if (status.status_code === 'ERROR' || status.status_code === 'EXPIRED') {
      throw new Error(`Contenedor ${creationId} falló: ${status.status_code}`);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timeout esperando contenedor ${creationId}`);
}

// Obtiene el Page Access Token de la Página de Facebook (si tiene permisos pages_manage_posts)
async function getFacebookPageToken(fbPageId) {
  if (!fbPageId) return null;
  try {
    const accounts = await graphGet('me/accounts', { fields: 'id,name,access_token' });
    const match = (accounts.data || []).find((p) => String(p.id) === String(fbPageId));
    return match?.access_token || null;
  } catch {
    return null;
  }
}

// Publica REEL en Instagram y (opcional) Video en Página de Facebook con links clicables
export async function publishReelEverywhere({ brief, videoFile }) {
  if (!isMetaConfigured()) throw new Error('Faltan IG_USER_ID o META_ACCESS_TOKEN.');
  if (!isCloudinaryConfigured()) throw new Error('Faltan credenciales CLOUDINARY_*.');

  console.log('[social] Subiendo Reel a Cloudinary...');
  const uploaded = await uploadFileToCloudinary(videoFile, 'video');

  // 1. Instagram Reel
  const igUserId = process.env.IG_USER_ID.trim();
  console.log('[social] Publicando Reel en Instagram...');
  const container = await graphPost(`${igUserId}/media`, {
    media_type: 'REELS',
    video_url: uploaded.url,
    caption: brief.caption,
    share_to_feed: 'true',
    thumb_offset: '1500',
  });
  await waitForContainerReady(container.id);
  const igPub = await graphPost(`${igUserId}/media_publish`, { creation_id: container.id });

  let permalink = null;
  try {
    const det = await graphGet(igPub.id, { fields: 'permalink' });
    permalink = det.permalink || null;
  } catch {
    // opcional
  }

  // 2. Facebook Page Video (con links clicables a la web y WhatsApp)
  let fbPostId = null;
  const fbPageId = process.env.FB_PAGE_ID?.trim();
  if (process.env.PUBLISH_TO_FACEBOOK !== 'false' && fbPageId) {
    try {
      const pageToken = await getFacebookPageToken(fbPageId);
      if (pageToken) {
        console.log('[social] Publicando también en Página de Facebook Fénix Digital...');
        const fbRes = await graphPost(
          `${fbPageId}/videos`,
          { file_url: uploaded.url, description: brief.fbCaption || brief.caption },
          pageToken
        );
        fbPostId = fbRes.id || null;
      } else {
        console.warn('[social] Facebook omitido: el token aún no tiene permiso pages_manage_posts o no devolvió Page Token.');
      }
    } catch (err) {
      console.warn(`[social] Aviso Facebook (Instagram sí publicó OK): ${err.message}`);
    }
  }

  return {
    igMediaId: igPub.id,
    fbPostId,
    permalink,
    publishedAt: new Date().toISOString(),
  };
}

// Publica HISTORIA 9:16 en Instagram (y foto en Facebook Page si se desea)
export async function publishStoryEverywhere({ filePath, brief }) {
  if (!isMetaConfigured()) throw new Error('Faltan IG_USER_ID o META_ACCESS_TOKEN.');
  if (!isCloudinaryConfigured()) throw new Error('Faltan credenciales CLOUDINARY_*.');

  console.log('[story] Subiendo Historia a Cloudinary...');
  const uploaded = await uploadFileToCloudinary(filePath, 'image');

  const igUserId = process.env.IG_USER_ID.trim();
  console.log('[story] Publicando Historia en Instagram...');
  const container = await graphPost(`${igUserId}/media`, {
    media_type: 'STORIES',
    image_url: uploaded.url,
  });
  await waitForContainerReady(container.id, { maxAttempts: 18, intervalMs: 2500 });
  const igPub = await graphPost(`${igUserId}/media_publish`, { creation_id: container.id });

  // Opcional: también publicar foto en la Página de Facebook (solo en el slot MEDIODIA para no saturar el muro de FB)
  let fbPhotoId = null;
  const fbPageId = process.env.FB_PAGE_ID?.trim();
  if (process.env.PUBLISH_TO_FACEBOOK !== 'false' && fbPageId && brief?.storySlot === 'MEDIODIA') {
    try {
      const pageToken = await getFacebookPageToken(fbPageId);
      if (pageToken) {
        const fbRes = await graphPost(
          `${fbPageId}/photos`,
          { url: uploaded.url, caption: brief.fbCaption || brief.caption },
          pageToken
        );
        fbPhotoId = fbRes.id || null;
      }
    } catch (err) {
      console.warn(`[story] Aviso Facebook: ${err.message}`);
    }
  }

  return { igMediaId: igPub.id, fbPhotoId, publishedAt: new Date().toISOString() };
}

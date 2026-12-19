export function isGeminiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function generateJsonWithGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = [...new Set([
    configured && configured !== 'gemini-2.5-flash' ? configured : 'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
  ])];

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.status === 404) {
        console.warn(`[gemini] Modelo ${model} no disponible (404), probando siguiente...`);
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        console.warn(`[gemini] Error HTTP ${res.status} (${model}): ${errText.slice(0, 200)}`);
        return null;
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      return JSON.parse(text);
    } catch (err) {
      console.warn(`[gemini] Fallback a motor local: ${err.message}`);
      return null;
    }
  }
  return null;
}

// Función en la nube (Vercel) que hace de puente con Gemini.
// La clave GEMINI_API_KEY y el código APP_ACCESS_CODE se configuran en
// Vercel > Project > Settings > Environment Variables. La app nunca ve la clave.
const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1';
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';

const json = (status, code, message) =>
  Response.json({ error: { code, message } }, { status });

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json(405, 'method', 'Solo se admite POST');

    const accessCode = process.env.APP_ACCESS_CODE;
    if (accessCode && request.headers.get('x-app-code') !== accessCode) {
      return json(401, 'bad_code', 'Código de acceso incorrecto');
    }

    const key = process.env.GEMINI_API_KEY;
    if (!key) return json(500, 'no_key', 'Falta GEMINI_API_KEY en Vercel');

    const kind = new URL(request.url).searchParams.get('kind');
    const target = kind === 'text' ? `v1beta/models/${TEXT_MODEL}` : `v1/models/${IMAGE_MODEL}`;

    let upstream;
    try {
      upstream = await fetch(`https://generativelanguage.googleapis.com/${target}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: await request.text(),
      });
    } catch (e) {
      return json(502, 'network', 'No se pudo conectar con Gemini');
    }

    // Se reenvía la respuesta tal cual (en streaming, sin límite de tamaño de la imagen)
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
};

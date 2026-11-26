// Panel de administrador: guarda el catálogo y las fotos en GitHub.
// Al guardar, Vercel vuelve a publicar la app sola (1 minuto aprox.).
// Variables en Vercel > Settings > Environment Variables:
//   ADMIN_CODE    código para entrar al panel (distinto del código de las usuarias)
//   GITHUB_TOKEN  token de GitHub con permiso "Contents: Read and write" solo en este repositorio
//   GITHUB_REPO   usuario/repositorio, p. ej. carlooshernandeztv-dot/entre-gloria-y-glo
//   GITHUB_BRANCH rama (opcional, por defecto main)
const json = (status, code, message, extra = {}) =>
  Response.json({ ok: status < 400, error: status < 400 ? undefined : { code, message }, ...extra }, { status });

const CATS = ['labial', 'sombras', 'colorete', 'base'];

function validCatalog(c) {
  if (!c || typeof c !== 'object') return 'El catálogo no es válido';
  if (!c.shades || CATS.some(k => !Array.isArray(c.shades[k]) || !c.shades[k].length)) return 'Cada categoría de maquillaje necesita al menos un tono';
  if (!Array.isArray(c.episodes) || !c.episodes.length) return 'Debe haber al menos un episodio';
  if (!c.fashion || typeof c.fashion !== 'object') return 'Falta el apartado de moda';
  for (const ep of c.episodes) {
    for (const k of CATS) if (!c.shades[k].some(s => s.id === ep.look?.[k])) return `El episodio ${ep.num} tiene un ${k} que no existe`;
    const f = c.fashion[ep.id];
    if (!f || ['prenda', 'calzado', 'complemento'].some(k => !Array.isArray(f[k]) || !f[k].length)) return `El episodio ${ep.num} necesita al menos una prenda, un calzado y un complemento`;
  }
  return null;
}

async function putFile(path, base64, message) {
  const repo = process.env.GITHUB_REPO, branch = process.env.GITHUB_BRANCH || 'main';
  const api = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'entre-gloria-y-glo-admin',
  };
  let sha;
  const cur = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers });
  if (cur.ok) sha = (await cur.json()).sha;
  const res = await fetch(api, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: base64, branch, ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(res.status === 401 || res.status === 403
      ? 'GitHub ha rechazado el token. Revisa GITHUB_TOKEN y sus permisos.'
      : res.status === 404 ? 'No se encuentra el repositorio. Revisa GITHUB_REPO.' : `GitHub: ${t.slice(0, 160)}`);
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json(405, 'method', 'Solo se admite POST');
    const code = process.env.ADMIN_CODE;
    if (!code) return json(500, 'no_admin_code', 'Falta ADMIN_CODE en Vercel');
    if (request.headers.get('x-admin-code') !== code) return json(401, 'bad_code', 'Código de administrador incorrecto');

    const action = new URL(request.url).searchParams.get('action');
    if (action === 'check') return json(200, null, null, { github: !!(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO) });
    if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPO) return json(500, 'no_github', 'Falta GITHUB_TOKEN o GITHUB_REPO en Vercel');

    let body;
    try { body = await request.json(); } catch { return json(400, 'bad_json', 'Petición no válida'); }

    try {
      if (action === 'save') {
        const err = validCatalog(body.catalog);
        if (err) return json(400, 'invalid', err);
        const text = JSON.stringify(body.catalog, null, 2);
        if (text.length > 900000) return json(400, 'too_big', 'El catálogo es demasiado grande');
        await putFile('catalog.json', Buffer.from(text, 'utf8').toString('base64'), 'Actualizar catálogo desde el panel de administrador');
        return json(200, null, null, { saved: 'catalog.json' });
      }
      if (action === 'photo') {
        const path = String(body.path || '');
        if (!/^fotos\/[a-z0-9-]+\.jpg$/.test(path)) return json(400, 'bad_path', 'Nombre de foto no válido');
        const data = String(body.data || '').replace(/^data:image\/\w+;base64,/, '');
        if (!data || data.length > 4_000_000) return json(400, 'bad_photo', 'La foto está vacía o es demasiado grande');
        await putFile(path, data, `Foto ${path} desde el panel de administrador`);
        return json(200, null, null, { saved: path });
      }
      return json(400, 'bad_action', 'Acción no válida');
    } catch (e) {
      return json(502, 'github', e.message || 'No se pudo guardar en GitHub');
    }
  },
};

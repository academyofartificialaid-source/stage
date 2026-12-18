import { listPaths, read, remove } from './_store.js';
import { isAdmin, json } from './_auth.js';

const ID = /^[0-9]{14}-[0-9a-f]{10}$/;

export async function GET(request) {
  if (!isAdmin(request)) return json({ error: 'unauthorized' }, 401);
  const metas = (await listPaths()).filter((p) => p.endsWith('.json'));
  const items = (await Promise.all(metas.map(async (p) => {
    try { return JSON.parse((await read(p)).toString('utf8')); } catch { return null; }
  }))).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at));
  return json({ items });
}

export async function DELETE(request) {
  if (!isAdmin(request)) return json({ error: 'unauthorized' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!ID.test(id)) return json({ error: 'bad_request' }, 400);
  for (const ext of ['pdf', 'docx', 'json']) await remove(`subs/${id}.${ext}`);
  return json({ ok: true });
}

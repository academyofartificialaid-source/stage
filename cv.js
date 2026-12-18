import { read } from './_store.js';
import { isAdmin, json } from './_auth.js';

const ID = /^[0-9]{14}-[0-9a-f]{10}$/;

export async function GET(request) {
  if (!isAdmin(request)) return json({ error: 'unauthorized' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!ID.test(id)) return json({ error: 'bad_request' }, 400);
  const meta = await read(`subs/${id}.json`);
  if (!meta) return json({ error: 'not_found' }, 404);
  const { cvExt, nom } = JSON.parse(meta.toString('utf8'));
  const buf = await read(`subs/${id}.${cvExt}`);
  if (!buf) return json({ error: 'not_found' }, 404);
  const type = cvExt === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const file = `CV - ${nom.replace(/[\\/:*?"<>|]/g, '').trim()}.${cvExt}`;
  return new Response(buf, {
    headers: {
      'content-type': type,
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file)}`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

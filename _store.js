// Storage for applications. On Vercel: a PRIVATE Blob store. Locally: the .data folder.
import fs from 'node:fs/promises';
import path from 'node:path';

const onVercel = Boolean(process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN);
const DIR = path.join(process.cwd(), '.data');
const safe = (p) => /^subs\/[0-9A-Za-z_.-]+\.(pdf|docx|json)$/.test(p);

export async function save(pathname, body, contentType) {
  if (!safe(pathname)) throw new Error('bad path');
  if (onVercel) {
    const { put } = await import('@vercel/blob');
    await put(pathname, body, { access: 'private', contentType });
    return;
  }
  await fs.mkdir(path.join(DIR, 'subs'), { recursive: true });
  await fs.writeFile(path.join(DIR, pathname), body);
}

export async function read(pathname) {
  if (!safe(pathname)) return null;
  if (onVercel) {
    const { get } = await import('@vercel/blob');
    const r = await get(pathname, { access: 'private' });
    if (!r || r.statusCode !== 200) return null;
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  }
  try { return await fs.readFile(path.join(DIR, pathname)); } catch { return null; }
}

export async function listPaths() {
  if (onVercel) {
    const { list } = await import('@vercel/blob');
    const out = [];
    let cursor;
    do {
      const r = await list({ prefix: 'subs/', cursor, limit: 1000 });
      out.push(...r.blobs.map((b) => b.pathname));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    return out;
  }
  try { return (await fs.readdir(path.join(DIR, 'subs'))).map((f) => 'subs/' + f); } catch { return []; }
}

export async function remove(pathname) {
  if (!safe(pathname)) return;
  if (onVercel) {
    const { del } = await import('@vercel/blob');
    await del(pathname);
    return;
  }
  await fs.rm(path.join(DIR, pathname), { force: true });
}

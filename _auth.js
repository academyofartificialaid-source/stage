import crypto from 'node:crypto';

// The admin key lives only in the ADMIN_KEY environment variable, never in the page.
export function isAdmin(request) {
  const want = process.env.ADMIN_KEY || '';
  const got = request.headers.get('x-admin-key') || '';
  if (want.length < 12 || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest();
  const b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

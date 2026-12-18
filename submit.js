import crypto from 'node:crypto';
import { save } from './_store.js';
import { json } from './_auth.js';

// Vercel refuses request bodies above ~4.5 MB; base64 adds ~37%, so the CV must stay under 3 MB.
const MAX_CV = 3 * 1024 * 1024;
const SUBJECTS = ['maths', 'francais'];
const SUBJECT_LABEL = { maths: 'Mathématiques', francais: 'Français' };
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export async function POST(request) {
  try {
    return await handle(request);
  } catch (e) {
    // Never return a non-JSON 500: always say what failed (no secrets in the message).
    console.error('submit failed', e);
    return json({ error: 'server', detail: describe(e) }, 500);
  }
}

const describe = (e) => `${e?.name || 'Error'}: ${String(e?.message || e).slice(0, 200)}`;

async function handle(request) {
  let data;
  try { data = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }
  if (data.website) return json({ ok: true }); // hidden field: only bots fill it

  const nom = clean(data.nom, 80);
  const email = clean(data.email, 120);
  const tel = clean(data.tel, 20);
  const ville = clean(data.ville, 60);
  const matiere = clean(data.matiere, 20);
  const diplome = clean(data.diplome, 120);
  const experience = clean(data.experience, 2);
  const message = clean(data.message, 1000);

  if (nom.length < 5 || !nom.includes(' ')) return json({ error: 'nom' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'email' }, 400);
  if (!/^\+?[0-9 ]{9,18}$/.test(tel)) return json({ error: 'tel' }, 400);
  if (ville.length < 2) return json({ error: 'ville' }, 400);
  if (!SUBJECTS.includes(matiere)) return json({ error: 'matiere' }, 400);
  if (diplome.length < 2) return json({ error: 'diplome' }, 400);
  if (experience !== '' && !/^[0-9]{1,2}$/.test(experience)) return json({ error: 'experience' }, 400);
  if (data.consent !== true) return json({ error: 'consent' }, 400);

  // CV: a PDF or a Word (.docx) file, sent as base64 by the page.
  const raw = String(data.cv || '');
  const m = raw.match(/^data:(application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,(.+)$/);
  if (!m || m[2].length > MAX_CV * 1.4) return json({ error: 'cv' }, 400);
  const cv = Buffer.from(m[2], 'base64');
  const isPdf = cv.slice(0, 4).toString('latin1') === '%PDF';
  const isDocx = cv[0] === 0x50 && cv[1] === 0x4b && cv[2] === 0x03 && cv[3] === 0x04;
  if (cv.length > MAX_CV || cv.length < 1000 || !(isPdf || isDocx)) return json({ error: 'cv' }, 400);
  const ext = isPdf ? 'pdf' : 'docx';
  const type = isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  // On Vercel the store must be connected (BLOB_READ_WRITE_TOKEN); say so clearly instead of a generic error.
  if (process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) return json({ error: 'storage' }, 503);

  const at = new Date().toISOString();
  const id = at.replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + crypto.randomBytes(5).toString('hex');
  const meta = {
    id, at, nom, email, tel, ville,
    matiere: SUBJECT_LABEL[matiere], diplome, experience, message,
    cvExt: ext, cvSize: cv.length,
  };
  try {
    await save(`subs/${id}.${ext}`, cv, type);
    await save(`subs/${id}.json`, JSON.stringify(meta), 'application/json');
  } catch (e) {
    console.error('save failed', e);
    return json({ error: 'server', detail: describe(e) }, 500);
  }
  return json({ ok: true });
}

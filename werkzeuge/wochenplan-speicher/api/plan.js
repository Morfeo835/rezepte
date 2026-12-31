// Gemeinsamer Speicher für den Wochenplan der Rezeptseite.
// Eine JSON-Datei im privaten Blob-Store: { "2027-01-04": { mittag: {titel, rezept?}, abend: {...} } }
import { timingSafeEqual } from 'node:crypto';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';

const DATEI = 'plan.json';
const HERKUNFT = 'https://morfeo835.github.io';

const kopfzeilen = {
  'Access-Control-Allow-Origin': HERKUNFT,
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'private, no-store',
};
const antwort = (daten, status = 200) => Response.json(daten, { status, headers: kopfzeilen });

function erlaubt(request) {
  const soll = Buffer.from(`Bearer ${process.env.PLAN_CODE}`);
  const ist = Buffer.from(request.headers.get('authorization') ?? '');
  return Boolean(process.env.PLAN_CODE) && ist.length === soll.length && timingSafeEqual(ist, soll);
}

async function lesen() {
  const r = await get(DATEI, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return { plan: {}, etag: null };
  return { plan: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag };
}

const istTag = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(t);
};

function pruefen(eingabe) {
  const { tag, mahlzeit, eintrag } = eingabe ?? {};
  if (!istTag(tag) || !['mittag', 'abend'].includes(mahlzeit)) return null;
  if (eintrag === null) return { tag, mahlzeit, eintrag };
  const titel = typeof eintrag?.titel === 'string' ? eintrag.titel.trim() : '';
  if (!titel || titel.length > 120) return null;
  const { rezept } = eintrag;
  if (rezept === undefined) return { tag, mahlzeit, eintrag: { titel } };
  if (typeof rezept !== 'string' || !/^[a-z0-9-]{1,100}$/.test(rezept)) return null;
  return { tag, mahlzeit, eintrag: { titel, rezept } };
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: kopfzeilen });
}

export async function GET(request) {
  if (!erlaubt(request)) return antwort({ fehler: 'code' }, 401);
  return antwort((await lesen()).plan);
}

export async function PUT(request) {
  if (!erlaubt(request)) return antwort({ fehler: 'code' }, 401);
  const neu = pruefen(await request.json().catch(() => null));
  if (!neu) return antwort({ fehler: 'eingabe' }, 400);

  // Beide dürfen gleichzeitig eintragen: Hat sich die Datei seit dem Lesen
  // geändert, wird neu gelesen und der eigene Eintrag noch einmal gesetzt.
  for (let versuch = 0; versuch < 6; versuch++) {
    const { plan, etag } = await lesen();
    const tag = { ...plan[neu.tag] };
    if (neu.eintrag) tag[neu.mahlzeit] = neu.eintrag;
    else delete tag[neu.mahlzeit];
    if (Object.keys(tag).length) plan[neu.tag] = tag;
    else delete plan[neu.tag];
    try {
      await put(DATEI, JSON.stringify(plan), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        cacheControlMaxAge: 60,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return antwort(plan);
    } catch (e) {
      const konflikt = e instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(e.message));
      if (!konflikt) throw e;
      await new Promise((r) => setTimeout(r, 50 + Math.random() * 200));
    }
  }
  return antwort({ fehler: 'belegt' }, 503);
}

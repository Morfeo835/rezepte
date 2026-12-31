// Wochenplan: gemeinsamer Plan für Mittag- und Abendessen
import { normal, sucheNach, vorbereiten } from './suche.js';

const API = 'https://rezepte-wochenplan.vercel.app/api/plan';
const $ = (id) => document.getElementById(id);
const BASIS = $('wp-skript').dataset.basis.replace(/\/$/, '');
const MAHLZEITEN = [['mittag', 'Mittag'], ['abend', 'Abend']];

// ---------- Zugangscode ----------
// Er kommt über den geteilten Link (#code=…) und bleibt auf dem Gerät. In der
// Adresse bleibt er stehen, damit ein Symbol auf dem Home-Bildschirm ihn behält.
function speicher(name, wert) {
  try {
    if (wert === undefined) return localStorage.getItem(name);
    localStorage.setItem(name, wert);
  } catch { /* privater Modus: dann gilt der Code nur für diesen Besuch */ }
  return wert ?? null;
}
const codeAus = (text) => text.match(/(?:#code=|^\s*)([0-9a-f]{16,64})\s*$/i)?.[1].toLowerCase() ?? '';
let code = codeAus(location.hash) || speicher('wp-code') || '';
if (code) codeMerken();

function codeMerken() {
  speicher('wp-code', code);
  history.replaceState(null, '', `#code=${code}`);
}

// ---------- Datum ----------
const schluessel = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const montag = (d) => plusTage(d, -((d.getDay() + 6) % 7));
const datum = (d, optionen) => new Intl.DateTimeFormat('de-DE', optionen).format(d);
let verschiebung = 0; // Wochen ab dieser Woche

// ---------- Plan laden und speichern ----------
let plan = {};
try { plan = JSON.parse(speicher('wp-plan')) ?? {}; } catch { /* unlesbarer Zwischenstand */ }
let stand = 0; // zählt Änderungen, damit eine alte Antwort keine neue überschreibt

async function anfrage(optionen = {}) {
  const r = await fetch(API, {
    ...optionen,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
  });
  if (r.status === 401) throw Object.assign(new Error('code'), { code: true });
  if (!r.ok) throw new Error(`Status ${r.status}`);
  return r.json();
}

function melden(text = '') {
  $('wp-meldung').textContent = text;
  $('wp-meldung').hidden = !text;
}

function uebernehmen(neu) {
  plan = neu;
  speicher('wp-plan', JSON.stringify(plan));
  melden();
  zeichnen();
}

function zugangZeigen(text) {
  code = '';
  $('wp-zugang').hidden = false;
  $('wp-tage').hidden = true;
  $('wp-extras').hidden = true;
  melden(text);
}

async function laden() {
  if (!code) return;
  const meiner = ++stand;
  try {
    const neu = await anfrage();
    if (meiner === stand) uebernehmen(neu);
  } catch (e) {
    if (meiner !== stand) return;
    if (e.code) zugangZeigen('Dieser Code passt nicht. Prüfe ihn und versuch es noch einmal.');
    else melden('Der Plan ist gerade nicht erreichbar. Du siehst den letzten bekannten Stand.');
  }
}

async function eintragen(tag, mahlzeit, eintrag) {
  const vorher = plan[tag]?.[mahlzeit] ?? null;
  const setzen = (wert) => {
    plan = { ...plan, [tag]: { ...plan[tag], [mahlzeit]: wert ?? undefined } };
    zeichnen();
  };
  const meiner = ++stand;
  setzen(eintrag);
  try {
    const neu = await anfrage({ method: 'PUT', body: JSON.stringify({ tag, mahlzeit, eintrag }) });
    if (meiner === stand) uebernehmen(neu);
  } catch (e) {
    setzen(vorher);
    if (e.code) zugangZeigen('Dieser Code passt nicht mehr.');
    else melden('Das wurde nicht gespeichert. Prüfe die Verbindung und trag es noch einmal ein.');
  }
}

// ---------- Anzeige ----------
function element(name, eigenschaften = {}, ...kinder) {
  const el = Object.assign(document.createElement(name), eigenschaften);
  el.append(...kinder);
  return el;
}

function zeichnen() {
  if (!code) return;
  const heute = new Date();
  const start = plusTage(montag(heute), verschiebung * 7);
  const ende = plusTage(start, 6);
  $('wp-zeitraum').textContent =
    `${datum(start, { day: 'numeric', month: 'short' })} – ${datum(ende, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  $('wp-heute').hidden = verschiebung === 0;

  const fokus = document.activeElement?.dataset?.platz;
  $('wp-tage').replaceChildren(...Array.from({ length: 7 }, (_, i) => {
    const d = plusTage(start, i);
    const tag = schluessel(d);
    const istHeute = tag === schluessel(heute);
    const zeilen = MAHLZEITEN.map(([mahlzeit, name]) => {
      const eintrag = plan[tag]?.[mahlzeit];
      const wann = `${name}, ${datum(d, { weekday: 'long' })}`;
      const inhalt = eintrag?.rezept
        ? element('a', { className: 'wp-gericht', href: `${BASIS}/${eintrag.rezept}/`, textContent: eintrag.titel })
        : element('span', { className: 'wp-gericht', textContent: eintrag?.titel ?? '' });
      const knopf = element('button', {
        type: 'button',
        className: eintrag ? 'wp-aendern' : 'wp-aendern wp-frei',
        textContent: eintrag ? 'Ändern' : 'Eintragen',
        ariaLabel: `${eintrag ? 'Ändern' : 'Eintragen'}: ${wann}`,
        onclick: () => auswahlOeffnen(tag, mahlzeit, wann),
      });
      knopf.dataset.platz = `${tag} ${mahlzeit}`;
      return element('li', {}, element('span', { className: 'wp-mahlzeit', textContent: name }), ...(eintrag ? [inhalt] : []), knopf);
    });
    return element('section', { className: `kategorie wp-tag${istHeute ? ' wp-ist-heute' : ''}${tag < schluessel(heute) ? ' wp-vorbei' : ''}` },
      element('h2', {}, datum(d, { weekday: 'long' }),
        element('small', { textContent: `${istHeute ? 'Heute, ' : ''}${datum(d, { day: 'numeric', month: 'long' })}` })),
      element('ul', {}, ...zeilen));
  }));
  if (fokus) document.querySelector(`[data-platz="${fokus}"]`)?.focus({ preventScroll: true });
  $('wp-zugang').hidden = true;
  $('wp-tage').hidden = false;
  $('wp-extras').hidden = false;
}

// ---------- Auswahl: Rezept oder eigene Mahlzeit ----------
const rezepte = JSON.parse($('wp-rezepte').textContent)
  .map((r) => ({ ...r, such: vorbereiten(r.suche, r.titel) }));
const suchtexte = rezepte.map((r) => r.such);
let platz = null;

function auswahlOeffnen(tag, mahlzeit, wann) {
  platz = { tag, mahlzeit };
  $('wp-auswahl-titel').textContent = wann;
  $('wp-suche').value = '';
  $('wp-leeren').hidden = !plan[tag]?.[mahlzeit];
  trefferZeigen();
  $('wp-auswahl').showModal();
  $('wp-treffer').scrollTop = 0;
  $('wp-suche').focus();
}

function waehlen(eintrag) {
  $('wp-auswahl').close();
  eintragen(platz.tag, platz.mahlzeit, eintrag);
}

// Eingetippter Text. Heißt ein Rezept genauso, wird es verknüpft.
function eigeneWaehlen() {
  const titel = $('wp-suche').value.trim();
  if (!titel) return;
  const r = rezepte.find((x) => normal(x.titel) === normal(titel) && normal(titel));
  waehlen(r ? { titel: r.titel.slice(0, 120), rezept: r.rezept } : { titel });
}

function trefferZeigen() {
  const text = $('wp-suche').value.trim();
  $('wp-eigene').hidden = !text;
  $('wp-eigene').textContent = `„${text}“ eintragen`;
  const passt = sucheNach(text, suchtexte);
  const imTitel = sucheNach(text, rezepte.map((r) => r.titelSuche ??= vorbereiten(r.titel, r.titel)));
  const treffer = rezepte.filter((r) => passt(r.such));
  if (text) treffer.sort((a, b) => imTitel(b.titelSuche) - imTitel(a.titelSuche)); // Titel vor Zutaten
  $('wp-treffer').replaceChildren(...treffer.map((r) => element('li', {},
    element('button', { type: 'button', onclick: () => waehlen({ titel: r.titel.slice(0, 120), rezept: r.rezept }) },
      r.titel, element('small', { textContent: r.kategorie })))));
}

$('wp-suche').addEventListener('input', trefferZeigen);
$('wp-suche').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    eigeneWaehlen();
  }
});
$('wp-eigene').addEventListener('click', eigeneWaehlen);
$('wp-leeren').addEventListener('click', () => waehlen(null));
$('wp-schliessen').addEventListener('click', () => $('wp-auswahl').close());

// ---------- Bedienung ----------
const blaettern = (um) => { verschiebung = um ? verschiebung + um : 0; zeichnen(); };
$('wp-zurueck').addEventListener('click', () => blaettern(-1));
$('wp-vor').addEventListener('click', () => blaettern(1));
$('wp-heute').addEventListener('click', () => blaettern(0));

$('wp-zugang').addEventListener('submit', (e) => {
  e.preventDefault();
  code = codeAus($('wp-code').value);
  if (!code) return melden('Das ist kein gültiger Code. Er besteht aus 24 Zeichen.');
  codeMerken();
  melden();
  laden();
});

async function kopieren(knopf, text) {
  const vorher = knopf.textContent;
  try {
    await navigator.clipboard.writeText(text);
    knopf.textContent = 'Kopiert';
  } catch {
    knopf.textContent = 'Kopieren nicht möglich';
  }
  setTimeout(() => { knopf.textContent = vorher; }, 2500);
}

$('wp-teilen').addEventListener('click', async (e) => {
  const knopf = e.currentTarget;
  const url = `${BASIS}/wochenplan/#code=${code}`;
  if (!navigator.share) return kopieren(knopf, url);
  try {
    await navigator.share({ title: 'Unser Wochenplan', url });
  } catch (fehler) {
    if (fehler.name !== 'AbortError') kopieren(knopf, url);
  }
});

// Das Skript liegt vor dem Tippen bereit: Safari kopiert nur direkt beim Tippen.
fetch(new URL('./widget-scriptable.js', import.meta.url), { cache: 'no-cache' })
  .then((r) => (r.ok ? r.text() : Promise.reject()))
  .then((vorlage) => {
    $('wp-kopieren').disabled = false;
    $('wp-kopieren').addEventListener('click', (e) => kopieren(e.currentTarget, vorlage.replace('HIER_CODE', code)));
  })
  .catch(() => { $('wp-kopieren').textContent = 'Widget-Code nicht erreichbar'; });

// Änderungen des anderen holen: beim Zurückkehren und jede Minute
document.addEventListener('visibilitychange', () => { if (!document.hidden) laden(); });
setInterval(() => { if (!document.hidden && !$('wp-auswahl').open) laden(); }, 60000);
window.addEventListener('hashchange', () => {
  const neu = codeAus(location.hash);
  if (neu && neu !== code) { code = neu; codeMerken(); laden(); }
});

if (code) {
  zeichnen();
  laden();
  // Am Handy gleich zum heutigen Tag, wenn er unterhalb des Bildschirms liegt
  const heute = document.querySelector('.wp-ist-heute');
  if (heute.getBoundingClientRect().bottom > innerHeight) heute.scrollIntoView({ block: 'center' });
} else zugangZeigen('');

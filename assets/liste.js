// Startseite: Suche und Kategorien
import { WORTGRUPPEN } from './woerter.js';
const suche = document.getElementById('suche');
const reiter = [...document.querySelectorAll('#kategorien .knopf')];
const sektionen = [...document.querySelectorAll('.kategorie')];
const leer = document.getElementById('leer');
let kategorie = '';

// Sucht auch nach gleichbedeutenden Wörtern in den anderen Sprachen.
// Eine Gruppe greift, wenn die Eingabe ein Wort der Gruppe ist (auch mit
// Endung wie „kartoffeln“) oder ab 5 Buchstaben der Anfang eines Wortes.
function suchbegriffe(q) {
  const begriffe = new Set([q]);
  for (const gruppe of WORTGRUPPEN) {
    const passt = gruppe.some((w) =>
      w === q ||
      (w.length >= 3 && q.startsWith(w) && q.length - w.length <= 3) ||
      (q.length >= 5 && w.startsWith(q)));
    if (passt) for (const w of gruppe) begriffe.add(w);
  }
  return [...begriffe];
}

// Wo ein Begriff im Text stehen darf:
// - ab 6 Buchstaben überall ("kartoffel" in "Süßkartoffel")
// - 4–5 Buchstaben am Wortanfang oder Wortende ("reis" in "Risottoreis",
//   aber "lamm" nicht in "Flammkuchen")
// - bis 3 Buchstaben nur als ganzes Wort ("sal" nicht in "Salat")
const B = 'a-zäöüßñéèêáíóúå';
const ENDUNG = '(?:e|en|n|s|es|er|ern)?';
const muster = new Map();
function regel(begriff) {
  if (!muster.has(begriff)) {
    const w = begriff.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    muster.set(begriff, begriff.length >= 6
      ? new RegExp(w)
      : begriff.length >= 4
        ? new RegExp(`(^|[^${B}])${w}|${w}${ENDUNG}([^${B}]|$)`)
        : new RegExp(`(^|[^${B}])${w}${ENDUNG}([^${B}]|$)`));
  }
  return muster.get(begriff);
}

function filtern() {
  const q = suche.value.trim().toLowerCase();
  const begriffe = q ? suchbegriffe(q) : [];
  let gesamt = 0;
  for (const sek of sektionen) {
    const passt = !kategorie || sek.dataset.kat === kategorie;
    let sichtbar = 0;
    for (const li of sek.querySelectorAll('li')) {
      const treffer = passt && (!q || begriffe.some((b) => regel(b).test(li.dataset.suche)));
      li.hidden = !treffer;
      if (treffer) sichtbar++;
    }
    sek.hidden = sichtbar === 0;
    gesamt += sichtbar;
  }
  leer.hidden = gesamt > 0;
}

for (const knopf of reiter) {
  knopf.addEventListener('click', () => {
    kategorie = knopf.dataset.kat;
    for (const k of reiter) k.setAttribute('aria-pressed', String(k === knopf));
    filtern();
  });
}
suche.addEventListener('input', filtern);

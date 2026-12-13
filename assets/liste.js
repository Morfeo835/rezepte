// Startseite: Suche und Kategorien
import { WORTGRUPPEN } from './woerter.js';
const suche = document.getElementById('suche');
const reiter = [...document.querySelectorAll('#kategorien .knopf')];
const sektionen = [...document.querySelectorAll('.kategorie')];
const leer = document.getElementById('leer');
let kategorie = '';

// Sucht auch nach gleichbedeutenden Wörtern in den anderen Sprachen
function suchbegriffe(q) {
  const begriffe = new Set([q]);
  if (q.length < 3) return [...begriffe];
  for (const gruppe of WORTGRUPPEN) {
    const passt = gruppe.some((w) => w === q || w.startsWith(q) || (w.length >= 4 && q.startsWith(w)));
    if (passt) for (const w of gruppe) begriffe.add(w);
  }
  return [...begriffe];
}

// Kurze Übersetzungen (z. B. "sal", "pan", "ei") nur als ganzes Wort,
// sonst würde "sal" auch "Salat" finden. Längere Wörter auch mitten im Wort,
// damit "kartoffel" die "Süßkartoffel" findet.
const BUCHSTABE = 'a-zäöüßñéèêáíóúå';
function passtBegriff(text, begriff, eingabe) {
  if (begriff === eingabe || begriff.length > 3) return text.includes(begriff);
  return new RegExp(`(^|[^${BUCHSTABE}])${begriff}(s|es)?([^${BUCHSTABE}]|$)`).test(text);
}

function filtern() {
  const q = suche.value.trim().toLowerCase();
  const begriffe = q ? suchbegriffe(q) : [];
  let gesamt = 0;
  for (const sek of sektionen) {
    const passt = !kategorie || sek.dataset.kat === kategorie;
    let sichtbar = 0;
    for (const li of sek.querySelectorAll('li')) {
      const treffer = passt && (!q || begriffe.some((b) => passtBegriff(li.dataset.suche, b, q)));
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

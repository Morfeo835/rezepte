// Startseite: Suche und Kategorien
import { sucheNach, vorbereiten } from './suche.js';
const suche = document.getElementById('suche');
const reiter = [...document.querySelectorAll('#kategorien .knopf')];
const sektionen = [...document.querySelectorAll('.kategorie')];
const leer = document.getElementById('leer');
let kategorie = '';

// Suchtext jedes Eintrags einmal vorbereiten
const eintraege = sektionen.map((sek) => ({
  sek,
  items: [...sek.querySelectorAll('li')].map((li) => ({
    li,
    ...vorbereiten(li.dataset.suche, li.textContent),
  })),
}));

function filtern() {
  const passtZurSuche = sucheNach(suche.value, eintraege.flatMap(({ items }) => items));

  let gesamt = 0;
  for (const { sek, items } of eintraege) {
    const passt = !kategorie || sek.dataset.kat === kategorie;
    let sichtbar = 0;
    for (const item of items) {
      const treffer = passt && passtZurSuche(item);
      item.li.hidden = !treffer;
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

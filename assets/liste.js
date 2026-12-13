// Startseite: Suche und Kategorien
const suche = document.getElementById('suche');
const reiter = [...document.querySelectorAll('#kategorien .knopf')];
const sektionen = [...document.querySelectorAll('.kategorie')];
const leer = document.getElementById('leer');
let kategorie = '';

function filtern() {
  const q = suche.value.trim().toLowerCase();
  let gesamt = 0;
  for (const sek of sektionen) {
    const passt = !kategorie || sek.dataset.kat === kategorie;
    let sichtbar = 0;
    for (const li of sek.querySelectorAll('li')) {
      const treffer = passt && (!q || li.dataset.suche.includes(q));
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

// Rezeptseite: Portionen umrechnen, Zutaten abhaken, Bring, Kochmodus

const rezept = document.getElementById('rezept');
const basis = parseFloat(rezept.dataset.portionen) || 1;
let aktuell = basis;

const zutaten = [...document.querySelectorAll('#zutatenliste .zutat')];
const anzahlEl = document.getElementById('anzahl');
const textEl = document.getElementById('portion-text');
const mehrzahl = textEl.textContent;
const EINZAHL = { Personen: 'Person', Portionen: 'Portion', Gläser: 'Glas', personas: 'persona', raciones: 'ración', servings: 'serving', people: 'person' };

// ---------- Mengen ----------

const BRUCH = { 25: '¼', 50: '½', 75: '¾' };
const mitKomma = (x) => String(x).replace('.', ',');

function formatiere(x, einheit = '') {
  const e = einheit.toLowerCase();
  if (e === 'g' || e === 'ml') {
    if (x >= 100) return String(Math.round(x / 5) * 5);
    if (x >= 10) return String(Math.round(x));
    return mitKomma(Math.round(x * 10) / 10);
  }
  if (e === 'kg' || e === 'l') return mitKomma(Math.round(x * 100) / 100);
  if (x >= 10) return String(Math.round(x));
  const viertel = Math.round(x * 4) / 4 || 0.25;
  const ganz = Math.floor(viertel);
  const rest = Math.round((viertel - ganz) * 100);
  return rest ? (ganz || '') + BRUCH[rest] : String(ganz);
}

function aktualisiere() {
  const faktor = aktuell / basis;
  anzahlEl.textContent = formatiere(aktuell);
  textEl.textContent = aktuell === 1 && EINZAHL[mehrzahl] ? EINZAHL[mehrzahl] : mehrzahl;
  for (const li of zutaten) {
    const menge = parseFloat(li.dataset.menge);
    const einheit = li.dataset.einheit || '';
    li.querySelector('.menge').textContent = isNaN(menge)
      ? einheit
      : formatiere(menge * faktor, einheit) + (einheit ? ' ' + einheit : '');
  }
}

const schritt = () => (basis === 1 ? 0.5 : 1);
document.getElementById('mehr').addEventListener('click', () => { aktuell += schritt(); aktualisiere(); });
document.getElementById('weniger').addEventListener('click', () => {
  if (aktuell - schritt() > 0) aktuell -= schritt();
  aktualisiere();
});

for (const li of zutaten) {
  li.addEventListener('click', () => li.classList.toggle('erledigt'));
}

// ---------- Bring ----------
// Bring liest die Zutaten selbst aus den Rezeptdaten (JSON-LD) dieser Seite.

document.getElementById('bring').addEventListener('click', (ev) => {
  ev.preventDefault();
  const ziel = new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
  ziel.search = new URLSearchParams({
    url: location.origin + location.pathname,
    source: 'web',
    baseQuantity: basis,
    requestedQuantity: aktuell,
  });
  location.href = ziel;
});

aktualisiere();

// ---------- Kochmodus ----------

const schritte = [...document.querySelectorAll('.zubereitung ol > li')];
const dialog = document.getElementById('kochmodus');
const startKnopf = document.getElementById('km-start');

if (schritte.length && dialog.showModal) {
  startKnopf.hidden = false;

  const el = (id) => document.getElementById(id);
  const nummerEl = el('km-nummer');
  const textSchritt = el('km-text');
  const fortschrittEl = el('km-fortschritt');
  const timerKnoepfe = el('km-timerknoepfe');
  const zurueck = el('km-zurueck');
  const weiter = el('km-weiter');
  let index = 0;
  let wachhalter = null;

  // Bildschirm anlassen, solange der Kochmodus offen ist
  async function wachHalten() {
    try { wachhalter = await navigator.wakeLock?.request('screen'); } catch { /* nicht verfügbar */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (dialog.open && document.visibilityState === 'visible') wachHalten();
  });

  function zeige(i) {
    index = Math.max(0, Math.min(schritte.length - 1, i));
    nummerEl.textContent = index + 1;
    textSchritt.innerHTML = schritte[index].innerHTML;
    fortschrittEl.textContent = `Schritt ${index + 1} von ${schritte.length}`;
    zurueck.disabled = index === 0;
    weiter.textContent = index === schritte.length - 1 ? 'Fertig' : 'Weiter';
    timerKnoepfe.replaceChildren(...findeDauern(schritte[index].textContent).map(timerKnopf));
  }

  function zutatenKopieren() {
    el('km-zutaten-titel').textContent = `Zutaten für ${anzahlEl.textContent} ${textEl.textContent}`;
    const liste = el('km-zutatenliste');
    liste.replaceChildren(...[...document.getElementById('zutatenliste').children].map((orig) => {
      const kopie = orig.cloneNode(true);
      if (orig.classList.contains('zutat')) {
        kopie.addEventListener('click', () => {
          orig.classList.toggle('erledigt');
          kopie.classList.toggle('erledigt');
        });
      }
      return kopie;
    }));
  }

  startKnopf.addEventListener('click', () => {
    zutatenKopieren();
    zeige(index);
    dialog.showModal();
    wachHalten();
  });
  el('km-beenden').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { wachhalter?.release(); wachhalter = null; });

  zurueck.addEventListener('click', () => zeige(index - 1));
  weiter.addEventListener('click', () => (index === schritte.length - 1 ? dialog.close() : zeige(index + 1)));

  dialog.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') zeige(index + 1);
    if (ev.key === 'ArrowLeft') zeige(index - 1);
  });

  // Wischen
  let startX = null;
  const flaeche = el('km-schritt');
  flaeche.addEventListener('pointerdown', (ev) => { startX = ev.clientX; });
  flaeche.addEventListener('pointerup', (ev) => {
    if (startX === null) return;
    const dx = ev.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 60) zeige(index + (dx < 0 ? 1 : -1));
  });
}

// ---------- Timer ----------
// Erkennt Zeitangaben wie „10 Minuten“, „2–3 Min.“, „1½ Stunden“, „45 minutes“, „15 minutos“.

const ZAHLWORT = {
  ein: 1, eine: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, acht: 8, zehn: 10, fünfzehn: 15, zwanzig: 20, dreißig: 30,
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30,
  un: 1, una: 1, dos: 2, tres: 3, cinco: 5, diez: 10, quince: 15, veinte: 20,
};
const MINUTE = /^(min|minute|minuten|minutes|mins|minuto|minutos|minuter)\.?$/i;
const STUNDE = /^(std|stunde|stunden|hour|hours|hr|hrs|hora|horas|timme|timmar)\.?$/i;
const MUSTER = /(?<![\wäöüßñ])(\d+(?:[.,]\d+)?|\d*[½¼¾]|[a-zäöüßñ]+)(?:\s*[–-]\s*|\s+(?:bis|to|a)\s+)?(\d+(?:[.,]\d+)?)?\s*(min(?:uten?|utes?|s|utos?|uter)?\.?|std\.?|stunden?|hours?|hrs?|horas?|timm(?:e|ar))(?![a-zäöü])/gi;

function zahl(wort) {
  const w = wort.toLowerCase();
  if (w in ZAHLWORT) return ZAHLWORT[w];
  const m = w.match(/^(\d*)([½¼¾])$/);
  if (m) return (parseInt(m[1] || '0', 10)) + { '½': 0.5, '¼': 0.25, '¾': 0.75 }[m[2]];
  const n = parseFloat(w.replace(',', '.'));
  return isNaN(n) ? null : n;
}

function dauerText(minuten) {
  const h = Math.floor(minuten / 60);
  const min = Math.round(minuten % 60);
  if (!h) return `${min} Min.`;
  return min ? `${h} Std. ${min} Min.` : `${h} Std.`;
}

function findeDauern(text) {
  const gefunden = new Map();
  for (const m of text.matchAll(MUSTER)) {
    const von = zahl(m[1]);
    if (!von) continue;
    const einheit = m[3];
    const faktor = STUNDE.test(einheit) ? 60 : MINUTE.test(einheit) ? 1 : null;
    if (!faktor) continue;
    const minuten = von * faktor;
    const label = m[2] && /^\d/.test(m[1])
      ? `${m[1]}–${m[2]} ${faktor === 60 ? 'Std.' : 'Min.'}`
      : dauerText(minuten);
    if (!gefunden.has(minuten)) gefunden.set(minuten, label);
  }
  return [...gefunden].map(([minuten, label]) => ({ minuten, label }));
}

const timer = [];
let ton = null;

function timerKnopf({ minuten, label }) {
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'km-timerknopf';
  knopf.textContent = `${label} Timer`;
  knopf.addEventListener('click', () => {
    ton ??= new AudioContext();
    timer.push({ label, ende: Date.now() + minuten * 60000, fertig: false });
    zeichneTimer();
  });
  return knopf;
}

function piepen() {
  if (!ton) return;
  for (let i = 0; i < 3; i++) {
    const osz = ton.createOscillator();
    const laut = ton.createGain();
    osz.frequency.value = 880;
    laut.gain.setValueAtTime(0.3, ton.currentTime + i * 0.4);
    laut.gain.setValueAtTime(0, ton.currentTime + i * 0.4 + 0.25);
    osz.connect(laut).connect(ton.destination);
    osz.start(ton.currentTime + i * 0.4);
    osz.stop(ton.currentTime + i * 0.4 + 0.3);
  }
  navigator.vibrate?.([300, 150, 300, 150, 300]);
}

const zweistellig = (n) => String(n).padStart(2, '0');

function zeichneTimer() {
  const jetzt = Date.now();
  const eintraege = timer.map((t, i) => {
    const rest = Math.max(0, Math.round((t.ende - jetzt) / 1000));
    if (rest === 0 && !t.fertig) { t.fertig = true; piepen(); }
    const h = Math.floor(rest / 3600);
    const anzeige = t.fertig ? 'fertig' : (h ? `${h}:` : '') + `${zweistellig(Math.floor(rest / 60) % 60)}:${zweistellig(rest % 60)}`;
    return { i, t, anzeige };
  });
  for (const leiste of document.querySelectorAll('.km-timerleiste, .timerleiste-seite')) {
    leiste.replaceChildren(...eintraege.map(({ i, t, anzeige }) => {
      const knopf = document.createElement('button');
      knopf.type = 'button';
      knopf.className = 'timer' + (t.fertig ? ' timer-fertig' : '');
      knopf.innerHTML = `<span class="timer-zeit">${anzeige}</span> <span class="timer-label">${t.label}</span>`;
      knopf.title = 'Timer entfernen';
      knopf.setAttribute('aria-label', `${t.label} Timer: ${anzeige}. Antippen zum Entfernen.`);
      knopf.addEventListener('click', () => { timer.splice(i, 1); zeichneTimer(); });
      return knopf;
    }));
  }
  document.title = timer.some((t) => t.fertig) ? '⏰ Timer fertig' : document.title.replace('⏰ Timer fertig', rezeptTitel);
}

const rezeptTitel = document.title;
setInterval(() => { if (timer.length) zeichneTimer(); }, 1000);

// Suche über Titel und Zutaten, für die Startseite und den Wochenplan
import { WORTGRUPPEN } from './woerter.js';

// Schreibweise vereinheitlichen: Akzente und Umlaute weg ("Crème" = "creme",
// "Käse" = "kase" = "kaese"), ß = ss, Bindestriche und Satzzeichen wie Leerzeichen.
export function normal(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe') // "Bœuf" = "Boeuf"
    .replace(/æ/g, 'ae')
    .replace(/([aou])e/g, '$1') // "kaese" = "käse", auf beiden Seiten gleich
    .replace(/[^a-z0-9½¼¾]+/g, ' ')
    .trim();
}

const GRUPPEN = WORTGRUPPEN.map((g) => g.map(normal));

// Sucht auch nach gleichbedeutenden Wörtern in den anderen Sprachen.
// Eine Gruppe greift, wenn die Eingabe ein Wort der Gruppe ist (auch mit
// Endung wie „kartoffeln“) oder ab 5 Buchstaben der Anfang eines Wortes.
const ENDUNGEN = ['e', 'en', 'n', 's', 'es', 'er', 'ern', 'chen'];
function suchbegriffe(q) {
  const begriffe = new Set([q]);
  for (const gruppe of GRUPPEN) {
    const passt = gruppe.some((w) =>
      w === q ||
      (w.length >= 3 && q.startsWith(w) && ENDUNGEN.includes(q.slice(w.length))) ||
      (q.length >= 5 && w.startsWith(q)) ||
      tippfehler(q, w));
    if (passt) for (const w of gruppe) begriffe.add(w);
  }
  return [...begriffe];
}

// Wo ein Begriff im Text stehen darf:
// - ab 6 Buchstaben überall ("kartoffel" in "Süßkartoffel")
// - 4–5 Buchstaben am Wortanfang oder Wortende ("reis" in "Risottoreis",
//   aber "lamm" nicht in "Flammkuchen")
// - bis 3 Buchstaben nur als ganzes Wort ("sal" nicht in "Salat")
const ENDUNG = '(?:e|en|n|s|es|er|ern)?';
const muster = new Map();
function regel(begriff) {
  if (!muster.has(begriff)) {
    const w = begriff.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    muster.set(begriff, begriff.length >= 6
      ? new RegExp(w)
      : begriff.length >= 4
        ? new RegExp(`(^|[^a-z])${w}|${w}${ENDUNG}([^a-z]|$)`)
        : new RegExp(`(^|[^a-z])${w}${ENDUNG}([^a-z]|$)`));
  }
  return muster.get(begriff);
}

// Kleine Tippfehler: ein Buchstabe zu viel, zu wenig, falsch oder vertauscht
// (ab 6 Buchstaben), zwei Fehler ab 10 Buchstaben. Verglichen wird mit dem
// Wortanfang gleicher Länge, damit "kartofel" auch "Kartoffeln" findet.
function abstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorvorher = null;
  let vorher = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const zeile = [i];
    let kleinster = i;
    for (let j = 1; j <= b.length; j++) {
      const kosten = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(vorher[j] + 1, zeile[j - 1] + 1, vorher[j - 1] + kosten);
      if (vorvorher && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, vorvorher[j - 2] + 1);
      }
      zeile.push(d);
      kleinster = Math.min(kleinster, d);
    }
    if (kleinster > max) return max + 1;
    vorvorher = vorher;
    vorher = zeile;
  }
  return vorher[b.length];
}

function tippfehler(q, wort) {
  if (q.length < 6 || wort.length < 5) return false;
  const max = q.length >= 10 ? 2 : 1;
  for (const laenge of [q.length - 1, q.length, q.length + 1]) {
    if (laenge > wort.length || laenge < 5) continue;
    if (abstand(q, wort.slice(0, laenge), max) <= max) return true;
  }
  return false;
}

// Während des Tippens zählen auch Wortanfänge ("Bœ" findet "Bœuf"), im Titel
// immer, bei den Zutaten nur, wenn sonst nichts passt ("sal" soll nicht jeden
// Salat finden). Mehrere Wörter dürfen in beliebiger Reihenfolge stehen.
function beginntMit(woerter, q) {
  return q.split(' ').every((teil) => woerter.some((w) => w.startsWith(teil)));
}

// Suchtext eines Rezepts einmal vorbereiten
export function vorbereiten(suchtext, titel) {
  const text = normal(suchtext);
  return { text, woerter: [...new Set(text.split(' '))], titel: normal(titel).split(' ') };
}

// Liefert die Prüfung, welche der vorbereiteten Einträge zur Eingabe passen
export function sucheNach(eingabe, eintraege) {
  const q = normal(eingabe);
  const begriffe = q ? suchbegriffe(q) : [];
  const passt = ({ text, woerter, titel }) => !q ||
    begriffe.some((b) => regel(b).test(text)) ||
    (!q.includes(' ') && woerter.some((w) => tippfehler(q, w))) ||
    beginntMit(titel, q);
  return eintraege.some(passt) ? passt : ({ woerter }) => beginntMit(woerter, q);
}

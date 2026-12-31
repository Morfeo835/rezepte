// Wochenplan-Widget für die App Scriptable (iPhone und iPad)
const CODE = 'HIER_CODE';
const API = 'https://rezepte-wochenplan.vercel.app/api/plan';
const SEITE = 'https://morfeo835.github.io/rezepte/wochenplan/#code=' + CODE;

const farbe = (hell, dunkel) => Color.dynamic(new Color(hell), new Color(dunkel));
const GRUND = farbe('#FFFEFA', '#26332C');
const TINTE = farbe('#1E2B45', '#F4F3EC');
const LEISE = farbe('#596173', '#B4C2B9');
const ROT = farbe('#C8323C', '#FF8A8F');

// Plan holen. Ohne Netz gilt der letzte gespeicherte Stand.
async function planLaden() {
  const dateien = FileManager.local();
  const pfad = dateien.joinPath(dateien.documentsDirectory(), 'wochenplan.json');
  try {
    const anfrage = new Request(API);
    anfrage.headers = { Authorization: 'Bearer ' + CODE };
    anfrage.timeoutInterval = 15;
    const plan = await anfrage.loadJSON();
    if (anfrage.response.statusCode !== 200) throw new Error('Status ' + anfrage.response.statusCode);
    dateien.writeString(pfad, JSON.stringify(plan));
    return plan;
  } catch (e) {
    return dateien.fileExists(pfad) ? JSON.parse(dateien.readString(pfad)) : null;
  }
}

const HEUTE = new Date();
function tagPlus(n) {
  const d = new Date(HEUTE.getFullYear(), HEUTE.getMonth(), HEUTE.getDate() + n);
  const zwei = (z) => String(z).padStart(2, '0');
  return {
    d,
    schluessel: d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate()),
    name: n === 0 ? 'Heute' : n === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', { weekday: 'long' }),
    kurz: d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', ''),
  };
}
const gericht = (plan, tag, mahlzeit) => plan[tag.schluessel]?.[mahlzeit]?.titel;

function text(ziel, inhalt, schrift, f, zeilen = 1) {
  const t = ziel.addText(inhalt);
  t.font = schrift;
  t.textColor = f;
  t.lineLimit = zeilen;
  return t;
}

// Ein Tag mit beiden Mahlzeiten untereinander (klein und mittel)
function tagesblock(ziel, plan, tag) {
  text(ziel, tag.name, Font.boldSystemFont(15), ROT);
  for (const [mahlzeit, name] of [['mittag', 'Mittag'], ['abend', 'Abend']]) {
    ziel.addSpacer(6);
    const titel = gericht(plan, tag, mahlzeit);
    text(ziel, name, Font.systemFont(12), LEISE);
    text(ziel, titel ?? 'offen', titel ? Font.semiboldSystemFont(14) : Font.systemFont(14), titel ? TINTE : LEISE, 2);
  }
  ziel.addSpacer();
}

// Sieben Tage, je eine Zeile pro Tag (groß)
function woche(w, plan) {
  text(w, 'Wochenplan', Font.boldSystemFont(16), ROT);
  for (let i = 0; i < 7; i++) {
    const tag = tagPlus(i);
    w.addSpacer(i ? 5 : 8);
    const zeile = w.addStack();
    zeile.topAlignContent();
    const links = zeile.addStack();
    links.size = new Size(42, 36);
    links.layoutVertically();
    text(links, tag.kurz, Font.boldSystemFont(14), i ? TINTE : ROT);
    text(links, tag.d.getDate() + '.' + (tag.d.getMonth() + 1) + '.', Font.systemFont(12), LEISE);
    links.addSpacer();
    const rechts = zeile.addStack();
    rechts.layoutVertically();
    for (const [mahlzeit, name] of [['mittag', 'Mittag'], ['abend', 'Abend']]) {
      const titel = gericht(plan, tag, mahlzeit);
      const reihe = rechts.addStack();
      reihe.centerAlignContent();
      const spalte = reihe.addStack();
      spalte.size = new Size(48, 18);
      text(spalte, name, Font.systemFont(12), LEISE);
      spalte.addSpacer();
      text(reihe, titel ?? 'offen', titel ? Font.mediumSystemFont(14) : Font.systemFont(14), titel ? TINTE : LEISE);
      reihe.addSpacer();
    }
  }
  w.addSpacer();
}

function bauen(plan, groesse) {
  const w = new ListWidget();
  w.url = SEITE;
  w.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
  if (groesse === 'accessoryRectangular') { // Sperrbildschirm
    const tag = tagPlus(0);
    for (const [mahlzeit, name] of [['mittag', 'Mittag'], ['abend', 'Abend']]) {
      const t = w.addText(name + ': ' + ((plan && gericht(plan, tag, mahlzeit)) || 'offen'));
      t.font = Font.mediumSystemFont(13);
      t.lineLimit = 2;
    }
    return w;
  }
  w.backgroundColor = GRUND;
  w.setPadding(14, 14, 12, 14);
  if (!plan) {
    text(w, 'Wochenplan', Font.boldSystemFont(15), ROT);
    w.addSpacer(6);
    text(w, 'Gerade nicht erreichbar. Tippe, um den Plan zu öffnen.', Font.systemFont(13), TINTE, 4);
    w.addSpacer();
  } else if (groesse === 'large' || groesse === 'extraLarge') {
    woche(w, plan);
  } else if (groesse === 'medium') {
    const zeile = w.addStack();
    zeile.topAlignContent();
    for (const i of [0, 1]) {
      if (i) zeile.addSpacer(14);
      const spalte = zeile.addStack();
      spalte.layoutVertically();
      spalte.size = new Size(136, 0);
      tagesblock(spalte, plan, tagPlus(i));
    }
  } else {
    tagesblock(w, plan, tagPlus(0));
  }
  return w;
}

const groesse = config.widgetFamily ?? 'large';
const widget = bauen(await planLaden(), groesse);
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();

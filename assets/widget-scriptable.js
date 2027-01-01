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

const MAHLZEITEN = [['mittag', 'Mittag'], ['abend', 'Abend']];
const RAND = 13;

// Kantenlänge des kleinen Widgets, je nach iPhone. Daraus folgen alle Maße.
function kante() {
  const s = Device.screenSize();
  const breite = Math.min(s.width, s.height);
  const hoehe = Math.max(s.width, s.height);
  if (breite >= 700) return 155; // iPad
  if (breite <= 320) return 141;
  if (breite <= 375) return hoehe <= 667 ? 148 : 155;
  return breite < 414 ? 158 : 169;
}
const KANTE = kante();
const INNEN = KANTE - 2 * RAND;

function text(ziel, inhalt, schrift, f, zeilen = 1) {
  const t = ziel.addText(inhalt);
  t.font = schrift;
  t.textColor = f;
  t.lineLimit = zeilen;
  t.minimumScaleFactor = 0.7;
  return t;
}

// Zeilenzahl bei einer Schriftgröße, geschätzt
function zeilenzahl(inhalt, groesse, breite) {
  const proZeile = Math.floor(breite / (groesse * 0.56));
  let zeilen = 1;
  let belegt = 0;
  for (const wort of inhalt.split(/\s+|(?<=-)/)) {
    if (belegt && belegt + 1 + wort.length > proZeile) {
      zeilen++;
      belegt = wort.length;
    } else {
      belegt += (belegt ? 1 : 0) + wort.length;
    }
  }
  return zeilen;
}

// Größte gemeinsame Schrift für beide Namen. Unter 16 Punkt geht es nur, wenn
// ein einzelnes Wort sonst nicht in die Zeile passt, lieber wird gekürzt.
function passend(namen, breite, hoehe) {
  const laengstes = Math.max(...namen.flatMap((n) => n.split(/\s+|(?<=-)/)).map((w) => w.length));
  const g = Math.min(26, Math.max(14, Math.floor(breite / (laengstes * 0.56))));
  for (let i = g; i >= Math.min(g, 16); i--) {
    const zeilen = namen.map((n) => zeilenzahl(n, i, breite));
    if ((zeilen[0] + zeilen[1]) * i * 1.2 <= hoehe) return { g: i, zeilen };
  }
  const klein = Math.min(g, 16);
  const gesamt = Math.floor(hoehe / (klein * 1.2));
  const [x, y] = namen.map((n) => zeilenzahl(n, klein, breite));
  const erste = Math.min(x, Math.max(Math.floor(gesamt / 2), gesamt - y));
  return { g: klein, zeilen: [erste, gesamt - erste] };
}

// Ein Tag: zwei Mahlzeiten, gleichmäßig über die Höhe verteilt (klein und mittel)
function tagesblock(ziel, plan, tag, breite) {
  const titel = MAHLZEITEN.map(([mahlzeit]) => gericht(plan, tag, mahlzeit));
  const { g, zeilen } = passend(titel.map((t) => t ?? 'offen'), breite, INNEN - 2 * 18 - 4);
  ziel.addSpacer();
  MAHLZEITEN.forEach(([, name], i) => {
    text(ziel, tag.name + ' ' + name, Font.boldSystemFont(15), ROT);
    text(ziel, titel[i] ?? 'offen', titel[i] ? Font.semiboldSystemFont(g) : Font.systemFont(g), titel[i] ? TINTE : LEISE, zeilen[i]);
    ziel.addSpacer();
  });
}

// Sieben Tage, je zwei Zeilen pro Tag (groß)
function woche(w, plan) {
  const f = Math.min(KANTE / 158, 1.05);
  const hoch = Math.floor(21 * f);
  for (let i = 0; i < 7; i++) {
    const tag = tagPlus(i);
    if (i) w.addSpacer();
    const zeile = w.addStack();
    zeile.topAlignContent();
    const links = zeile.addStack();
    links.size = new Size(44, 2 * hoch);
    links.layoutVertically();
    text(links, tag.kurz, Font.boldSystemFont(17 * f), i ? TINTE : ROT);
    text(links, tag.d.getDate() + '.' + (tag.d.getMonth() + 1) + '.', Font.systemFont(13 * f), LEISE);
    links.addSpacer();
    const rechts = zeile.addStack();
    rechts.layoutVertically();
    for (const [mahlzeit, name] of MAHLZEITEN) {
      const titel = gericht(plan, tag, mahlzeit);
      const reihe = rechts.addStack();
      reihe.centerAlignContent();
      const spalte = reihe.addStack();
      spalte.size = new Size(52, hoch);
      text(spalte, name, Font.systemFont(14 * f), LEISE);
      spalte.addSpacer();
      text(reihe, titel ?? 'offen', titel ? Font.semiboldSystemFont(17 * f) : Font.systemFont(17 * f), titel ? TINTE : LEISE);
      reihe.addSpacer();
    }
  }
}

function bauen(plan, groesse) {
  const w = new ListWidget();
  w.url = SEITE;
  w.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
  if (groesse === 'accessoryRectangular') { // Sperrbildschirm
    for (const [mahlzeit, name] of MAHLZEITEN) {
      const t = w.addText(name + ': ' + ((plan && gericht(plan, tagPlus(0), mahlzeit)) || 'offen'));
      t.font = Font.semiboldSystemFont(14);
      t.lineLimit = 2;
      t.minimumScaleFactor = 0.75;
    }
    return w;
  }
  w.backgroundColor = GRUND;
  w.setPadding(RAND, RAND + 1, RAND, RAND + 1);
  if (!plan) {
    text(w, 'Wochenplan', Font.boldSystemFont(17), ROT);
    w.addSpacer(6);
    text(w, 'Gerade nicht erreichbar. Tippe, um den Plan zu öffnen.', Font.systemFont(16), TINTE, 5);
    w.addSpacer();
  } else if (groesse === 'large' || groesse === 'extraLarge') {
    woche(w, plan);
  } else if (groesse === 'medium') {
    const breite = Math.floor(KANTE - 14);
    const zeile = w.addStack();
    zeile.topAlignContent();
    for (const i of [0, 1]) {
      if (i) zeile.addSpacer();
      const spalte = zeile.addStack();
      spalte.layoutVertically();
      spalte.size = new Size(breite, INNEN);
      tagesblock(spalte, plan, tagPlus(i), breite);
    }
  } else {
    tagesblock(w, plan, tagPlus(0), INNEN - 2);
  }
  return w;
}

const groesse = config.widgetFamily ?? 'large';
const widget = bauen(await planLaden(), groesse);
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();

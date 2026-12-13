/* Rezeptseite. Nur ES5, damit es auch in Safari 9 (iPad 2) läuft:
   kein let/const, keine Pfeilfunktionen, keine Template-Strings. */
(function () {
  var rezept = document.getElementById('rezept');
  if (!rezept) { return; }

  var basis = parseFloat(rezept.getAttribute('data-portionen')) || 1;
  var aktuell = basis;
  var anzahlEl = document.getElementById('anzahl');
  var zutaten = document.querySelectorAll ? document.querySelectorAll('.zutat') : [];
  var BRUCH = { 25: '¼', 50: '½', 75: '¾' };
  var FEIN = { 'g': 1, 'ml': 1 };
  var DEZIMAL = { 'kg': 1, 'l': 1 };

  function mitKomma(x) {
    return String(x).replace('.', ',');
  }

  function formatiere(x, einheit) {
    var e = (einheit || '').toLowerCase();
    if (FEIN[e]) {
      if (x >= 100) { return String(Math.round(x / 5) * 5); }
      if (x >= 10) { return String(Math.round(x)); }
      return mitKomma(Math.round(x * 10) / 10);
    }
    if (DEZIMAL[e]) {
      return mitKomma(Math.round(x * 100) / 100);
    }
    if (x >= 10) { return String(Math.round(x)); }
    var viertel = Math.round(x * 4) / 4;
    if (viertel === 0) { viertel = 0.25; }
    var ganz = Math.floor(viertel);
    var rest = Math.round((viertel - ganz) * 100);
    if (rest === 0) { return String(ganz); }
    return (ganz > 0 ? ganz : '') + BRUCH[rest];
  }

  var textEl = document.getElementById('portion-text');
  var mehrzahl = textEl.textContent;
  var EINZAHL = { 'Personen': 'Person', 'Portionen': 'Portion', 'Gläser': 'Glas', 'Stück': 'Stück' };

  function aktualisiere() {
    var faktor = aktuell / basis;
    anzahlEl.textContent = formatiere(aktuell, '');
    textEl.textContent = (aktuell === 1 && EINZAHL[mehrzahl]) ? EINZAHL[mehrzahl] : mehrzahl;
    for (var i = 0; i < zutaten.length; i++) {
      var li = zutaten[i];
      var menge = parseFloat(li.getAttribute('data-menge'));
      var einheit = li.getAttribute('data-einheit') || '';
      var ziel = li.querySelector('.menge');
      if (isNaN(menge)) {
        ziel.textContent = einheit;
      } else {
        ziel.textContent = formatiere(menge * faktor, einheit) + (einheit ? ' ' + einheit : '');
      }
    }
  }

  function schritt() {
    if (basis === 1 || basis === 2) { return basis === 1 ? 0.5 : 1; }
    return 1;
  }

  document.getElementById('mehr').onclick = function () {
    aktuell = aktuell + schritt();
    aktualisiere();
  };
  document.getElementById('weniger').onclick = function () {
    if (aktuell - schritt() > 0) { aktuell = aktuell - schritt(); }
    aktualisiere();
  };

  for (var i = 0; i < zutaten.length; i++) {
    zutaten[i].onclick = function () {
      if (this.className.indexOf('erledigt') === -1) {
        this.className = this.className + ' erledigt';
      } else {
        this.className = this.className.replace(' erledigt', '');
      }
    };
  }

  // Bring: Bring liest die Zutaten selbst aus den Rezeptdaten dieser Seite.
  var bring = document.getElementById('bring');
  var hinweis = document.getElementById('bring-hinweis');
  var altesIOS = /OS [5-9]_\d/.test(navigator.userAgent) && /iPad|iPhone/.test(navigator.userAgent);
  if (altesIOS) {
    hinweis.textContent = 'Auf diesem Gerät läuft die Bring-App nicht. Öffne das Rezept auf dem Handy.';
  }
  bring.onclick = function () {
    var seite = location.protocol + '//' + location.host + location.pathname;
    var ziel = 'https://api.getbring.com/rest/bringrecipes/deeplink' +
      '?url=' + encodeURIComponent(seite) +
      '&source=web' +
      '&baseQuantity=' + encodeURIComponent(basis) +
      '&requestedQuantity=' + encodeURIComponent(aktuell);
    location.href = ziel;
    return false;
  };

  aktualisiere();
})();

/* Startseite: Suche und Kategorien. Nur ES5 (Safari 9). */
(function () {
  var suche = document.getElementById('suche');
  var knoepfe = document.querySelectorAll('#kategorien .knopf');
  var sektionen = document.querySelectorAll('.kategorie');
  var kat = '';
  var leer = document.getElementById('leer');

  function filtern() {
    var gesamt = 0;
    var q = suche.value.toLowerCase().replace(/^\s+|\s+$/g, '');
    for (var s = 0; s < sektionen.length; s++) {
      var sek = sektionen[s];
      var passtKat = !kat || sek.getAttribute('data-kat') === kat;
      var eintraege = sek.querySelectorAll('li');
      var sichtbar = 0;
      for (var i = 0; i < eintraege.length; i++) {
        var treffer = passtKat && (!q || eintraege[i].getAttribute('data-suche').indexOf(q) !== -1);
        eintraege[i].className = treffer ? '' : 'versteckt';
        if (treffer) { sichtbar++; }
      }
      sek.className = sichtbar ? 'kategorie' : 'kategorie versteckt';
      gesamt += sichtbar;
    }
    leer.className = gesamt ? 'leer versteckt' : 'leer';
  }

  for (var k = 0; k < knoepfe.length; k++) {
    knoepfe[k].onclick = function () {
      kat = this.getAttribute('data-kat');
      for (var j = 0; j < knoepfe.length; j++) { knoepfe[j].className = 'knopf'; }
      this.className = 'knopf aktiv';
      filtern();
    };
  }
  suche.oninput = filtern;
  suche.onkeyup = filtern;
})();

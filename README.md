# Rezepte

Meine Rezeptsammlung als Webseite: https://morfeo835.github.io/rezepte/

- Mengen auf andere Portionszahlen umrechnen (+ / −)
- Zutaten antippen = schon vorhanden (durchgestrichen)
- „Zutaten in Bring“ übergibt das Rezept an die Bring-App
- Kochmodus: ein Schritt pro Bildschirm, Bildschirm bleibt an, Timer aus den Zeitangaben im Text
- Rezepte stehen in ihrer Originalsprache (Deutsch, Englisch, Spanisch, Schwedisch)
- Kein Framework, kein Build-Schritt: Jekyll auf GitHub Pages, schlichtes CSS und JavaScript

## Ein Rezept anlegen

Jedes Rezept ist eine Datei in `_rezepte/`, z. B. `_rezepte/pizzateig.md`:

```yaml
---
title: Spaghetti alla puttanesca
kategorie: Pasta
portionen: 4
portionen_text: Personen
zeit: 25              # Minuten, optional
quelle: "DIE WELT"    # optional
zutaten:
  - {gruppe: "Für die Sauce"}                       # Zwischenüberschrift, optional
  - {menge: 500, einheit: "g", name: "Cherrytomaten"}
  - {menge: 2, name: "Knoblauchzehen"}
  - {menge: 1, einheit: "Handvoll", name: "Oliven", hinweis: "entsteint"}
  - {name: "Salz und Pfeffer"}                      # ohne Menge
---
1. Erster Schritt …
2. Zweiter Schritt …
```

- `menge` ist immer eine Zahl (½ = `0.5`), damit sie umgerechnet werden kann.
- Text mit Kommas in Anführungszeichen setzen. `ruby werkzeuge/anfuehrungszeichen.rb _rezepte/*.md` erledigt das automatisch.
- Prüfen: `ruby werkzeuge/pruefen.rb _rezepte/*.md`

GitHub Pages baut die Seite nach jedem Push automatisch (Jekyll).

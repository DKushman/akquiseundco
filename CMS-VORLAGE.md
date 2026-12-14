# Pages CMS – Vorlage für weitere Projekte

So bekommt jedes Astro-Projekt eine Redaktion, in der Kunden Texte und Bilder per Formular ändern.

1. **Inhalte auslagern:** Texte, die der Kunde ändern soll, in `src/content/*.json` legen
   (eine Datei pro Abschnitt, z. B. `src/content/startseite/hero.json`).
2. **In der Komponente einlesen:**
   ```astro
   ---
   import t from '../../content/startseite/hero.json';
   ---
   <h1>{t.title}</h1>
   ```
3. **`.pages.yml` im Stammverzeichnis:** je JSON-Datei ein Eintrag `type: file` mit `fields`
   (`string`, `text`, `image`, `select`, `object` + `list: true` für Listen). Bilder über `media`.
4. **Committen und pushen**, dann auf [app.pagescms.org](https://app.pagescms.org) mit GitHub anmelden,
   die GitHub App für das Repo installieren und das Repo öffnen.
5. **Kunden einladen:** in Pages CMS unter *Mitarbeiter* per E-Mail – sie brauchen kein GitHub-Konto.

Jede Speicherung in Pages CMS ist ein Commit; der GitHub-Actions-Deploy baut die Seite danach neu.

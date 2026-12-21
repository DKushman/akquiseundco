# Redaktion (DevDesign CMS)

Kleine Redaktions-App, die **im Projekt mitläuft** – auf dem Server des Kunden, ohne Datenbank, ohne GitHub, ohne Abhängigkeit von DevDesign Studio.

- **Formulare** aus `.pages.yml` (Pages-CMS-Format – das Projekt bleibt auch mit Pages CMS nutzbar)
- **Seiten als Abschnitte:** hinzufügen, sortieren (Ziehen), duplizieren, löschen – mit Regeln aus `cms.config.json`
- **Live-Vorschau** rechts (Desktop/Tablet/Handy), Klick in die Vorschau öffnet den Abschnitt
- **Bilder** hochladen und auswählen – Astro optimiert sie beim Veröffentlichen (AVIF/WebP, mehrere Breiten)
- **Entwurf → Veröffentlichen:** Änderungen sind erst nach „Veröffentlichen“ live; „Verwerfen“ setzt auf den letzten Stand zurück
- **Neue Seiten** anlegen (werden zu `/<adresse>/`)

## Wie es funktioniert

```
Browser ──► CMS-Server (Bun, Port 4300) ──► src/content/*.json   (Entwurf)
                 │                        └─► src/assets/uploads/  (Bilder)
                 ├─► /__preview/ ──► astro dev (Port 4301, nur intern)
                 └─► Veröffentlichen: astro build → dist-next → tauscht dist aus
Besucher ──► Caddy ──► dist/  (statische Seite, wie bisher)
```

Der Server braucht **keine npm-Pakete** (nur Bun). Die Oberfläche liegt fertig gebaut in `cms/dist/`.

## Lokal ausprobieren

```bash
bun install                                  # einmal im Projekt (Astro)
CMS_PASSWORD="ein-langes-passwort" bun run cms
# → http://127.0.0.1:4300
```

## Auf dem Server des Kunden einrichten

1. **Bun installieren** (`curl -fsSL https://bun.sh/install | BUN_INSTALL=/usr/local bash`), Projekt auf den Server kopieren oder klonen, `bun install` im Projekt.
2. **Einmal bauen:** `bun run build` (danach baut das CMS selbst).
3. **Dienst anlegen** – `/etc/systemd/system/website-cms.service`:

   ```ini
   [Unit]
   Description=Website-Redaktion
   After=network.target

   [Service]
   WorkingDirectory=/srv/kunde-website
   ExecStart=/usr/local/bin/bun cms/server/index.ts
   Environment=CMS_PASSWORD=hier-ein-langes-zufaelliges-passwort
   Restart=always
   User=www-data

   [Install]
   WantedBy=multi-user.target
   ```

   `systemctl enable --now website-cms`

4. **Caddy** – Website statisch, Redaktion auf eigener Subdomain (HTTPS automatisch):

   ```caddy
   kunde.de {
     root * /srv/kunde-website/dist
     file_server
     encode zstd gzip
   }

   redaktion.kunde.de {
     reverse_proxy 127.0.0.1:4300
   }
   ```

Wichtig: Der Benutzer des Dienstes braucht Schreibrechte im Projektordner (Inhalte, Bilder, `dist`).

## Einstellungen (Umgebungsvariablen)

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `CMS_PASSWORD` | – (Pflicht, mind. 10 Zeichen) | Passwort für die Redaktion |
| `CMS_PORT` | `4300` | Port der Redaktion |
| `CMS_HOST` | `127.0.0.1` | nur lokal erreichbar – nach außen über Caddy |
| `CMS_PREVIEW_PORT` | `4301` | interner Port der Vorschau |
| `CMS_OUT_DIR` | `dist` | Ordner, den der Webserver ausliefert |
| `CMS_GIT` | an, wenn `.git` existiert | `0` = beim Veröffentlichen nicht committen |

Bei Git im Projekt wird jede Veröffentlichung lokal committet (Verlauf, Rückgängig per `git revert`).

## In einem neuen Projekt verwenden

1. Ordner `cms/` kopieren (inkl. `cms/dist/`), Skript `"cms": "bun cms/server/index.ts"` in `package.json`.
2. Inhalte als JSON nach `src/content/` legen; Seiten als `src/content/seiten/<adresse>.json` mit `{ seo, sections: [{ _block, … }] }`.
3. Für jeden Abschnitt eine Astro-Komponente mit `data`-Prop; Zuordnung in `src/components/Sections.astro`, Typen in `src/lib/blocks.ts`.
4. Bilder per Pfad über `src/lib/images.ts` einbinden (`image('src/assets/…')`).
5. `.pages.yml` (Felder) und `cms.config.json` (Name, Regeln wie „nur einmal“/„nur ganz oben“, Vorlage für neue Seiten) anlegen.
   - Seitenleiste wie das Menü der Website: `pages.order` in `cms.config.json` legt die Reihenfolge fest (Slugs, Rest alphabetisch).
   - Unterseiten: Seiten-JSON mit `"parent": "<slug>"` – die Redaktion wählt das beim Anlegen oder unter „Suchmaschinen & Einstellungen“ → „Menüpunkt“. Seiten mit Unterseiten erscheinen als aufklappbare Gruppe (eine Ebene, wie ein Dropdown im Menü). Unterseiten liegen im Ordner der Elternseite: `seiten/<ordner>/<name>.json` → `/<ordner>/<name>/`; der Ordner ist `childPath` der Elternseite (z. B. `"childPath": "leistungen"`), sonst ihr Slug. Die Route dafür ist `src/pages/[...slug].astro`.
   - Vorlagen für neue Seiten: „Standard“ (`newPage` in `cms.config.json`) und „Leer“ sind eingebaut. Weitere liegen als JSON in `vorlagen/` (Seiten-JSON plus `label`, `description`, optional `parent` als vorgeschlagener Menüpunkt). Die Redaktion legt sie selbst über „Als Vorlage speichern“ an; `vorlagen/` liegt außerhalb von `src/content`, gehört also nicht zum Entwurf und wird beim Veröffentlichen mit committet. „Seite duplizieren“ kopiert eine Seite samt Inhalten.
   - Mega-Menü: `megaMenu` in `cms.config.json` (`label`, `parent` = Elternseite, `file` + `list` = Liste in einer Inhaltsdatei, `item` = Eintragsvorlage mit `{title}`, `{url}`, `{menuDesc}`). Unterseiten dieser Elternseite können beim Anlegen oder unter „Einstellungen“ ins Mega-Menü; gelöschte Seiten fliegen dort automatisch raus. Ein blaues Symbol neben dem Namen markiert in der Seitenleiste die Seite mit dem Mega-Menü (`megaMenu`: `label`, `parent`); ihre Unterseiten stehen in der Reihenfolge des Mega-Menüs.
   - Navigation: `menus` in `cms.config.json` beschreibt die Linklisten, in die Seiten per Dropdown aufgenommen werden (`label`, `file`, `list`, `item` mit `{title}`, `{url}`, `{menuDesc}`; `each` für Spalten wie im Footer, `mega: true` fürs Mega-Menü). Gelöschte Seiten fliegen automatisch aus allen Menüs.
   - Link-Felder (Name `href`, `link`, `url` oder `…Href`) bekommen automatisch ein Dropdown mit allen Seiten; eigene Adressen und Anker bleiben möglich.
   - Bilder in der Vorschau: Klick auf ein Bild öffnet die Bildauswahl. Liegt Text oder ein Overlay darüber (Hintergrundbild, Team-Kachel), erscheint beim Überfahren der Knopf „Bild ändern“. Auch Texte und Bilder aus gemeinsamen Inhalten (Team, Kundenstimmen …) lassen sich so direkt ändern – das klappt für jedes Bildfeld (`type: image`) ohne Zusatzcode. Kopf- und Fußbereich (`header`/`footer` der Website) gehören dazu: Logo und Texte sind direkt anklickbar, Links öffnen die verlinkte Seite im CMS, ein Klick auf eine freie Fläche öffnet die passende gemeinsame Datei (z. B. „Navigation“).
6. In `astro.config.mjs` den Vorschau-Modus ergänzen (`CMS_PREVIEW`, `ASTRO_OUT_DIR`) – siehe dieses Projekt.

## Oberfläche weiterentwickeln

```bash
cd cms && bun install
bun run dev      # Vite auf :5175, API/Vorschau gehen an den laufenden CMS-Server
bun run build    # erzeugt cms/dist – mit committen
```

Gebaut mit React, Tailwind und shadcn/ui.

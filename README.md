# akquiseundco.de – Startseite (Astro · Bun · Vanilla CSS/TS)

Statische Startseite für Akquise & Co. Ohne UI-Framework und ohne Animationsbibliothek.
Alle Inhalte stehen im HTML.

## Befehle

```bash
bun install          # Abhängigkeiten
bun run dev          # Entwicklungsserver (http://localhost:4321)
bun run build        # astro check + statischer Build nach dist/
bun run preview      # Build lokal ansehen
```

## Struktur

```
src/
  data/site.ts            Alle Texte, Links, Kontaktdaten (zentrale Stelle für Änderungen)
  data/wave.ts            Balkendaten der Memo-Wellen (aus dem Design)
  styles/global.css       Fonts, Tokens, Reset, Zeilen-Reveal, Memo-Button
  layouts/Base.astro      <head> (SEO, OG, JSON-LD), Header, Footer, FAB, Scroll-Zustände
  components/
    Header.astro          Fixierter Header, zieht sich beim Scrollen zur lila Pille zusammen
    Footer.astro          Wird von der Seite aufgedeckt (nur Desktop), Inhalt immer 100 % deckend
    Btn.astro             Button mit Memo-Hover (24 Balken, rückwärts beim Verlassen)
    Fab.astro             Runder Kontakt-Button unten rechts (erscheint nach 240 px)
    sections/*.astro      Hero, Trust, Leistungen, Leitfaden, Schritte, Preise, Branchen,
                          Positionierung, Referenzen, FAQ, Ratgeber, CTA
  scripts/reveal.ts       Zeilenweises Einblenden von h1/h2/p
public/                   Fonts (woff2, Latin), Favicon, robots.txt, sitemap.xml, OG-Bild
```

## Semantik & SEO

- Genau eine `<h1>`, dann pro Sektion eine `<h2>`, Unterpunkte als `<h3>` (ohne Sprünge).
- Landmarks: `<header>`, `<nav aria-label>`, `<main>`, `<footer>`, Skip-Link.
- Sektionen als `<section aria-labelledby>`, Listen als `<ul>`/`<ol>`, Vergleich als echte `<table>` mit `<caption>`/`scope`,
  FAQ und Leistungen als `<details>/<summary>`, Kundenstimmen als `<figure>/<blockquote>/<cite>`, Kennzahlen als `<dl>`,
  Kontakt als `<address>`.
- Links navigieren, Buttons lösen Aktionen aus (Tabs, Akkordeon, Slider).
- JSON-LD: `ProfessionalService`, `WebSite`, `WebPage`, `FAQPage`.
- Title, Description, Canonical, OG/Twitter, `theme-color`, SVG-Favicon, robots.txt, sitemap.xml.
- Inaktive Tabs (Leitfaden, Ratgeber) stehen trotzdem im HTML.

## Performance

- 0 externe Requests, CSS wird inline ausgeliefert (kein render-blockierendes Stylesheet).
- Poppins lokal (woff2, Latin, 4 Schnitte à ca. 8 KB), H1-Schnitt per Preload.
  Fallback-Schrift mit angepassten Metriken, damit beim Nachladen nichts springt (CLS 0).
- Bilder über `astro:assets`: AVIF/WebP, mehrere Breiten, `loading="lazy"` unter dem Fold.
- `content-visibility: auto` für alle Sektionen unter dem Fold.
- Animationen laufen nur über `transform`/`opacity`. Scroll-Zustände (Header, FAB, Reveal) werden
  per IntersectionObserver gesetzt, es gibt keine Scroll-Listener.
- Die Gesprächsdauer im Hero ist reines CSS (Ziffernstreifen mit `steps()`), es läuft kein Timer.
  Hintergrund: Ein sekündliches DOM-Update hätte jedes Mal alle laufenden Balken-Animationen neu berechnet.
- Die Balken der Hero-Welle wippen erst nach dem Intro (1,6 s), Animationen außerhalb des Viewports pausieren.
- Gesamtes JS (inline, gebündelt): Reveal, Header-Menü, Hero-Tooltip, Tabs, Slider.

Lighthouse lokal (gzip-Server, Chromium, simuliert):

| | Performance | Barrierefreiheit | Best Practices | SEO |
|---|---|---|---|---|
| Mobil | 96–100 | 100 | 100 | 100 |
| Desktop | 100 | 100 | 100 | 100 |

Mobil liegt der LCP bei ca. 1,1 s, der CLS bei 0 und der TBT bei 60–220 ms (Simulation mit vierfacher CPU-Drosselung).
Mobil wippen die 8 Phasen-Gruppen der Hero-Welle statt 192 Einzelbalken.

## Seitenbreite

Alle Sektionen, Header und Footer teilen dieselben Inhaltskanten: max. 1440 px Seitenbreite mit
72 px Innenabstand (mobil 20 px), gesteuert über `--page-max`, `--pad-x` und `--edge` in `global.css`.

## Animationen

- **Zeilen-Reveal** (`.rv > .rvi`): Text bleibt im HTML. Kurz vor dem Sichtbarwerden misst
  `reveal.ts` die gerenderten Zeilen und baut sie in Masken um. Bei Breitenänderung wird neu
  gemessen. Ohne JS und bei `prefers-reduced-motion` ist alles sofort sichtbar.
- **Header**: Liquid-Glass-Pille (Blur, Glanzkante, einmaliger Lichtreflex) mit Feder-Animation beim
  Zusammenziehen. Inhalte rücken per `transform` in die Pille.
- **Leistungen**: Dezenter Parallax auf dem Bild (Desktop, Scroll-Timeline). Im Akkordeon ist immer nur eine
  Gruppe offen, die Höhe der längsten Gruppe wird gemessen und reserviert, damit beim Öffnen nichts springt.
- **Smooth Scroll (Lenis)**: `scripts/smooth.ts`. Lenis wird nur auf Desktop mit Maus/Trackpad und ohne
  reduzierte Bewegung geladen (dynamischer Import, ca. 6 KB gzip). Mobilgeräte laden es gar nicht.
  Lenis scrollt das echte Fenster, deshalb funktionieren sticky, IntersectionObserver und Anker weiter.
  Horizontale Slider scrollen nativ.
- **Footer-Reveal**: `scripts/footer.ts`. Auf Desktop (≥ 900 px Breite, ≥ 760 px Höhe) liegt der Footer
  per `position: sticky; bottom: 0` hinter der letzten Sektion. Die Seite liegt wie ein Blatt mit runder
  Unterkante und Schatten darüber. Beim Aufdecken scrollt der Inhalt zu 60 % mit, Spalten und Rechtszeile
  gestaffelt. Pro Frame werden nur drei `transform`-Werte geschrieben, Maße werden nur bei Größenänderung
  gemessen, und das Skript ist nur aktiv, solange der Footer sichtbar ist. Die Deckkraft bleibt 100 %.
  Mobil scrollt der Footer ganz normal.
- **FAQ**: Akkordeon auf Basis von `<details>` mit weicher Höhen-Animation (Web Animations API). Es ist
  immer nur eine Frage offen. Ohne JS funktioniert es nativ.
- **Schritte**: Linie und Karten sind an den Scroll gekoppelt (`animation-timeline: view()`),
  Fallback per IntersectionObserver.
- Timeline-Angaben stehen bewusst in eigenen CSS-Regeln: Der Minifier zieht sie sonst ungültig in
  die `animation`-Kurzschreibweise.

## Offene Punkte / Platzhalter

- **Preis uneinheitlich**: Hero, Trust und Leistungen „19,99 €“, Preise-Sektion „19,90 €“.
- **Telefonnummer**: `site.phone` ist leer, die alte Seite nennt zwei Nummern.
- **Vertragslaufzeit**: Die FAQ nennt 12 Monate, der Preisblock „keine Vertragsbindung“.
- **Kundenlogos**: 7 Platzhalter, die echten Logos als `<img>` mit Alt-Text einsetzen.
- **Ratgeber**: Die 5 Artikel sind Vorschläge, ihre Bilder sind Farbflächen.
- **LinkedIn-URL** fehlt (`site.linkedin`, der Link erscheint erst, wenn sie gesetzt ist).
- **Unterseiten** (`/leistungen/…`, `/branchen/…`, `/kontakt/`, `/impressum/` …) existieren noch nicht.
  Die sitemap.xml enthält deshalb nur `/`.
- **Logo** liegt nur als PNG (400 × 100) vor. Mit einer SVG-Version wird es schärfer und kleiner.
- **Cookie-Einstellungen**: Der Link aus dem Design ist raus, solange es kein Consent-Tool gibt.
  Ohne Tracking-Cookies ist auch keins nötig.
- **du/Sie**: Hero und Trust duzen, die übrigen Sektionen siezen.
- 301-Weiterleitungen von alten URLs fehlen noch.

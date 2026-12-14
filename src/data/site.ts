// Zentrale Inhalte der Startseite. Texte stammen von der bisherigen akquiseundco.de.
// Platzhalter sind mit [ ] markiert und vor dem Livegang zu ersetzen.

export const site = {
  name: 'Akquise & Co',
  legalName: 'smabu GmbH',
  url: 'https://akquiseundco.de',
  email: 'info@akquiseundco.de',
  phone: '', // [Telefonnummer] – auf der alten Seite stehen zwei verschiedene Nummern
  phoneDisplay: '+49 30 [Telefonnummer]',
  linkedin: '', // [LinkedIn-URL]
  address: { street: 'Mühlenstraße 8a', zip: '14167', city: 'Berlin', country: 'DE' },
  priceFrom: '19,90 €',
};

export const mainNav = [
  { label: 'Referenzen', href: '/referenzen/' },
  { label: 'Über uns', href: '/ueber-uns/' },
  { label: 'Preise', href: '/preise/' },
];

/** Aufklappmenü „Leistungen“ im Header (Gruppen der bisherigen Dienstleistungen) */
export const megaNav = [
  { title: 'Neukundengewinnung', desc: 'Telefonakquise, Terminierung und Leadgenerierung.', href: '/leistungen/telefonakquise/', icon: 'phone' },
  { title: 'Kundenbetreuung', desc: 'Bestandskunden, Support und Beschwerdemanagement.', href: '/leistungen/kundenbetreuung/', icon: 'chat' },
  { title: 'Recherche & Daten', desc: 'Adressrecherche, Datenpflege und Marktforschung.', href: '/leistungen/recherche/', icon: 'search' },
  { title: 'Büro & Events', desc: 'Telesekretariat, Einladungen und Nachfassen.', href: '/leistungen/telesekretariat/', icon: 'calendar' },
];

/** Gesprächsphasen – Reihenfolge und Farben aus dem Kaltakquise-Leitfaden */
export const phases = [
  { title: 'Vorzimmer', color: '#8E95B5', sub: '„Worum geht es denn?“', desc: 'Freundlich, klar, kurz: Wir nennen Namen und Anliegen und werden durchgestellt, statt abgewimmelt zu werden.', lines: [{ tag: 'freundlich', text: '„Guten Tag, [Name] von [Firma]. Ich würde gern kurz mit Herrn Brandt sprechen.“' }, { tag: 'Vorzimmer', text: '„Worum geht es denn?“' }] },
  { title: 'Begrüßung', color: '#B9A89A', sub: 'Name, Firma, ein freundlicher Satz', desc: 'Name, Firma, ein freundlicher Satz – die ersten Sekunden entscheiden, ob jemand zuhört.', lines: [{ tag: 'ruhig', text: '„Herr Brandt, schön, dass ich Sie erreiche. [Name] von [Firma].“' }] },
  { title: 'Anlass', color: '#5E9BD6', sub: 'Warum gerade Sie?', desc: 'Warum gerade Sie? Wir sagen in einem Satz, weshalb wir anrufen – mit Bezug zum Unternehmen.', lines: [{ tag: 'konkret', text: '„Wir unterstützen Unternehmen aus Ihrer Region beim Vertrieb – deshalb rufe ich an.“' }] },
  { title: 'Bedarfsanalyse', color: '#E2A23A', sub: 'Offene Fragen stellen, zuhören', desc: 'Offene Fragen stellen, zuhören, nachfragen. Erst der Bedarf, dann das Angebot.', lines: [{ tag: 'fragend', text: '„Wie gewinnen Sie aktuell Neukunden?“' }, { tag: 'zuhörend', text: '„Verstehe – und wie viel Zeit kostet Ihr Team das pro Woche?“' }] },
  { title: 'Pitch', color: '#4561D6', sub: 'Nutzen in fünf Sätzen', desc: 'Der Nutzen in wenigen Sätzen – kein Monolog, sondern eine Antwort auf das, was wir gerade gehört haben.', lines: [{ tag: 'klar', text: '„Genau da setzen wir an: Wir übernehmen die Telefonakquise, Sie führen nur noch die Abschlussgespräche.“' }] },
  { title: 'Einwand', color: '#EC6A5C', sub: '„Wir haben schon jemanden.“', desc: 'Einwände sind normal. Wir nehmen sie ernst und lassen das Gespräch nicht kippen.', lines: [{ tag: 'Einwand', text: '„Wir haben schon jemanden.“' }] },
  { title: 'Argumentation', color: '#EA551B', sub: 'Einwand aufgreifen, Nutzen zeigen', desc: 'Einwand aufgreifen, Nutzen zeigen, Spannung rausnehmen – ruhig und ohne Druck.', lines: [{ tag: 'gelassen', text: '„Perfekt, dann haben Sie ja einen Vergleich. Ein Probeprojekt zeigt Ihnen den Unterschied.“' }] },
  { title: 'CTA', color: '#22A68F', sub: 'Termin fixieren', desc: 'Am Ende steht ein konkreter nächster Schritt: ein Termin mit Datum und Uhrzeit.', lines: [{ tag: 'verbindlich', text: '„Passt Ihnen Donnerstag um 10 Uhr für ein kurzes Erstgespräch?“' }, { tag: 'Kunde', text: '„Ja, das passt.“' }] },
];

export const serviceGroups = [
  { title: 'Neukundengewinnung', items: ['Telefonakquise an Geschäftskunden', 'Outbound Calling – Kontaktieren und Terminieren', 'Leadgenerierung, -qualifizierung und Weiterverfolgung', 'Produktvorstellung, Bedarfsanalyse, Datenabgleich, Auftragsabwicklung'] },
  { title: 'Kundenbetreuung', items: ['Bestandskundenbetreuung inkl. Pflege im CRM', 'Kundenbetreuung und Beschwerdemanagement', 'E-Mail-Kundensupport und Chat-Moderation', 'Call Center', 'Aufbau und Ausbau von Kundenbeziehungen'] },
  { title: 'Recherche & Daten', items: ['Adressenrecherche und Datenerfassung', 'Bearbeitung der Kundendatenbank', 'Markt- und Meinungsforschung inkl. CATI'] },
  { title: 'Büro & Events', items: ['Telesekretariat und Büroadministration inkl. Kalenderführung', 'Events und Messen – Einladungen zu Ihren Veranstaltungen', 'Nachfassen bei Newsletter-Aktionen und Webinaren'] },
];

export const steps = [
  { title: 'Kostenlose Erstberatung', text: 'Der erste Schritt besteht darin, die Anforderungen an Ihre Idee in einer kostenlosen Erstberatung zu besprechen.' },
  { title: 'Ihre Spezialisten kennenlernen', text: 'Wir stellen Ihnen Ihre Optionen inkl. Interview mit unseren entsprechenden Kollegen / Akquise und co Spezialisten vor.' },
  { title: 'Test-Pilotprojekt', text: 'Ihre Spezialisten beginnen dann im Rahmen eines Test-Pilotprojektes für Sie zu wirbeln.' },
];

export const compareRows = [
  { label: 'Start', us: 'Angebot innerhalb 24 Stunden', self: 'Stellenanzeige, Recruiting, Einarbeitung' },
  { label: 'Kosten', us: 'Ab 19,90 € pro Stunde, nur gebuchte Stunden', self: 'Fixgehalt plus Nebenkosten' },
  { label: 'Vertragsbindung', us: 'Keine – Stundenpaket einfach nachbuchen', self: 'Arbeitsvertrag und Kündigungsfristen' },
  { label: 'Ansprechpartner', us: 'EIN Ansprechpartner für alles', self: 'Eigene Führung und Koordination' },
  { label: 'Branchenwissen', us: 'Wir sprechen die Sprache Ihrer Kunden', self: 'Muss erst aufgebaut werden' },
  { label: 'Skalierung', us: 'Bis zu ganzen Remote Teams', self: 'Neue Stellen ausschreiben' },
  { label: 'Abrechnung', us: 'Transparent, pro Stunde', self: 'Lohnabrechnung und Verwaltung' },
];

export const industries = [
  { label: 'Produktion (B2B & B2C)', href: '/branchen/produktion/' },
  { label: 'Handel', href: '/branchen/handel/' },
  { label: 'Logistik', href: '/branchen/logistik/' },
  { label: 'Sparkassen', href: '/branchen/sparkassen/' },
  { label: 'Steuerberater', href: '/branchen/steuerberater/' },
  { label: 'Call Center', href: '/branchen/call-center/' },
  { label: 'Bildungsträger', href: '/branchen/bildungstraeger/' },
  { label: 'Krankenkassen', href: '/branchen/krankenkassen/' },
  { label: 'Haushersteller', href: '/branchen/haushersteller/' },
  { label: 'Marktforschung', href: '/branchen/marktforschung/' },
  { label: 'Hausverwaltungen', href: '/branchen/hausverwaltungen/' },
  { label: 'Food Delivery Services', href: '/branchen/food-delivery/' },
  { label: 'Energieanbieter & Stadtwerke', href: '/branchen/energieanbieter/' },
  { label: 'Airlines', href: '/branchen/airlines/' },
  { label: 'Banken', href: '/branchen/banken/' },
];

export const quotes = [
  { name: 'Jessica Grapatin', role: 'Kundin', ini: 'JG', quote: 'Sehr angenehme und unkomplizierte Zusammenarbeit. Professionelle Abwicklung, engagiert, zuverlässig und serviceorientiert.' },
  { name: 'United Screens', role: 'Unternehmen', ini: 'US', quote: 'Kompetenter Partner für Kommunikation. Zuverlässig, fair und am Puls der Technologie!' },
  { name: 'Rico Seidel', role: 'Luftschiff GmbH', ini: 'RS', quote: 'Sympathisches, fleißiges Team mit kundenorientierter Führung.' },
  { name: 'Andrea Teister', role: 'Kundin', ini: 'AT', quote: 'Sehr gutes Preis-Leistungsverhältnis, professionelle Zusammenarbeit' },
  { name: 'Sascha Bock', role: 'Kunde', ini: 'SB', quote: 'Toller professioneller Geschäftspartner. Sehr zu empfehlen.' },
  { name: 'Thomas Wehder', role: 'Kunde', ini: 'TW', quote: 'Das Unternehmen liefert was man braucht, sehr flexibel und schnell!' },
  { name: 'Idee & Concept Werbeagentur', role: 'Unternehmen', ini: 'IC', quote: 'Tolles Team und kompetenter Partner für innovative Lösungen' },
];

export const faqs = [
  { q: 'Wie wird der Datenschutz sichergestellt?', a: 'Unsere Mitarbeiter werden gründlich geprüft und unterschreiben eine Datenschutzerklärung zur Vertraulichkeit Ihrer Kundendaten.' },
  { q: 'Habe ich einen festen Spezialisten?', a: 'In der Regel ja – Sie haben einen festen Ansprechpartner. Bei Krankheit oder Urlaub stellen wir eine qualifizierte Vertretung, bei größeren Projekten zusätzlich einen Projektleiter.' },
  { q: 'Wo arbeiten Ihre Spezialisten?', a: 'Zu 100 % remote. Unser Hauptsitz ist in Berlin, unsere Mitarbeiter sitzen an verschiedenen Orten in Deutschland. Arbeitsplatz, Notebook und Telefon stellen wir – die Kosten sind im Paket enthalten.' },
  { q: 'Wie wird abgerechnet?', a: 'Im 15-Minuten-Takt und monatlich. Sie können ein Zeitbudget vorgeben – wird es überschritten, fragen wir vorher nach Ihrer Zustimmung.' },
  { q: 'Wann kann es losgehen?', a: 'Den Start bestimmen Sie – in Abstimmung mit der Verfügbarkeit unserer Spezialisten.' },
  { q: 'Welche Vertragslaufzeiten gibt es?', a: 'Üblich sind 12 Monate, alternativ 9, 6, 3 oder 1 Monat. Es handelt sich um einen Dienstleistungsvertrag.' },
  { q: 'Kann ich mehrere Spezialisten buchen?', a: 'Ja, auch für den Aufbau ganzer Remote-Teams.' },
  { q: 'Was passiert, wenn ich mit meinem Spezialisten nicht zufrieden bin?', a: 'Ein Wechsel ist jederzeit möglich – wir schlagen Ihnen dann andere Kandidaten vor.' },
];

/** Vorgeschlagene Ratgeber-Artikel (noch nicht geschrieben) */
export const guides = [
  { cat: 'Leitfaden', color: '#EA551B', title: 'Kaltakquise-Leitfaden: So klingt ein gutes Akquise-Gespräch.', teaser: 'Die 8 Phasen eines Telefonats – vom Vorzimmer bis zum vereinbarten Termin.', slug: 'kaltakquise-leitfaden', img: 'Bild: Telefonat am Schreibtisch' },
  { cat: 'Gesprächstechnik', color: '#EC6A5C', title: 'Einwandbehandlung am Telefon.', teaser: 'Die häufigsten Einwände – und wie das Gespräch trotzdem weitergeht.', slug: 'einwandbehandlung', img: 'Bild: Gesprächssituation' },
  { cat: 'Praxis', color: '#8E95B5', title: 'Am Vorzimmer vorbei.', teaser: 'So erreichen Sie Entscheider – freundlich, klar und kurz.', slug: 'vorzimmer', img: 'Bild: Empfang' },
  { cat: 'Recht', color: '#5E9BD6', title: 'Ist B2B-Kaltakquise erlaubt?', teaser: 'UWG und DSGVO kurz erklärt – was im B2B-Bereich gilt.', slug: 'kaltakquise-erlaubt', img: 'Bild: Paragraf' },
  { cat: 'Ratgeber', color: '#22A68F', title: 'Telefonakquise outsourcen.', teaser: 'Kosten, Ablauf und Vorteile eines externen Spezialisten.', slug: 'telefonakquise-outsourcen', img: 'Bild: Team mit Headsets' },
];

export const footerNav = [
  {
    title: 'Leistungen',
    links: [
      { label: 'Telefonakquise', href: '/leistungen/telefonakquise/' },
      { label: 'Terminvereinbarung', href: '/leistungen/terminvereinbarung/' },
      { label: 'Leadgenerierung', href: '/leistungen/leadgenerierung/' },
      { label: 'Outbound Call Center', href: '/leistungen/outbound-call-center/' },
      { label: 'Markt- und Meinungsforschung', href: '/leistungen/marktforschung/' },
      { label: 'Telesekretariat', href: '/leistungen/telesekretariat/' },
    ],
  },
  {
    title: 'Branchen',
    links: [
      { label: 'Produktion', href: '/branchen/produktion/' },
      { label: 'Handel', href: '/branchen/handel/' },
      { label: 'Logistik', href: '/branchen/logistik/' },
      { label: 'Energieanbieter', href: '/branchen/energieanbieter/' },
      { label: 'Banken & Sparkassen', href: '/branchen/banken/' },
      { label: 'Alle Branchen', href: '/branchen/' },
    ],
  },
  {
    title: 'Unternehmen',
    links: [
      { label: 'Über uns', href: '/ueber-uns/' },
      { label: 'Referenzen', href: '/referenzen/' },
      { label: 'Preise & Garantien', href: '/preise/' },
      { label: 'Ratgeber', href: '/ratgeber/' },
      { label: 'FAQ', href: '/faq/' },
      { label: 'Initiativbewerbung', href: '/initiativbewerbung/' },
    ],
  },
];

export const legalNav = [
  { label: 'Impressum', href: '/impressum/' },
  { label: 'Datenschutz', href: '/datenschutz/' },
];

/** Team von der bisherigen Seite „Über uns“ (Texte übernommen, Tippfehler korrigiert).
 *  photo: Dateiname in src/assets/team/ (Ausschnitt der Fotos von der bisherigen Seite). */
export const team = [
  { name: 'Matthias Ruffert', role: 'Alleingesellschafter und Geschäftsführer', photo: 'matthias-ruffert.jpg', text: 'Seit über 30 Jahren arbeite ich im Vertrieb und Business Development und diese Erfahrungen bringe ich ein. Auf unser Team bin ich stolz und wir entwickeln uns weiter. Auch ich bin in die Projekte involviert und daher kann ich jederzeit „Frage und Antwort“ geben. Gern bin ich Ihr Ansprechpartner und nehme mir Zeit für Ihre Fragen.' },
  { name: 'Emin Temalj', role: 'Gesamtprojektleiter und Mitglied der Geschäftsleitung', photo: 'emin-temalj.jpg', text: 'Als Gesamtprojektleiter verantworte ich die Nahtstelle zwischen unseren Kunden und den Mitarbeitern / Teams. Als Teil der Geschäftsleitung liegt die Organisation in meiner Verantwortung, inkl. deren permanenter Weiterentwicklung. Meine Passion ist die ständige Optimierung der Prozesse, inkl. einer sich entwickelnden und intelligent denkenden Organisation.' },
  { name: 'Johann Schmidt', role: 'Teamleiter', photo: 'johann-schmidt.jpg', text: 'VP Marketing und bei den neusten Marketingstrends up to date. Johann kennt die Kunden genau und weiß daher um die Bedürfnisse.' },
  { name: 'Fabian Junker', role: 'Call-Center-Agent', photo: 'fabian-junker.jpg', text: 'Mit meiner 3-jährigen Erfahrung bin ich gern ein engagierter Callcenter-Agent, mit einer nachgewiesenen Erfolgsbilanz. Ich besitze eine ausgezeichnete Kommunikationsfähigkeit. Meine Leidenschaft ist es, Kunden erstklassige Unterstützung zu bieten.' },
  { name: 'Nicole Schäfer', role: 'Call-Center-Agentin', photo: 'nicole.jpg', text: 'Ich startete meine berufliche Entwicklung im Telefonverkauf im B2B-Bereich. Hier im Team hilft jeder jedem und ich bin stolz darauf, Teil davon zu sein!' },
];

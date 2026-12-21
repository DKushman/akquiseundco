// Datenformen der Abschnitte (Blöcke). Jede Seite in src/content/seiten/*.json ist
// { seo, sections: Block[] }; `_block` bestimmt, welche Komponente gerendert wird.

type Link = { label: string; href: string };

export interface Blocks {
  hero: { title: string; leadBold?: string; lead?: string; button: string; pills: string[]; image?: string; imageAlt?: string; callPhoto?: string; callName?: string; callRole?: string };
  vertrauen: { logosTitle: string; logos?: { image: string; name: string }[]; title: string; text: string; stats: { value: string; label: string; icon: string }[] };
  leistungen: { title: string; text: string; groups: { title: string; items: string[] }[]; price: string; button: string; buttonAll: string };
  leitfaden: { title: string; text: string; phases: { title: string; color: string; sub: string; desc: string; lines: { tag: string; text: string }[] }[] };
  termine: { eyebrow: string; title: string; text: string; button: string; cards: { title: string; text: string }[] };
  schritte: { title: string; text: string; button: string; steps: { title: string; text: string }[] };
  positionierung: { title: string; titleHighlight: string; text1: string; text2: string; text2Highlight: string };
  preise: { kicker: string; price: string; sub: string; colLabel: string; colUs: string; colSelf: string; rows: { label: string; us: string; self: string }[]; link: string; text: string; button: string };
  branchen: { title: string; text: string; items: Link[]; button: string };
  referenzen: { eyebrow: string; title: string; text: string };
  faq: { eyebrow: string; title: string; text: string; items: { q: string; a: string }[]; ask: string; askLink: string };
  ratgeber: { title: string; sub: string; button: string; guides: { cat: string; color: string; title: string; teaser: string; slug: string; img: string }[] };
  kontakt: { title: string; text: string };
  seitenkopf: { title: string; lead: string; primary: string; primaryHref: string; secondary?: string; secondaryHref?: string; image?: string; mediaLabel?: string; answerTitle?: string; answer?: string; stats?: { value: string; label: string }[]; /** wird von der Seite gesetzt, nicht im CMS: Brotkrumen und Seiten-Infos */ crumbs?: { name: string; href: string }[]; meta?: { updated?: string; reviewer?: string } };
  leistungsuebersicht: { anchor?: string; title: string; text?: string; note?: string; visible?: number; groups: { title: string; href: string; art?: string; items: string[] }[] };
  kurzantwort: { anchor?: string; title: string; answer: string; stats?: { value: string; label: string }[] };
  ablauf: { anchor?: string; title: string; text?: string; steps: { title: string; text?: string }[] };
  vergleich: { anchor?: string; title: string; text?: string; price?: string; priceNote?: string; leftTitle: string; rightTitle: string; rows: { left: string; right: string }[] };
  ergebnisse: { anchor?: string; title: string; items: { value?: string; label?: string; quote: string; name: string; role?: string }[] };
  ansprechpartner: { anchor?: string; title: string; person: string; text?: string; phone?: string; email?: string };
  verwandte: { anchor?: string; title: string; items: { title: string; text?: string; href: string; art?: string }[] };
  kartenreihe: { anchor?: string; label?: string; title: string; text?: string[]; note?: string; items: string[]; more?: string };
  team: { title: string };
}

export type BlockName = keyof Blocks;
export type Block = { [K in BlockName]: { _block: K } & Blocks[K] }[BlockName];
export type Page = { seo: { title: string; description: string; /** Stand der Seite (JJJJ-MM-TT), setzt das CMS beim Speichern */ updated?: string; /** fachlich geprüft von (Name aus dem Team) */ reviewedBy?: string; /** Preis ab, für strukturierte Daten (z. B. 19.99) */ price?: string; /** Preiseinheit, z. B. Stunde */ priceUnit?: string }; sections: Block[]; /** Menüpunkt, unter dem die Seite im CMS einsortiert ist */ parent?: string; /** Ordner für Unterseiten dieser Seite (Standard: eigener Slug) */ childPath?: string; /** strukturierte Daten: „Service“ für Leistungsseiten */ schemaType?: 'Service' };

export const findBlock = <K extends BlockName>(page: Page, name: K) =>
  page.sections.find((b) => b._block === name) as ({ _block: K } & Blocks[K]) | undefined;

// Gemeinsam genutzte Inhalte (Firma, Navigation, Team, Kundenstimmen) aus src/content/.
// Die Seiten selbst liegen als Abschnittslisten in src/content/seiten/*.json.
// Platzhalter sind mit [ ] markiert und vor dem Livegang zu ersetzen.

import einstellungen from '../content/einstellungen.json';
import navigation from '../content/navigation.json';
import team from '../content/team.json';
import kundenstimmen from '../content/kundenstimmen.json';

export const site = einstellungen;
export const { mainNav, megaNav, footerNav, legalNav } = navigation;
export const branchenNav: { title: string; desc?: string; href: string; icon: string }[] = (navigation as { branchenNav?: { title: string; desc?: string; href: string; icon: string }[] }).branchenNav ?? [];
/** Kopf- und Fußbereich: Logo, Beschriftungen, Buttons */
export const headerContent = navigation.header;
export const footerContent = navigation.footer;
export const quotes = kundenstimmen;
export { team };
/** Direkter Kontakt: Telefon, solange keine Nummer hinterlegt ist die E-Mail */
export const directContactHref = site.phone ? `tel:${site.phone.replace(/[^+\d]/g, '')}` : `mailto:${site.email}`;

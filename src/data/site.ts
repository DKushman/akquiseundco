// Inhalte liegen als JSON in src/content/ und werden in Pages CMS gepflegt.
// Diese Datei reicht sie nur unter den gewohnten Namen an die Komponenten weiter.
// Platzhalter sind mit [ ] markiert und vor dem Livegang zu ersetzen.

import einstellungen from '../content/einstellungen.json';
import navigation from '../content/navigation.json';
import team from '../content/team.json';
import leistungen from '../content/startseite/leistungen.json';
import leitfaden from '../content/startseite/leitfaden.json';
import schritte from '../content/startseite/schritte.json';
import preise from '../content/startseite/preise.json';
import branchen from '../content/startseite/branchen.json';
import referenzen from '../content/startseite/referenzen.json';
import faq from '../content/startseite/faq.json';
import ratgeber from '../content/startseite/ratgeber.json';

export const site = einstellungen;
export const { mainNav, megaNav, footerNav, legalNav } = navigation;
export const phases = leitfaden.phases;
export const serviceGroups = leistungen.groups;
export const steps = schritte.steps;
export const compareRows = preise.rows;
export const industries = branchen.items;
export const quotes = referenzen.quotes;
export const faqs = faq.items;
export const guides = ratgeber.guides;
export { team };

import * as React from 'react';
import type { PageInfo } from './api';

/** Alle Seiten – z. B. für Link-Felder, die eine Seite aus einer Liste wählen lassen */
export const PagesContext = React.createContext<PageInfo[]>([]);

/** Link-Felder erkennen: Feldname href, link, url oder …Href/…Link/…Url */
export const isLinkField = (name: string) => /^(href|link|url)$|(Href|Link|Url)$/.test(name);

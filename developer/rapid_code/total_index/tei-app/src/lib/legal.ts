import { Linking } from 'react-native';

/** Rhino Athletics pages for TEI (sent by the client, 11 Dec 2026). */
export const LEGAL_URLS = {
  privacy: 'https://www.rhinoathletics.com/privacy-policy',
  terms: 'https://www.rhinoathletics.com/terms-of-service',
  support: 'https://www.rhinoathletics.com/tei-support',
} as const;

export type LegalPage = keyof typeof LEGAL_URLS;

/** Opens the page in the browser; a failure to open is not worth a crash. */
export function openLegalPage(page: LegalPage): void {
  Linking.openURL(LEGAL_URLS[page]).catch(() => {});
}

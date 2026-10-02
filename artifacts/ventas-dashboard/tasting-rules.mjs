export const TASTING_CONTACTS_FORMULA = '900 g × 80 + 85 g × 10';

export function contactsPerPaneton(product = '') {
  return /(?:^|[^0-9])85(?:\s*G|GR|[^0-9]|$)/i.test(String(product)) ? 10 : 80;
}

export function tastingContacts(units, product) {
  return Math.max(0, Number(units) || 0) * contactsPerPaneton(product);
}
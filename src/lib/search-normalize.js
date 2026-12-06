const DIACRITICS = /[\u0300-\u036f]/g;
const SEPARATORS = /[^a-z0-9]+/g;

export function normalizeSearch(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase('vi')
    .replace(SEPARATORS, ' ')
    .trim();
}

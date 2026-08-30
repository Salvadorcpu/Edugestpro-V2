const DIACRITICS_START = String.fromCharCode(0x0300);
const DIACRITICS_END = String.fromCharCode(0x036f);
const DIACRITICS_PATTERN = new RegExp(`[${DIACRITICS_START}-${DIACRITICS_END}]`, 'g');

function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(DIACRITICS_PATTERN, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

module.exports = { slugify };

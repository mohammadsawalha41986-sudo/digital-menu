/**
 * Folds menu text for in-memory search, so a visitor finds a dish however
 * the name is spelled: with or without tashkeel or tatweel, any hamza form of
 * alef, ة or ه, ى or ي, Arabic-Indic or Latin digits, and any letter case.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[ً-ٰٟۖ-ۭ]/g, '') // tashkeel and Quranic marks
    .replace(/ـ/g, '') // tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whether any of the texts contains the query, both folded the same way. */
export function matchesSearch(query: string, texts: Array<string | null | undefined>): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return texts.some((text) => Boolean(text) && normalizeSearchText(text!).includes(needle));
}

/** One insertion, deletion, substitution or adjacent transposition, for longer
 * name/category words only. Never fuzzy-match ingredients or numeric tokens. */
function oneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const different = [...a].map((c, i) => c === b[i] ? -1 : i).filter(i => i >= 0);
    return different.length === 1 || (different.length === 2 && different[1] === different[0]! + 1
      && a[different[0]!] === b[different[1]!] && a[different[1]!] === b[different[0]!]);
  }
  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let i = 0;
  while (i < shorter.length && shorter[i] === longer[i]) i++;
  return shorter.slice(i) === longer.slice(i + 1);
}

export function matchesMenuSearch(query: string, names: Array<string | null | undefined>, facts: Array<string | null | undefined>): boolean {
  const normalized = normalizeSearchText(query);
  if (!normalized) return true;
  const tokens = normalized.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!tokens.length) return matchesSearch(normalized, [...names, ...facts]);
  const foldedNames = names.filter((text): text is string => Boolean(text)).map(normalizeSearchText);
  const foldedFacts = facts.filter((text): text is string => Boolean(text)).map(normalizeSearchText);
  const nameWords = foldedNames.flatMap(name => name.split(/[^\p{L}\p{N}]+/u)).filter(Boolean);
  const all = [...foldedNames, ...foldedFacts];
  return tokens.every(token => all.some(text => /\d/.test(token)
    ? text.split(/[^\p{L}\p{N}]+/u).includes(token) : text.includes(token))
    || (token.length >= 5 && !/\d/.test(token) && nameWords.some(word => word.length >= 5 && !/\d/.test(word) && oneEdit(token, word))));
}

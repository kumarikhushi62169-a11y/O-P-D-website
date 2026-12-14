export function matchesWordPrefix(value: string, query: string): boolean {
  const valueWords = value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const queryWords = query.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

  if (queryWords.length === 0) return true;
  if (queryWords.length === 1) {
    return valueWords.some((word) => word.startsWith(queryWords[0]));
  }

  return queryWords.every((word, index) => valueWords[index]?.startsWith(word));
}

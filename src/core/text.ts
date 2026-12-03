/** "A", "A dan B", atau "A, B, dan C". */
export const joinNames = (names: readonly string[]): string =>
  names.length < 3 ? names.join(' dan ') : `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`;

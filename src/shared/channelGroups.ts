const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function cleanGroupLabel(raw: string): string {
  return raw
    .replace(CONTROL_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

export function normalizeGroupKey(raw: string): string {
  return cleanGroupLabel(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function resolveCanonicalGroup(
  raw: string,
  existingGroups: Iterable<string>,
): string {
  const cleaned = cleanGroupLabel(raw);
  if (!cleaned) return '';

  const targetKey = normalizeGroupKey(cleaned);
  for (const existing of existingGroups) {
    const existingLabel = cleanGroupLabel(existing);
    if (!existingLabel) continue;
    if (normalizeGroupKey(existingLabel) === targetKey) {
      return existingLabel;
    }
  }

  return cleaned;
}

export function collectUniqueGroups(groups: Iterable<string>): string[] {
  const seenKeys = new Set<string>();
  const uniqueLabels: string[] = [];

  for (const raw of groups) {
    const cleaned = cleanGroupLabel(raw);
    if (!cleaned) continue;
    const key = normalizeGroupKey(cleaned);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    uniqueLabels.push(cleaned);
  }

  return uniqueLabels.sort((a, b) => a.localeCompare(b));
}

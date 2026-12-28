/** Nombre comparable: sin mayúsculas, tildes ni espacios sobrantes (RG-02). */
export function normalizeName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Quita los espacios sobrantes sin cambiar mayúsculas ni tildes. */
export function cleanName(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

export function matches(query: string, ...fields: string[]) {
  return fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

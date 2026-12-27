export function formatPersonName(firstName: unknown, lastName?: unknown): string {
  const first = firstName === null || firstName === undefined ? "" : String(firstName).trim();
  const last = lastName === null || lastName === undefined ? "" : String(lastName).trim();
  return [first, last].filter((part) => part.length > 0).join(" ");
}

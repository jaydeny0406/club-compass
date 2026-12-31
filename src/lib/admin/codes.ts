/**
 * The internal name of a new category or format, made from the name people see: "Café & Baking" becomes
 * "CAFE_BAKING". It never changes, also when the visible name does.
 */
export function codeFromName(name: string, taken: string[]): string {
  const words = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^[^A-Z]+|_+$/g, "")
    .slice(0, 40);
  const base = words || "GROUP";
  let code = base;
  for (let n = 2; taken.includes(code); n++) code = `${base}_${n}`;
  return code;
}

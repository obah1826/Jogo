import { DraftItem } from "../types";

export function parseCustomList(rawText: string): DraftItem[] {
  const tokens = rawText
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const seen = new Set<string>();
  const unique: string[] = [];

  for (const token of tokens) {
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(token);
    }
  }

  return unique.map((name, idx) => ({
    id: `custom-${idx}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name,
    imageUrl: null,
    franchise: "Personalizado",
    subtitle: "Lista Custom",
  }));
}

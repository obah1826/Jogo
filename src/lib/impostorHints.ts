import {
  ImpostorDifficulty,
  ImpostorHintEntry,
  ImpostorWordItem,
} from "./impostorTypes";

export interface ImpostorDifficultyMeta {
  id: ImpostorDifficulty;
  label: string;
  shortDesc: string;
  impostorPreview: string;
}

export const IMPOSTOR_DIFFICULTIES: ImpostorDifficultyMeta[] = [
  {
    id: "facil",
    label: "Fácil",
    shortDesc: "Pistas claras",
    impostorPreview:
      "El impostor ve categoría, rol y pista descriptiva (sin revelar el nombre). Ideal para 3–4 jugadores.",
  },
  {
    id: "normal",
    label: "Normal",
    shortDesc: "Equilibrado",
    impostorPreview:
      "El impostor ve categoría y 1 rasgo sutil (bando, elemento o tipo de palabra).",
  },
  {
    id: "dificil",
    label: "Difícil",
    shortDesc: "Solo categoría",
    impostorPreview:
      "El impostor solo ve la franquicia o temática general (sin pistas adicionales).",
  },
  {
    id: "extrema",
    label: "Extrema",
    shortDesc: "A ciegas",
    impostorPreview:
      "El impostor no recibe ninguna pista y entran también personajes difíciles.",
  },
];

export function getImpostorDifficultyMeta(
  difficulty: ImpostorDifficulty
): ImpostorDifficultyMeta {
  return (
    IMPOSTOR_DIFFICULTIES.find((d) => d.id === difficulty) ??
    IMPOSTOR_DIFFICULTIES[1]!
  );
}

/**
 * Spanish clue labels mapped from catalog tags (`animes.json` & `videogames.json`).
 * Priority order puts the most informative non-generic gameplay traits first.
 */
const TAG_CLUE_LABELS: Record<string, { label: string; value: string; priority: number }> = {
  akatsuki: { label: "Facción", value: "Organización criminal / Akatsuki", priority: 10 },
  uchiha: { label: "Linaje", value: "Clan ninja famoso / Sharingan", priority: 9 },
  dojutsu: { label: "Poder", value: "Habilidad ocular especial", priority: 10 },
  jinchuriki: { label: "Rasgo", value: "Portador de una bestia con cola", priority: 10 },
  kage_sannin: { label: "Rango", value: "Líder o leyenda de alto rango", priority: 9 },
  leaf: { label: "Origen", value: "Aldea de la Hoja (Konoha)", priority: 8 },
  strawhat: { label: "Bando", value: "Tripulación de los Sombrero de Paja", priority: 10 },
  devil_fruit: { label: "Poder", value: "Usuario de Fruta del Diablo", priority: 9 },
  marine_wg: { label: "Facción", value: "Marina o Gobierno Mundial", priority: 10 },
  yonko_legend: { label: "Rango", value: "Emperador o leyenda pirata", priority: 9 },
  saiyan: { label: "Especie", value: "Guerrero Saiyajin", priority: 10 },
  android_bio: { label: "Tipo", value: "Androide o ser artificial", priority: 10 },
  earth_namek: { label: "Origen", value: "Tierra o planeta Namek", priority: 7 },
  god_fusion: { label: "Nivel", value: "Fusión o poder divino", priority: 9 },
  golden_silver: { label: "Estética", value: "Transformación dorada o plateada", priority: 8 },
  electric: { label: "Elemento", value: "Poder eléctrico o de rayo", priority: 9 },
  elemental: { label: "Elemento", value: "Controla elementos de la naturaleza", priority: 8 },
  conqueror: { label: "Poder", value: "Aura de conquistador / liderazgo", priority: 8 },
  weapon: { label: "Combate", value: "Lucha con arma o espada", priority: 8 },
  cape: { label: "Estética", value: "Suele llevar capa o manto", priority: 7 },
  flies: { label: "Habilidad", value: "Puede volar o levitar", priority: 8 },
  power_energy: { label: "Combate", value: "Usa energía, magia o poderes", priority: 6 },
  horror_narrative: { label: "Estilo", value: "Tono de terror o misterio", priority: 8 },
  shooter_moba: { label: "Género", value: "Juego de disparos o arena competitiva", priority: 8 },
  action_rpg: { label: "Género", value: "Aventura o rol de acción", priority: 7 },
  fighting: { label: "Género", value: "Juego de pelea", priority: 8 },
  villain: { label: "Bando", value: "Villano o rival", priority: 7 },
  protag: { label: "Bando", value: "Aliado o protagonista", priority: 6 },
  team: { label: "Dinámica", value: "Forma parte de un equipo o grupo", priority: 5 },
  starter: { label: "Tipo", value: "Clásico inicial de su serie", priority: 8 },
  dark_hair: { label: "Rasgo", value: "Cabello oscuro", priority: 4 },
  light_hair: { label: "Rasgo", value: "Cabello claro, rubio o blanco", priority: 4 },
  elite: { label: "Nivel", value: "Guerrero de élite", priority: 6 },
  tactical_cult: { label: "Estilo", value: "Combate estratégico o táctico", priority: 7 },
  classic: { label: "Época", value: "Era clásica", priority: 3 },
  modern: { label: "Época", value: "Era moderna", priority: 3 },
  new_gen: { label: "Época", value: "Nueva generación", priority: 3 },
};

const STOPWORDS = new Set([
  "del",
  "los",
  "las",
  "con",
  "por",
  "para",
  "una",
  "uno",
  "que",
  "sin",
  "sus",
  "the",
  "and",
  "von",
  "san",
  "don",
  "son",
  "el",
  "la",
  "de",
]);

function normalizeToken(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function collectForbiddenTokens(item: ImpostorWordItem): string[] {
  const sources = [item.name, ...(item.aliases ?? [])];
  const tokens = new Set<string>();
  for (const src of sources) {
    // Also grab text inside parentheses and outside
    for (const part of src.split(/[\s\-_/(),.'":]+/)) {
      const clean = normalizeToken(part);
      if (clean.length >= 3 && !STOPWORDS.has(clean)) {
        tokens.add(clean);
      }
    }
  }
  return [...tokens];
}

function containsForbiddenToken(text: string, forbidden: string[]): boolean {
  if (forbidden.length === 0) return false;
  const words = text
    .split(/[\s\-_/(),.'":;!?]+/)
    .map(normalizeToken)
    .filter(Boolean);
  for (const f of forbidden) {
    for (const w of words) {
      if (w === f) return true;
      if (f.length >= 4 && w.length >= 4 && (w.startsWith(f) || f.startsWith(w))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks if a subtitle/description is safe to display to the Impostor without spoiling the secret word.
 */
function getSafeDescriptionClue(item: ImpostorWordItem): string | null {
  const raw = item.subtitle?.trim();
  if (!raw || raw.length < 6) return null;
  // Skip generic placeholder subtitles
  const lower = raw.toLowerCase();
  if (
    lower === "personaje" ||
    lower === "protagonista" ||
    lower === "secundario" ||
    lower === "antagonista" ||
    lower === "modo friki"
  ) {
    return null;
  }

  const forbidden = collectForbiddenTokens(item);
  if (!containsForbiddenToken(raw, forbidden)) {
    return raw.length > 90 ? `${raw.slice(0, 87).trim()}…` : raw;
  }

  // If the subtitle has parts separated by "·" or "/", keep only clean non-leaky segments
  const segments = raw
    .split(/\s*[·/|]\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4 && !containsForbiddenToken(s, forbidden));

  if (segments.length > 0) {
    const joined = segments.join(" · ");
    return joined.length > 90 ? `${joined.slice(0, 87).trim()}…` : joined;
  }

  return null;
}

function pickBestTagClues(item: ImpostorWordItem, limit: number): ImpostorHintEntry[] {
  const tags = item.tags ?? [];
  if (tags.length === 0) return [];

  const matched = tags
    .map((t) => TAG_CLUE_LABELS[t])
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .sort((a, b) => b.priority - a.priority);

  const unique: ImpostorHintEntry[] = [];
  const usedLabels = new Set<string>();
  const usedValues = new Set<string>();

  for (const m of matched) {
    if (usedValues.has(m.value)) continue;
    // Allow at most 1 entry per label category so clues stay diverse
    if (usedLabels.has(m.label) && unique.length > 0) continue;
    usedLabels.add(m.label);
    usedValues.add(m.value);
    unique.push({ label: m.label, value: m.value });
    if (unique.length >= limit) break;
  }

  return unique;
}

function getWordShapeHint(name: string): ImpostorHintEntry {
  const cleaned = name.replace(/\([^)]*\)/g, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const letters = cleaned.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/g, "").length;
  return {
    label: "Formato",
    value: `${words.length} ${words.length === 1 ? "palabra" : "palabras"} · ${letters} letras`,
  };
}

function getInitialLetterHint(name: string): ImpostorHintEntry | null {
  const first = name.trim().charAt(0).toUpperCase();
  if (!first) return null;
  return {
    label: "Inicial",
    value: `Empieza por «${first}»`,
  };
}

function getSafeRoleHint(item: ImpostorWordItem): ImpostorHintEntry | null {
  const role = item.roleTag?.trim();
  if (!role || role === "Modo Friki") return null;
  const forbidden = collectForbiddenTokens(item);
  if (containsForbiddenToken(role, forbidden)) return null;
  return { label: "Rol / Tipo", value: role };
}

/**
 * Generates leak-free structured hints for the Impostor based on the room's difficulty level.
 */
export function buildImpostorHints(
  item: ImpostorWordItem | null,
  themeLabel: string,
  difficulty: ImpostorDifficulty
): ImpostorHintEntry[] {
  if (!item || difficulty === "extrema") {
    return [];
  }

  const categoryLabel = item.franchise?.trim() || themeLabel || "General";
  const hints: ImpostorHintEntry[] = [
    { label: "Categoría", value: categoryLabel },
  ];

  if (difficulty === "dificil") {
    return hints;
  }

  const roleHint = getSafeRoleHint(item);
  const tagClues = pickBestTagClues(item, 2);
  const safeDescription = getSafeDescriptionClue(item);

  if (difficulty === "normal") {
    // Give 1 concise contextual clue without spoiling the exact description
    if (tagClues.length > 0) {
      hints.push(tagClues[0]!);
    } else if (roleHint) {
      hints.push(roleHint);
    } else if (safeDescription && safeDescription.length <= 42) {
      hints.push({ label: "Pista", value: safeDescription });
    } else {
      hints.push(getWordShapeHint(item.name));
    }
    return hints;
  }

  // difficulty === "facil": Rich playable clues for small groups (3–4 players)!
  if (roleHint) {
    hints.push(roleHint);
  }
  if (safeDescription) {
    hints.push({ label: "Pista", value: safeDescription });
  }
  if (tagClues.length > 0 && hints.length < 4) {
    for (const t of tagClues) {
      if (hints.length >= 4) break;
      // Avoid duplicating role label text
      if (
        roleHint &&
        t.value.toLowerCase().includes(roleHint.value.toLowerCase())
      ) {
        continue;
      }
      hints.push(t);
    }
  }

  // Fallback for custom words or mimicry packs lacking descriptions/tags
  if (hints.length === 1) {
    hints.push(getWordShapeHint(item.name));
    const initial = getInitialLetterHint(item.name);
    if (initial) hints.push(initial);
  } else if (hints.length === 2 && !safeDescription) {
    hints.push(getWordShapeHint(item.name));
  }

  return hints;
}

import { localizeAnimeOrGameCharacterName } from "@/lib/latamLocalization";
import { fetchAnimeSubTheme } from "./adapters/anime";
import { fetchCineSeriesSubTheme } from "./adapters/cineSeries";
import { fetchColombiaSubTheme } from "./adapters/colombia";
import { parseCustomList } from "./adapters/custom";
import { fetchFutbolSubTheme } from "./adapters/futbol";
import { fetchPoderesSubTheme } from "./adapters/poderes";
import { fetchPokemonSubTheme } from "./adapters/pokemon";
import { fetchSuperheroesSubTheme } from "./adapters/superheroes";
import { fetchVideojuegosSubTheme } from "./adapters/videojuegos";
import { getSubThemeLabel, THEME_CATEGORIES } from "./catalog";
import { delay, fetchResilientJson, shuffleArray } from "./http";
import {
  DraftItem,
  FetchPoolOptions,
  FetchPoolResult,
  ThemeCategoryId,
} from "./types";

const SUBTHEME_TO_CATEGORY = new Map<string, ThemeCategoryId>();
for (const cat of THEME_CATEGORIES) {
  for (const sub of cat.subThemes) {
    SUBTHEME_TO_CATEGORY.set(sub.id, cat.id);
  }
}

const JIKAN_SUBTHEMES = new Set([
  "anime_top",
  "naruto",
  "one_piece",
  "jujutsu_kaisen",
  "attack_on_titan",
  "demon_slayer",
  "bleach",
  "hunter_x_hunter",
]);

interface JikanSearchCharsResponse {
  data?: Array<{
    character: {
      mal_id: number;
      name: string;
      images?: { jpg?: { image_url?: string }; webp?: { image_url?: string } };
    };
    role: string;
    favorites: number;
  }>;
}

async function fetchJikanDynamicAnime(
  subThemeId: string
): Promise<DraftItem[]> {
  const parts = subThemeId.split(":");
  const malId = Number(parts[1]);
  const label = parts.slice(2).join(":") || "Anime";
  if (!Number.isFinite(malId)) return [];

  const res = await fetchResilientJson<JikanSearchCharsResponse>(
    `https://api.jikan.moe/v4/anime/${malId}/characters`,
    false,
    3500
  );
  return [...(res.data ?? [])]
    .sort((a, b) => (b.favorites ?? 0) - (a.favorites ?? 0))
    .slice(0, 65)
    .map((e) => {
      const rawName = e.character.name;
      const partsName = rawName.includes(",")
        ? rawName.split(",").map((s) => s.trim())
        : null;
      const cleanName =
        partsName && partsName.length === 2 && partsName[0] && partsName[1]
          ? `${partsName[1]} ${partsName[0]}`
          : rawName;
      return {
        id: `jikan-dyn-${malId}-${e.character.mal_id}`,
        name: localizeAnimeOrGameCharacterName(cleanName, label),
        imageUrl:
          e.character.images?.webp?.image_url ||
          e.character.images?.jpg?.image_url ||
          null,
        franchise: label,
        subtitle: e.role === "Main" ? "Protagonista" : "Personaje",
      };
    });
}

async function fetchSingleSubTheme(
  subThemeId: string,
  customText?: string,
  includeDeepCuts = true
): Promise<DraftItem[]> {
  if (subThemeId.startsWith("anilist:")) {
    return fetchAnimeSubTheme(subThemeId, includeDeepCuts);
  }
  if (subThemeId.startsWith("jikan-search:")) {
    return fetchJikanDynamicAnime(subThemeId);
  }
  if (subThemeId.startsWith("steam-query:")) {
    return fetchVideojuegosSubTheme(subThemeId, includeDeepCuts);
  }

  const category = SUBTHEME_TO_CATEGORY.get(subThemeId);
  switch (category) {
    case "futbol":
      return fetchFutbolSubTheme(subThemeId);
    case "colombia":
      return fetchColombiaSubTheme(subThemeId);
    case "videojuegos":
      return fetchVideojuegosSubTheme(subThemeId, includeDeepCuts);
    case "anime":
      return fetchAnimeSubTheme(subThemeId, includeDeepCuts);
    case "pokemon":
      return fetchPokemonSubTheme(subThemeId);
    case "superheroes":
      return fetchSuperheroesSubTheme(subThemeId);
    case "cine_series":
      return fetchCineSeriesSubTheme(subThemeId);
    case "poderes":
      return fetchPoderesSubTheme();
    case "custom":
      return parseCustomList(customText || "");
    default:
      return [];
  }
}

export async function fetchDraftPool(
  selectedSubThemes: string[],
  customText?: string,
  extraItems: DraftItem[] = [],
  options: FetchPoolOptions = {}
): Promise<FetchPoolResult> {
  const includeDeepCuts = options.includeDeepCuts ?? true;
  const warnings: string[] = [];
  const allItems: DraftItem[] = [...extraItems];

  const jikanThemes = selectedSubThemes.filter(
    (id) => JIKAN_SUBTHEMES.has(id) || id.startsWith("jikan-search:")
  );
  const otherThemes = selectedSubThemes.filter(
    (id) => !JIKAN_SUBTHEMES.has(id) && !id.startsWith("jikan-search:")
  );

  const otherResults = await Promise.all(
    otherThemes.map(async (id) => {
      try {
        return await fetchSingleSubTheme(id, customText, includeDeepCuts);
      } catch {
        warnings.push(`No se pudo cargar ${getSubThemeLabel(id)}.`);
        return [] as DraftItem[];
      }
    })
  );

  for (const list of otherResults) {
    allItems.push(...list);
  }

  for (let i = 0; i < jikanThemes.length; i++) {
    const id = jikanThemes[i];
    try {
      const items = await fetchSingleSubTheme(id, customText, includeDeepCuts);
      allItems.push(...items);
    } catch {
      warnings.push(`No se pudo cargar ${getSubThemeLabel(id)}.`);
    }
    if (i < jikanThemes.length - 1) {
      await delay(300);
    }
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const deduped: DraftItem[] = [];

  for (const item of shuffleArray(allItems)) {
    const normName = item.name.trim().toLowerCase();
    if (!seenIds.has(item.id) && !seenNames.has(normName)) {
      seenIds.add(item.id);
      seenNames.add(normName);
      deduped.push(item);
    }
  }

  return {
    items: deduped,
    warnings,
  };
}

export * from "./types";
export * from "./catalog";
export * from "./search";

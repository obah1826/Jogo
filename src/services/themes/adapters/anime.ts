import { localizeAnimeOrGameCharacterName } from "@/lib/latamLocalization";
import {
  buildMegaAnimePool,
  franchiseToDraftItems,
  MASTER_ANIME_BY_SUBTHEME,
  MASTER_ANIMES,
} from "@/data/catalog";
import { ANIME_EXPANDED_ITEMS_MAP, ANIME_EXPANDED_CATALOG } from "../datasets/animeExpanded";
import { ANIME_FALLBACKS } from "../datasets/fallbacks";
import { delay, fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface JikanCharacterImage {
  jpg?: { image_url?: string };
  webp?: { image_url?: string };
}

interface JikanTopCharacter {
  mal_id: number;
  name: string;
  favorites?: number;
  images?: JikanCharacterImage;
}

interface JikanTopCharactersResponse {
  data: JikanTopCharacter[];
}

interface JikanAnimeCharacterEntry {
  character: {
    mal_id: number;
    name: string;
    images?: JikanCharacterImage;
  };
  role: string;
  favorites: number;
}

interface JikanAnimeCharactersResponse {
  data: JikanAnimeCharacterEntry[];
}

interface AniListCharEdge {
  role?: string;
  node?: {
    id: number;
    name?: { full?: string; alternative?: string[] };
    image?: { medium?: string; large?: string };
  };
}

interface AniListCharactersResponse {
  data?: {
    Media?: {
      title?: { romaji?: string; english?: string };
      p1?: { edges?: AniListCharEdge[] };
      p2?: { edges?: AniListCharEdge[] };
      p3?: { edges?: AniListCharEdge[] };
    };
  };
}

const SHONEN_ANIME_MAP: Record<string, { animeId: number; label: string }> = {
  naruto: { animeId: 1735, label: "Naruto" },
  one_piece: { animeId: 21, label: "One Piece" },
  jujutsu_kaisen: { animeId: 40748, label: "Jujutsu Kaisen" },
  attack_on_titan: { animeId: 16498, label: "Attack on Titan" },
  demon_slayer: { animeId: 38000, label: "Demon Slayer" },
  bleach: { animeId: 269, label: "Bleach" },
  hunter_x_hunter: { animeId: 11061, label: "Hunter x Hunter" },
};

const ANILIST_ID_BY_SUBTHEME = new Map<string, { anilistId: number; label: string }>();
for (const a of MASTER_ANIMES) {
  if (a.anilistId) {
    ANILIST_ID_BY_SUBTHEME.set(a.subThemeId, { anilistId: a.anilistId, label: a.title });
  }
}
for (const a of ANIME_EXPANDED_CATALOG) {
  if (a.anilistId && !ANILIST_ID_BY_SUBTHEME.has(a.id)) {
    ANILIST_ID_BY_SUBTHEME.set(a.id, { anilistId: a.anilistId, label: a.label });
  }
}

let jikanCooldownUntil = 0;
let anilistCooldownUntil = 0;

const IMAGE_CACHE_PREFIX = "jogo-img-cache-v1:";
const IMAGE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const memoryImageCache = new Map<string, Record<string, string>>();

function normalizeLookupKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getNameVariants(rawName: string): string[] {
  const variants = new Set<string>();
  const base = normalizeLookupKey(rawName);
  if (base) variants.add(base);

  // Outside parentheses and inside parentheses: e.g. "Pain (Nagato)" -> "pain", "nagato"
  const withoutParens = normalizeLookupKey(rawName.replace(/\([^)]*\)/g, " "));
  if (withoutParens) variants.add(withoutParens);

  const parenMatches = rawName.matchAll(/\(([^)]+)\)/g);
  for (const m of parenMatches) {
    const inside = normalizeLookupKey(m[1]);
    if (inside && inside.length >= 3) variants.add(inside);
  }

  // Slash split: "Agumon / WarGreymon"
  if (rawName.includes("/")) {
    for (const part of rawName.split("/")) {
      const k = normalizeLookupKey(part);
      if (k && k.length >= 3) variants.add(k);
    }
  }

  // Reversed two-word name ("Uzumaki Naruto" vs "Naruto Uzumaki")
  if (withoutParens) {
    const words = withoutParens.split(" ").filter(Boolean);
    if (words.length === 2) {
      variants.add(`${words[1]} ${words[0]}`);
    }
    if (words.length >= 1 && words[0].length >= 4) {
      variants.add(words[0]);
    }
  }

  return [...variants];
}

function readCachedImageMap(subThemeId: string): Record<string, string> | null {
  const mem = memoryImageCache.get(subThemeId);
  if (mem) return mem;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${IMAGE_CACHE_PREFIX}${subThemeId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt?: number; images?: Record<string, string> };
    if (!parsed.images || (parsed.expiresAt && parsed.expiresAt < Date.now())) {
      window.localStorage.removeItem(`${IMAGE_CACHE_PREFIX}${subThemeId}`);
      return null;
    }
    memoryImageCache.set(subThemeId, parsed.images);
    return parsed.images;
  } catch {
    return null;
  }
}

function writeCachedImageMap(subThemeId: string, images: Record<string, string>): void {
  if (Object.keys(images).length === 0) return;
  memoryImageCache.set(subThemeId, images);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${IMAGE_CACHE_PREFIX}${subThemeId}`,
      JSON.stringify({
        expiresAt: Date.now() + IMAGE_CACHE_TTL_MS,
        images,
      })
    );
  } catch {
    // Ignore quota errors
  }
}

function buildImageLookupMap(sources: Array<{ name: string; imageUrl: string | null }>): Record<string, string> {
  const map: Record<string, string> = {};
  for (const s of sources) {
    if (!s.imageUrl) continue;
    for (const v of getNameVariants(s.name)) {
      if (!map[v]) {
        map[v] = s.imageUrl;
      }
    }
  }
  return map;
}

function applyImageMapToItems(
  items: DraftItem[],
  imageMap: Record<string, string>
): DraftItem[] {
  return items.map((item) => {
    if (item.imageUrl && item.imageUrl.startsWith("https://")) {
      return item;
    }
    for (const v of getNameVariants(item.name)) {
      if (imageMap[v]) {
        return { ...item, imageUrl: imageMap[v] };
      }
    }
    return item;
  });
}

function normalizeJikanName(rawName: string): string {
  if (rawName.includes(",")) {
    const parts = rawName.split(",").map((s) => s.trim());
    if (parts.length === 2 && parts[0] && parts[1]) {
      return `${parts[1]} ${parts[0]}`;
    }
  }
  return rawName;
}

export async function fetchAniListCharacters(
  mediaId: number,
  franchiseLabel: string
): Promise<DraftItem[]> {
  if (Date.now() < anilistCooldownUntil) {
    return [];
  }

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `query ($id: Int) {
          Media(id: $id, type: ANIME) {
            title { romaji english }
            p1: characters(sort: FAVOURITES_DESC, page: 1, perPage: 25) {
              edges {
                role
                node { id name { full alternative } image { medium } }
              }
            }
            p2: characters(sort: FAVOURITES_DESC, page: 2, perPage: 25) {
              edges {
                role
                node { id name { full alternative } image { medium } }
              }
            }
            p3: characters(sort: FAVOURITES_DESC, page: 3, perPage: 25) {
              edges {
                role
                node { id name { full alternative } image { medium } }
              }
            }
          }
        }`,
        variables: { id: mediaId },
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) throw new Error(`AniList ${res.status}`);
    const json = (await res.json()) as AniListCharactersResponse;
    const media = json.data?.Media;
    const rawEdges = [
      ...(media?.p1?.edges ?? []),
      ...(media?.p2?.edges ?? []),
      ...(media?.p3?.edges ?? []),
    ];
    const seenIds = new Set<number>();
    const edges = rawEdges.filter((e) => {
      const nid = e.node?.id;
      if (!nid || seenIds.has(nid)) return false;
      seenIds.add(nid);
      return true;
    });
    const label =
      franchiseLabel ||
      media?.title?.english ||
      media?.title?.romaji ||
      "Anime";

    return edges
      .filter((e) => Boolean(e.node?.name?.full))
      .map((e) => ({
        id: `al-${mediaId}-${e.node!.id}`,
        name: localizeAnimeOrGameCharacterName(e.node!.name!.full!, label),
        imageUrl: e.node?.image?.medium || null,
        franchise: label,
        subtitle: e.role === "MAIN" ? "Protagonista" : "Personaje",
      }));
  } catch {
    anilistCooldownUntil = Date.now() + 2 * 60 * 1000;
    return [];
  }
}

async function fetchJikanTopGlobal(): Promise<DraftItem[]> {
  if (Date.now() < jikanCooldownUntil) {
    return ANIME_FALLBACKS.anime_top;
  }

  try {
    const page1 = await fetchResilientJson<JikanTopCharactersResponse>(
      "https://api.jikan.moe/v4/top/characters?page=1&limit=25",
      false,
      3000
    );
    await delay(350);
    const page2 = await fetchResilientJson<JikanTopCharactersResponse>(
      "https://api.jikan.moe/v4/top/characters?page=2&limit=25",
      false,
      3000
    );
    await delay(350);
    const page3 = await fetchResilientJson<JikanTopCharactersResponse>(
      "https://api.jikan.moe/v4/top/characters?page=3&limit=25",
      false,
      3000
    );

    const combined = [
      ...(page1.data || []),
      ...(page2.data || []),
      ...(page3.data || []),
    ];
    if (combined.length === 0) return ANIME_FALLBACKS.anime_top;

    return combined.map((c) => ({
      id: `jikan-top-${c.mal_id}`,
      name: localizeAnimeOrGameCharacterName(normalizeJikanName(c.name)),
      imageUrl:
        c.images?.webp?.image_url || c.images?.jpg?.image_url || null,
      franchise: "Anime Top Global",
      subtitle: "Top Popularidad",
    }));
  } catch {
    jikanCooldownUntil = Date.now() + 2 * 60 * 1000;
    return ANIME_FALLBACKS.anime_top;
  }
}

async function fetchJikanShonenChars(
  subThemeId: string
): Promise<DraftItem[]> {
  const cfg = SHONEN_ANIME_MAP[subThemeId];
  if (!cfg || Date.now() < jikanCooldownUntil) {
    return [];
  }

  try {
    const res = await fetchResilientJson<JikanAnimeCharactersResponse>(
      `https://api.jikan.moe/v4/anime/${cfg.animeId}/characters`,
      false,
      3500
    );

    return [...(res.data || [])]
      .filter((entry) => Boolean(entry.character?.name))
      .sort((a, b) => (b.favorites ?? 0) - (a.favorites ?? 0))
      .slice(0, 80)
      .map((entry) => ({
        id: `jikan-${subThemeId}-${entry.character.mal_id}`,
        name: localizeAnimeOrGameCharacterName(
          normalizeJikanName(entry.character.name),
          cfg.label
        ),
        imageUrl:
          entry.character.images?.webp?.image_url ||
          entry.character.images?.jpg?.image_url ||
          null,
        franchise: cfg.label,
        subtitle: entry.role === "Main" ? "Protagonista" : "Personaje",
      }));
  } catch {
    jikanCooldownUntil = Date.now() + 2 * 60 * 1000;
    return [];
  }
}

interface DragonBallChar {
  id: number;
  name: string;
  image?: string;
  race?: string;
  affiliation?: string;
}

interface DragonBallResponse {
  items: DragonBallChar[];
}

async function fetchDragonBallApiImages(): Promise<DraftItem[]> {
  try {
    const res = await fetchResilientJson<DragonBallResponse>(
      "https://dragonball-api.com/api/characters?limit=85",
      false,
      3500
    );
    return (res.items || []).map((char) => ({
      id: `db-${char.id}`,
      name: localizeAnimeOrGameCharacterName(char.name, "Dragon Ball"),
      imageUrl: char.image || null,
      franchise: "Dragon Ball",
      subtitle: char.race || char.affiliation || "Guerrero Z",
    }));
  } catch {
    return [];
  }
}

async function hydrateMasterAnimeItems(
  subThemeId: string,
  baseItems: DraftItem[]
): Promise<DraftItem[]> {
  const cached = readCachedImageMap(subThemeId);
  if (cached) {
    return applyImageMapToItems(baseItems, cached);
  }

  let fetchedSources: DraftItem[] = [];
  if (subThemeId === "dragon_ball") {
    fetchedSources = await fetchDragonBallApiImages();
  } else if (subThemeId in SHONEN_ANIME_MAP) {
    fetchedSources = await fetchJikanShonenChars(subThemeId);
  }

  if (fetchedSources.length === 0) {
    const alCfg = ANILIST_ID_BY_SUBTHEME.get(subThemeId);
    if (alCfg) {
      fetchedSources = await fetchAniListCharacters(alCfg.anilistId, alCfg.label);
    }
  }

  if (fetchedSources.length > 0) {
    const imageMap = buildImageLookupMap(fetchedSources);
    writeCachedImageMap(subThemeId, imageMap);
    return applyImageMapToItems(baseItems, imageMap);
  }

  return baseItems;
}

function hydrateFromLocalCacheOnly(items: DraftItem[]): DraftItem[] {
  const combinedMap: Record<string, string> = {};
  for (const a of MASTER_ANIMES) {
    const cached = readCachedImageMap(a.subThemeId);
    if (cached) {
      Object.assign(combinedMap, cached);
    }
  }
  if (Object.keys(combinedMap).length === 0) return items;
  return applyImageMapToItems(items, combinedMap);
}

export async function fetchAnimeSubTheme(
  subThemeId: string,
  includeDeepCuts = true
): Promise<DraftItem[]> {
  if (subThemeId.startsWith("anilist:")) {
    const parts = subThemeId.split(":");
    const mediaId = Number(parts[1]);
    const label = parts.slice(2).join(":") || "Anime";
    if (!Number.isFinite(mediaId)) return [];
    return fetchAniListCharacters(mediaId, label);
  }

  if (subThemeId === "anime_top") {
    return fetchJikanTopGlobal();
  }

  if (subThemeId === "anime_shonen_mega") {
    return hydrateFromLocalCacheOnly(buildMegaAnimePool("shonen", includeDeepCuts));
  }
  if (subThemeId === "anime_all_master") {
    return hydrateFromLocalCacheOnly(buildMegaAnimePool("all", includeDeepCuts));
  }
  if (subThemeId === "anime_classic_master") {
    return hydrateFromLocalCacheOnly(buildMegaAnimePool("classic", includeDeepCuts));
  }
  if (subThemeId === "anime_modern_master") {
    return hydrateFromLocalCacheOnly(buildMegaAnimePool("modern", includeDeepCuts));
  }

  if (subThemeId in MASTER_ANIME_BY_SUBTHEME) {
    const franchise = MASTER_ANIME_BY_SUBTHEME[subThemeId];
    const baseItems = franchiseToDraftItems(franchise, includeDeepCuts);
    return hydrateMasterAnimeItems(subThemeId, baseItems);
  }

  if (subThemeId in ANIME_EXPANDED_ITEMS_MAP) {
    const alCfg = ANILIST_ID_BY_SUBTHEME.get(subThemeId);
    if (alCfg) {
      const live = await fetchAniListCharacters(alCfg.anilistId, alCfg.label);
      if (live.length >= 8) return live;
    }
    return ANIME_EXPANDED_ITEMS_MAP[subThemeId];
  }

  return [];
}

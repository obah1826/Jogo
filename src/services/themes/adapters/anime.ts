import {
  ANIME_EXPANDED_CATALOG,
  ANIME_EXPANDED_ITEMS_MAP,
} from "../datasets/animeExpanded";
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

interface AniListCharactersResponse {
  data?: {
    Media?: {
      title?: { romaji?: string; english?: string };
      characters?: {
        edges?: Array<{
          role?: string;
          node?: {
            id: number;
            name?: { full?: string };
            image?: { medium?: string; large?: string };
          };
        }>;
      };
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

const ANILIST_ID_BY_SUBTHEME = new Map<string, { anilistId: number; label: string }>(
  ANIME_EXPANDED_CATALOG.filter((a) => a.anilistId).map((a) => [
    a.id,
    { anilistId: a.anilistId!, label: a.label },
  ])
);

let jikanCooldownUntil = 0;
let anilistCooldownUntil = 0;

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
            characters(sort: FAVOURITES_DESC, page: 1, perPage: 30) {
              edges {
                role
                node {
                  id
                  name { full }
                  image { medium }
                }
              }
            }
          }
        }`,
        variables: { id: mediaId },
      }),
      signal: AbortSignal.timeout(3500),
    });

    if (!res.ok) throw new Error(`AniList ${res.status}`);
    const json = (await res.json()) as AniListCharactersResponse;
    const edges = json.data?.Media?.characters?.edges ?? [];
    const label =
      franchiseLabel ||
      json.data?.Media?.title?.english ||
      json.data?.Media?.title?.romaji ||
      "Anime";

    return edges
      .filter((e) => Boolean(e.node?.name?.full))
      .map((e) => ({
        id: `al-${mediaId}-${e.node!.id}`,
        name: e.node!.name!.full!,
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

    const combined = [...(page1.data || []), ...(page2.data || [])];
    if (combined.length === 0) return ANIME_FALLBACKS.anime_top;

    return combined.map((c) => ({
      id: `jikan-top-${c.mal_id}`,
      name: normalizeJikanName(c.name),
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

async function fetchJikanShonenFranchise(
  subThemeId: string
): Promise<DraftItem[]> {
  const cfg = SHONEN_ANIME_MAP[subThemeId];
  if (!cfg) return [];

  if (Date.now() < jikanCooldownUntil) {
    return ANIME_FALLBACKS[subThemeId] ?? [];
  }

  try {
    const res = await fetchResilientJson<JikanAnimeCharactersResponse>(
      `https://api.jikan.moe/v4/anime/${cfg.animeId}/characters`,
      false,
      3000
    );

    const sorted = [...(res.data || [])]
      .filter((entry) => Boolean(entry.character?.name))
      .sort((a, b) => (b.favorites ?? 0) - (a.favorites ?? 0))
      .slice(0, 28);

    if (sorted.length < 8) {
      return ANIME_FALLBACKS[subThemeId] ?? [];
    }

    return sorted.map((entry) => ({
      id: `jikan-${subThemeId}-${entry.character.mal_id}`,
      name: normalizeJikanName(entry.character.name),
      imageUrl:
        entry.character.images?.webp?.image_url ||
        entry.character.images?.jpg?.image_url ||
        null,
      franchise: cfg.label,
      subtitle: entry.role === "Main" ? "Protagonista" : "Personaje",
    }));
  } catch {
    jikanCooldownUntil = Date.now() + 2 * 60 * 1000;
    return ANIME_FALLBACKS[subThemeId] ?? [];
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

const DB_MINOR_PATTERN =
  /^(kaio del |gran kaio|kaio-shin del|kibito|zarbon|dodoria)/i;

async function fetchDragonBall(): Promise<DraftItem[]> {
  const res = await fetchResilientJson<DragonBallResponse>(
    "https://dragonball-api.com/api/characters?limit=38"
  );
  const items = (res.items || []).filter(
    (char) => !DB_MINOR_PATTERN.test(char.name.trim())
  );
  const source = items.length >= 20 ? items : res.items || [];

  return source.map((char) => ({
    id: `db-${char.id}`,
    name: char.name,
    imageUrl: char.image || null,
    franchise: "Dragon Ball",
    subtitle: char.race || char.affiliation || "Guerrero Z",
  }));
}

export async function fetchAnimeSubTheme(
  subThemeId: string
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
  if (subThemeId === "dragon_ball") {
    return fetchDragonBall();
  }
  if (subThemeId in SHONEN_ANIME_MAP) {
    return fetchJikanShonenFranchise(subThemeId);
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

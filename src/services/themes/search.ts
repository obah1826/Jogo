import {
  localizeGenre,
  localizeTvShowTitle,
} from "@/lib/latamLocalization";
import { fetchResilientJson } from "./http";
import { searchSteamGames } from "./adapters/videojuegos";
import { DraftItem, SubThemeOption } from "./types";

interface AniListSearchResponse {
  data?: {
    Page?: {
      media?: Array<{
        id: number;
        title?: { romaji?: string; english?: string };
        episodes?: number | null;
        popularity?: number | null;
      }>;
    };
  };
}

interface JikanAnimeSearchResponse {
  data?: Array<{
    mal_id: number;
    title: string;
    title_english?: string | null;
    episodes?: number | null;
  }>;
}

export async function searchAnimeOnline(
  query: string
): Promise<SubThemeOption[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  // Try AniList GraphQL first
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `query ($search: String) {
          Page(page: 1, perPage: 8) {
            media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
              id
              title { romaji english }
              episodes
            }
          }
        }`,
        variables: { search: clean },
      }),
      signal: AbortSignal.timeout(3500),
    });

    if (res.ok) {
      const json = (await res.json()) as AniListSearchResponse;
      const list = json.data?.Page?.media ?? [];
      if (list.length > 0) {
        return list.map((m) => {
          const rawTitle = m.title?.english || m.title?.romaji || "Anime";
          const title = localizeTvShowTitle(rawTitle);
          return {
            id: `anilist:${m.id}:${title}`,
            label: title,
            description: m.episodes
              ? `AniList · ${m.episodes} episodios`
              : "AniList · Serie Anime",
            categoryId: "anime",
            kind: "characters",
            countHint: "25+",
          };
        });
      }
    }
  } catch {
    // Fall through to Jikan
  }

  // Jikan search fallback
  try {
    const jikan = await fetchResilientJson<JikanAnimeSearchResponse>(
      `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(clean)}&limit=6&order_by=popularity`,
      false,
      3500
    );
    return (jikan.data ?? []).map((a) => {
      const rawTitle = a.title_english || a.title;
      const title = localizeTvShowTitle(rawTitle);
      return {
        id: `jikan-search:${a.mal_id}:${title}`,
        label: title,
        description: "MyAnimeList · Personajes",
        categoryId: "anime",
        kind: "characters",
        countHint: "20+",
      };
    });
  } catch {
    return [];
  }
}

export async function searchVideojuegosOnline(
  query: string
): Promise<{ packOption: SubThemeOption | null; games: DraftItem[] }> {
  const clean = query.trim();
  if (clean.length < 2) return { packOption: null, games: [] };

  try {
    const games = await searchSteamGames(clean);
    if (games.length === 0) return { packOption: null, games: [] };
    return {
      packOption: {
        id: `steam-query:${clean}`,
        label: `Resultados Steam: "${clean}"`,
        description: games
          .slice(0, 3)
          .map((g) => g.name)
          .join(", "),
        categoryId: "videojuegos",
        kind: "titles",
        countHint: `${games.length}`,
      },
      games,
    };
  } catch {
    return { packOption: null, games: [] };
  }
}

interface TVMazeSearchItem {
  show: {
    id: number;
    name: string;
    genres?: string[];
    image?: { medium?: string; original?: string } | null;
  };
}

export async function searchCineSeriesOnline(
  query: string
): Promise<DraftItem[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  try {
    const res = await fetchResilientJson<TVMazeSearchItem[]>(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(clean)}`,
      false,
      3500
    );
    return res.slice(0, 12).map((entry) => ({
      id: `tv-${entry.show.id}`,
      name: localizeTvShowTitle(entry.show.name),
      imageUrl:
        entry.show.image?.medium || entry.show.image?.original || null,
      franchise: "Series (TVMaze)",
      subtitle: localizeGenre(entry.show.genres?.[0]),
    }));
  } catch {
    return [];
  }
}

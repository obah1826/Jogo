import { FREETOGAME_FALLBACK } from "../datasets/fallbacks";
import { RESIDENT_EVIL_DATASET } from "../datasets/residentEvil";
import { VIDEOJUEGOS_EXPANDED_ITEMS_MAP } from "../datasets/videojuegosExpanded";
import { fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface LolChampion {
  id: string;
  name: string;
  title: string;
  tags?: string[];
}

interface LolChampionsResponse {
  data: Record<string, LolChampion>;
}

const LOL_TAG_MAP: Record<string, string> = {
  Fighter: "Luchador",
  Tank: "Tanque",
  Mage: "Mago",
  Assassin: "Asesino",
  Marksman: "Tirador",
  Support: "Soporte",
};

async function fetchLeagueOfLegends(): Promise<DraftItem[]> {
  const versions = await fetchResilientJson<string[]>(
    "https://ddragon.leagueoflegends.com/api/versions.json"
  );
  const latest = versions[0] || "14.24.1";
  const champRes = await fetchResilientJson<LolChampionsResponse>(
    `https://ddragon.leagueoflegends.com/cdn/${latest}/data/es_MX/champion.json`
  );

  return Object.values(champRes.data).map((champ) => {
    const rawRole = champ.tags?.[0];
    const role = rawRole ? LOL_TAG_MAP[rawRole] ?? rawRole : champ.title;
    return {
      id: `lol-${champ.id}`,
      name: champ.name,
      imageUrl: `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champ.id}_0.jpg`,
      franchise: "League of Legends",
      subtitle: role,
    };
  });
}

interface ValorantAgent {
  uuid: string;
  displayName: string;
  fullPortrait?: string | null;
  bustPortrait?: string | null;
  displayIcon?: string | null;
  role?: {
    displayName: string;
  } | null;
}

interface ValorantResponse {
  data: ValorantAgent[];
}

async function fetchValorant(): Promise<DraftItem[]> {
  const res = await fetchResilientJson<ValorantResponse>(
    "https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=es-MX"
  );

  return res.data
    .filter((agent) => Boolean(agent.displayName))
    .map((agent) => ({
      id: `val-${agent.uuid}`,
      name: agent.displayName,
      imageUrl:
        agent.bustPortrait || agent.displayIcon || agent.fullPortrait || null,
      franchise: "Valorant",
      subtitle: agent.role?.displayName ?? "Agente",
    }));
}

interface FreeToGameItem {
  id: number;
  title: string;
  thumbnail: string;
  genre: string;
  platform: string;
}

const FTG_GENRE_GROUPS: Record<string, Set<string>> = {
  freetogame: new Set([
    "Shooter",
    "MMORPG",
    "MOBA",
    "Battle Royale",
    "Strategy",
    "Action RPG",
    "Fighting",
    "Sports",
    "Card Game",
  ]),
  ftg_shooter: new Set(["Shooter", "Battle Royale"]),
  ftg_rpg: new Set(["MMORPG", "Action RPG", "ARPG"]),
  ftg_strategy: new Set(["Strategy", "MOBA", "Card Game"]),
};

async function fetchFreeToGame(subThemeId: string): Promise<DraftItem[]> {
  try {
    const games = await fetchResilientJson<FreeToGameItem[]>(
      "https://www.freetogame.com/api/games",
      true
    );
    const allowed = FTG_GENRE_GROUPS[subThemeId] ?? FTG_GENRE_GROUPS.freetogame;
    const filtered = games.filter((g) => allowed.has(g.genre));
    const source = filtered.length >= 16 ? filtered : games;
    return source.slice(0, 120).map((game) => ({
      id: `ftg-${game.id}`,
      name: game.title,
      imageUrl: game.thumbnail || null,
      franchise: "Catálogo Videojuegos",
      subtitle: game.genre,
    }));
  } catch {
    return FREETOGAME_FALLBACK;
  }
}

interface SteamFeaturedItem {
  id: number;
  name: string;
  header_image?: string;
  large_capsule_image?: string;
}

interface SteamFeaturedResponse {
  top_sellers?: { items?: SteamFeaturedItem[] };
  new_releases?: { items?: SteamFeaturedItem[] };
  coming_soon?: { items?: SteamFeaturedItem[] };
  specials?: { items?: SteamFeaturedItem[] };
}

async function fetchSteamPopular(): Promise<DraftItem[]> {
  try {
    const data = await fetchResilientJson<SteamFeaturedResponse>(
      "https://store.steampowered.com/api/featuredcategories?cc=US&l=spanish",
      true
    );
    const combined = [
      ...(data.top_sellers?.items ?? []),
      ...(data.specials?.items ?? []),
      ...(data.new_releases?.items ?? []),
    ];

    const seen = new Set<number>();
    const result: DraftItem[] = [];

    for (const game of combined) {
      if (!game.id || !game.name || seen.has(game.id)) continue;
      seen.add(game.id);
      result.push({
        id: `steam-${game.id}`,
        name: game.name,
        imageUrl: game.header_image || game.large_capsule_image || null,
        franchise: "Steam",
        subtitle: "Destacado en Steam",
      });
    }

    return result.length > 0 ? result : FREETOGAME_FALLBACK;
  } catch {
    return FREETOGAME_FALLBACK;
  }
}

interface SteamSearchResponse {
  items?: Array<{
    id: number;
    name: string;
    tiny_image?: string;
  }>;
}

export async function searchSteamGames(query: string): Promise<DraftItem[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const data = await fetchResilientJson<SteamSearchResponse>(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(
      clean
    )}&l=spanish&cc=US`,
    true
  );

  return (data.items ?? []).slice(0, 20).map((g) => ({
    id: `steam-${g.id}`,
    name: g.name,
    imageUrl:
      g.tiny_image ||
      `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${g.id}/header.jpg`,
    franchise: "Steam",
    subtitle: "Título de Videojuego",
  }));
}

export async function fetchVideojuegosSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  if (subThemeId.startsWith("steam-query:")) {
    return searchSteamGames(subThemeId.slice("steam-query:".length));
  }
  if (subThemeId in VIDEOJUEGOS_EXPANDED_ITEMS_MAP) {
    return VIDEOJUEGOS_EXPANDED_ITEMS_MAP[subThemeId];
  }

  switch (subThemeId) {
    case "lol":
      return fetchLeagueOfLegends();
    case "valorant":
      return fetchValorant();
    case "resident_evil":
      return RESIDENT_EVIL_DATASET;
    case "steam_popular":
      return fetchSteamPopular();
    case "freetogame":
    case "ftg_shooter":
    case "ftg_rpg":
    case "ftg_strategy":
      return fetchFreeToGame(subThemeId);
    default:
      return [];
  }
}

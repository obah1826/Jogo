import {
  buildMegaGamePool,
  franchiseToDraftItems,
  MASTER_VG_BY_SUBTHEME,
} from "@/data/catalog";
import { FREETOGAME_FALLBACK } from "../datasets/fallbacks";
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

function normKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

async function fetchLeagueOfLegends(
  includeDeepCuts: boolean
): Promise<DraftItem[]> {
  try {
    const versions = await fetchResilientJson<string[]>(
      "https://ddragon.leagueoflegends.com/api/versions.json"
    );
    const latest = versions[0] || "14.24.1";
    const champRes = await fetchResilientJson<LolChampionsResponse>(
      `https://ddragon.leagueoflegends.com/cdn/${latest}/data/es_MX/champion.json`
    );

    const allChamps = Object.values(champRes.data).map((champ) => {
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

    if (!includeDeepCuts && MASTER_VG_BY_SUBTHEME.lol) {
      const iconicSet = new Set(
        MASTER_VG_BY_SUBTHEME.lol.characters.slice(0, 35).map((c) => normKey(c.name))
      );
      const filtered = allChamps.filter((c) => iconicSet.has(normKey(c.name)));
      if (filtered.length >= 20) return filtered;
    }

    return allChamps;
  } catch {
    if (MASTER_VG_BY_SUBTHEME.lol) {
      return franchiseToDraftItems(MASTER_VG_BY_SUBTHEME.lol, includeDeepCuts);
    }
    return [];
  }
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

async function fetchValorant(includeDeepCuts: boolean): Promise<DraftItem[]> {
  let apiAgents: DraftItem[] = [];
  try {
    const res = await fetchResilientJson<ValorantResponse>(
      "https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=es-MX"
    );
    apiAgents = res.data
      .filter((agent) => Boolean(agent.displayName))
      .map((agent) => ({
        id: `val-${agent.uuid}`,
        name: agent.displayName,
        imageUrl:
          agent.bustPortrait || agent.displayIcon || agent.fullPortrait || null,
        franchise: "Valorant",
        subtitle: agent.role?.displayName ?? "Agente",
      }));
  } catch {
    apiAgents = [];
  }

  const masterValorant = MASTER_VG_BY_SUBTHEME.valorant;
  if (!masterValorant) return apiAgents;

  if (apiAgents.length === 0) {
    return franchiseToDraftItems(masterValorant, includeDeepCuts);
  }

  if (!includeDeepCuts) {
    return apiAgents;
  }

  // Merge API agents (with real portraits) + Valorant Lore deep_cuts from master DB
  const seen = new Set(apiAgents.map((a) => normKey(a.name)));
  const extras = franchiseToDraftItems(masterValorant, true).filter(
    (item) => !seen.has(normKey(item.name))
  );
  return [...apiAgents, ...extras];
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
  subThemeId: string,
  includeDeepCuts = true
): Promise<DraftItem[]> {
  if (subThemeId.startsWith("steam-query:")) {
    return searchSteamGames(subThemeId.slice("steam-query:".length));
  }

  if (subThemeId === "vg_all_master") {
    return buildMegaGamePool("all", includeDeepCuts);
  }
  if (subThemeId === "vg_classic_master") {
    return buildMegaGamePool("classic", includeDeepCuts);
  }
  if (subThemeId === "vg_modern_master") {
    return buildMegaGamePool("modern", includeDeepCuts);
  }

  if (subThemeId === "lol") {
    return fetchLeagueOfLegends(includeDeepCuts);
  }
  if (subThemeId === "valorant") {
    return fetchValorant(includeDeepCuts);
  }

  if (subThemeId in MASTER_VG_BY_SUBTHEME) {
    return franchiseToDraftItems(MASTER_VG_BY_SUBTHEME[subThemeId], includeDeepCuts);
  }

  if (subThemeId in VIDEOJUEGOS_EXPANDED_ITEMS_MAP) {
    return VIDEOJUEGOS_EXPANDED_ITEMS_MAP[subThemeId];
  }

  switch (subThemeId) {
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

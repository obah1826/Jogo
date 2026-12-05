import { HARRY_POTTER_FALLBACK } from "../datasets/fallbacks";
import {
  DR_HOUSE_DATASET,
  GREYS_ANATOMY_DATASET,
  SIMPSONS_DATASET,
} from "../datasets/seriesCuradas";
import { fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface HPCharacter {
  id: string;
  name: string;
  house?: string;
  image?: string;
}

async function fetchHarryPotter(): Promise<DraftItem[]> {
  try {
    const chars = await fetchResilientJson<HPCharacter[]>(
      "https://hp-api.onrender.com/api/characters",
      true
    );
    const withImages = chars.filter((c) => Boolean(c.image));
    if (withImages.length < 12) return HARRY_POTTER_FALLBACK;

    return withImages.map((c) => ({
      id: `hp-${c.id}`,
      name: c.name,
      imageUrl: c.image || null,
      franchise: "Harry Potter",
      subtitle: c.house || "Mundo Mágico",
    }));
  } catch {
    return HARRY_POTTER_FALLBACK;
  }
}

interface AkababStarWarsChar {
  id: number;
  name: string;
  image?: string;
  species?: string;
  affiliations?: string[];
}

async function fetchStarWars(): Promise<DraftItem[]> {
  const chars = await fetchResilientJson<AkababStarWarsChar[]>(
    "https://akabab.github.io/starwars-api/api/all.json"
  );

  return chars
    .filter((c) => Boolean(c.name && c.image))
    .map((c) => ({
      id: `sw-${c.id}`,
      name: c.name,
      imageUrl: c.image || null,
      franchise: "Star Wars",
      subtitle: c.affiliations?.[0] || c.species || "Galaxia Star Wars",
    }));
}

interface RMCharacter {
  id: number;
  name: string;
  status?: string;
  species?: string;
  image?: string;
}

interface RMResponse {
  results: RMCharacter[];
}

async function fetchRickAndMorty(): Promise<DraftItem[]> {
  const [p1, p2] = await Promise.all([
    fetchResilientJson<RMResponse>(
      "https://rickandmortyapi.com/api/character?page=1"
    ),
    fetchResilientJson<RMResponse>(
      "https://rickandmortyapi.com/api/character?page=2"
    ),
  ]);

  return [...(p1.results || []), ...(p2.results || [])].map((c) => ({
    id: `rm-${c.id}`,
    name: c.name,
    imageUrl: c.image || null,
    franchise: "Rick & Morty",
    subtitle: c.species || "Multiverso",
  }));
}

interface TVMazeShow {
  id: number;
  name: string;
  genres?: string[];
  weight?: number;
  rating?: { average?: number | null };
  image?: { medium?: string; original?: string } | null;
}

async function fetchTVTop(): Promise<DraftItem[]> {
  const [p0, p1] = await Promise.all([
    fetchResilientJson<TVMazeShow[]>("https://api.tvmaze.com/shows?page=0"),
    fetchResilientJson<TVMazeShow[]>("https://api.tvmaze.com/shows?page=1"),
  ]);

  return [...p0, ...p1]
    .filter(
      (s) =>
        Boolean(s.image?.medium || s.image?.original) &&
        (s.rating?.average ?? 0) >= 7.7 &&
        (s.weight ?? 0) >= 80
    )
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0))
    .slice(0, 160)
    .map((s) => ({
      id: `tv-${s.id}`,
      name: s.name,
      imageUrl: s.image?.medium || s.image?.original || null,
      franchise: "Series Top",
      subtitle: s.genres?.[0] || "Serie",
    }));
}

export async function fetchCineSeriesSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  switch (subThemeId) {
    case "simpsons":
      return SIMPSONS_DATASET;
    case "dr_house":
      return DR_HOUSE_DATASET;
    case "greys_anatomy":
      return GREYS_ANATOMY_DATASET;
    case "harry_potter":
      return fetchHarryPotter();
    case "star_wars":
      return fetchStarWars();
    case "rick_morty":
      return fetchRickAndMorty();
    case "tv_top":
      return fetchTVTop();
    default:
      return [];
  }
}

import {
  localizeGenre,
  localizeHarryPotterName,
  localizeRickAndMortyName,
  localizeStarWarsName,
  localizeTvShowTitle,
} from "@/lib/latamLocalization";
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
      name: localizeHarryPotterName(c.name),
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
      name: localizeStarWarsName(c.name),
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

const ICONIC_RICK_MORTY_IDS = [
  1, 2, 3, 4, 5, 47, 242, 244, 265, 118, 331, 179, 343, 329, 306, 372, 196, 347,
  271, 239, 672, 252, 7, 388, 592, 107, 588, 136, 154, 180,
];

const RM_SPECIES_MAP: Record<string, string> = {
  Human: "Humano",
  Alien: "Alienígena",
  Humanoid: "Humanoide",
  Robot: "Robot",
  Animal: "Animal",
  "Mythological Creature": "Criatura Mitológica",
  Poopybutthole: "Multiverso",
  Cronenberg: "Cronenberg",
};

async function fetchRickAndMorty(): Promise<DraftItem[]> {
  try {
    const batch = await fetchResilientJson<RMCharacter[]>(
      `https://rickandmortyapi.com/api/character/${ICONIC_RICK_MORTY_IDS.join(",")}`
    );
    if (Array.isArray(batch) && batch.length >= 12) {
      return batch.map((c) => ({
        id: `rm-${c.id}`,
        name: localizeRickAndMortyName(c.name),
        imageUrl: c.image || null,
        franchise: "Rick & Morty",
        subtitle: (c.species && RM_SPECIES_MAP[c.species]) || c.species || "Multiverso",
      }));
    }
  } catch {
    // Fall back to page 1 below
  }

  const p1 = await fetchResilientJson<RMResponse>(
    "https://rickandmortyapi.com/api/character?page=1"
  );

  return (p1.results || []).map((c) => ({
    id: `rm-${c.id}`,
    name: localizeRickAndMortyName(c.name),
    imageUrl: c.image || null,
    franchise: "Rick & Morty",
    subtitle: (c.species && RM_SPECIES_MAP[c.species]) || c.species || "Multiverso",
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
      name: localizeTvShowTitle(s.name),
      imageUrl: s.image?.medium || s.image?.original || null,
      franchise: "Series Top",
      subtitle: localizeGenre(s.genres?.[0]),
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

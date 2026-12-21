import { localizePokemonSpeciesName } from "@/lib/latamLocalization";
import { fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface PokeListResult {
  name: string;
  url: string;
}

interface PokeListResponse {
  results: PokeListResult[];
}

const ICONIC_POKEMON_IDS = [
  1, 3, 4, 6, 7, 9, 25, 38, 59, 65, 68, 94, 130, 131, 143, 144, 145, 146, 149,
  150, 151, 154, 157, 160, 181, 196, 197, 212, 243, 244, 245, 248, 249, 250,
  251, 254, 257, 260, 282, 306, 330, 373, 376, 380, 381, 382, 383, 384, 385,
  386, 392, 395, 445, 448, 483, 484, 487, 491, 493, 643, 644, 658, 700, 778,
  887, 890,
];

const GEN_RANGES: Record<
  string,
  { offset: number; limit: number; subtitle: string }
> = {
  pkmn_gen1: { offset: 0, limit: 151, subtitle: "Gen 1 · Kanto" },
  pkmn_gen2: { offset: 151, limit: 100, subtitle: "Gen 2 · Johto" },
  pkmn_gen3: { offset: 251, limit: 135, subtitle: "Gen 3 · Hoenn" },
  pkmn_gen4: { offset: 386, limit: 107, subtitle: "Gen 4 · Sinnoh" },
  pkmn_gen5: { offset: 493, limit: 156, subtitle: "Gen 5 · Unova" },
  pkmn_gen6: { offset: 649, limit: 72, subtitle: "Gen 6 · Kalos" },
  pkmn_gen7: { offset: 721, limit: 88, subtitle: "Gen 7 · Alola" },
  pkmn_gen8: { offset: 809, limit: 96, subtitle: "Gen 8 · Galar" },
  pkmn_gen9: { offset: 905, limit: 120, subtitle: "Gen 9 · Paldea" },
  pkmn_all: { offset: 0, limit: 1025, subtitle: "Todas las Regiones" },
};

function extractPokemonId(url: string): number {
  const match = url.match(/\/pokemon\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

function formatPokemonName(raw: string): string {
  const formatted = raw
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return localizePokemonSpeciesName(formatted);
}

function getOfficialArtwork(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export async function fetchPokemonSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  const franchiseLabel = "Pokémon";

  if (subThemeId === "pkmn_iconic") {
    const iconicSet = new Set(ICONIC_POKEMON_IDS);
    const list = await fetchResilientJson<PokeListResponse>(
      "https://pokeapi.co/api/v2/pokemon?limit=900&offset=0"
    );
    return list.results
      .map((p) => ({ name: p.name, id: extractPokemonId(p.url) }))
      .filter((p) => iconicSet.has(p.id))
      .map((p) => ({
        id: `pkmn-${p.id}`,
        name: formatPokemonName(p.name),
        imageUrl: getOfficialArtwork(p.id),
        franchise: franchiseLabel,
        subtitle: "Icónico / Legendario",
      }));
  }

  const range = GEN_RANGES[subThemeId];
  if (!range) return [];

  const list = await fetchResilientJson<PokeListResponse>(
    `https://pokeapi.co/api/v2/pokemon?limit=${range.limit}&offset=${range.offset}`
  );

  return list.results
    .map((p) => ({ name: p.name, id: extractPokemonId(p.url) }))
    .filter((p) => p.id > 0)
    .map((p) => ({
      id: `pkmn-${p.id}`,
      name: formatPokemonName(p.name),
      imageUrl: getOfficialArtwork(p.id),
      franchise: franchiseLabel,
      subtitle: range.subtitle,
    }));
}
